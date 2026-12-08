<?php

namespace App\Controller;

use App\Entity\ConversionJob;
use App\Entity\MediaObject;
use App\Entity\User;
use App\Repository\UsageStatsRepository;
use App\Storage\MediaStorage;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Uid\Uuid;

/**
 * POST /api/media_objects (multipart): file, role (input|output|avatar), jobId (required unless avatar).
 *
 * Stores the object in the private bucket and records its key. It never touches bucket policies
 * or ACLs and never changes the job status: the job owner completes the job with
 * PATCH /api/conversion_jobs/{id} once the conversion has actually run.
 */
#[AsController]
class UploadMediaObjectAction extends AbstractController
{
    /** Spreadsheet inputs/outputs: extension => accepted MIME types (as sniffed by fileinfo). */
    private const SHEET_TYPES = [
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
        'xls' => ['application/vnd.ms-excel', 'application/x-ole-storage', 'application/CDFV2', 'application/octet-stream'],
        'csv' => ['text/csv', 'text/plain', 'application/csv', 'text/x-csv'],
        'ods' => ['application/vnd.oasis.opendocument.spreadsheet', 'application/zip', 'application/octet-stream'],
    ];

    /** Conversion outputs may also be any target format a job can produce. */
    private const OUTPUT_EXTRA_TYPES = [
        'json' => ['application/json', 'text/plain'],
        'sql' => ['text/plain', 'application/sql', 'text/x-sql'],
        'md' => ['text/plain', 'text/markdown'],
        'markdown' => ['text/plain', 'text/markdown'],
        'html' => ['text/html', 'text/plain'],
        'txt' => ['text/plain'],
        'pdf' => ['application/pdf'],
    ];

    private const AVATAR_TYPES = [
        'png' => ['image/png'],
        'jpg' => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'webp' => ['image/webp'],
        'gif' => ['image/gif'],
    ];

    public function __construct(
        private MediaStorage $storage,
        private EntityManagerInterface $em,
        private UsageStatsRepository $usageStatsRepo,
        private SerializerInterface $serializer,
        private LoggerInterface $logger,
        #[Autowire('%env(int:default:media_max_upload_bytes_default:MEDIA_MAX_UPLOAD_BYTES)%')] private int $maxUploadBytes,
        #[Autowire('%env(int:default:media_max_avatar_bytes_default:MEDIA_MAX_AVATAR_BYTES)%')] private int $maxAvatarBytes,
    ) {}

    public function __invoke(Request $request, #[CurrentUser] ?User $user): JsonResponse
    {
        if (!$user) {
            throw new AccessDeniedHttpException('Please log in again to continue.');
        }

        $role = (string) $request->request->get('role', 'input');
        if (!in_array($role, ['input', 'output', 'avatar'], true)) {
            throw new BadRequestHttpException('Invalid file role.');
        }

        /** @var UploadedFile|null $uploadedFile */
        $uploadedFile = $request->files->get('file');
        if (!$uploadedFile instanceof UploadedFile || !$uploadedFile->isValid()) {
            if ($uploadedFile instanceof UploadedFile && in_array($uploadedFile->getError(), [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
                throw new BadRequestHttpException('The file is too large.');
            }
            throw new BadRequestHttpException('Please choose a file to upload.');
        }

        $job = $role === 'avatar' ? null : $this->findOwnedJob($request, $user);
        $extension = $this->validateFile($uploadedFile, $role);

        $originalName = $uploadedFile->getClientOriginalName();
        $baseName = pathinfo($originalName, PATHINFO_FILENAME);
        $safeName = transliterator_transliterate('Any-Latin; Latin-ASCII; [^A-Za-z0-9_\-] remove; Lower()', $baseName) ?: 'file';
        $safeName = substr($safeName, 0, 80);
        $uniqueId = Uuid::v4()->toRfc4122();
        $currentPeriod = (new \DateTimeImmutable())->format('Y-m');

        $key = $role === 'avatar'
            ? sprintf('user_%s/avatars/%s.%s', $user->getId(), $uniqueId, $extension)
            : sprintf('user_%s/%s/job_%s/%s_%s_%s.%s', $user->getId(), $currentPeriod, $job->getId(), $role, $safeName, $uniqueId, $extension);

        $realPath = $uploadedFile->getRealPath();
        $sizeBytes = (int) $uploadedFile->getSize();
        $mimeType = $uploadedFile->getMimeType() ?: 'application/octet-stream';

        try {
            $this->storage->upload($key, $realPath, $mimeType);
        } catch (\Throwable $e) {
            $this->logger->error('Media upload to object storage failed', [
                'exception' => $e,
                'key' => $key,
                'bucket' => $this->storage->getBucket(),
                'user' => $user->getId(),
            ]);
            throw new ServiceUnavailableHttpException(null, 'We could not store your file right now. Please try again in a moment.');
        }

        $mediaObject = (new MediaObject())
            ->setUser($user)
            ->setJob($job)
            ->setRole($role)
            ->setFileName($originalName)
            ->setBucket($this->storage->getBucket())
            ->setStorageKey($key)
            ->setMimeType($mimeType)
            ->setSizeBytes((string) $sizeBytes)
            ->setChecksum(hash_file('sha256', $realPath))
            ->setExpiresAt($role === 'avatar' ? null : new \DateTimeImmutable('+48 hours'));
        $this->em->persist($mediaObject);

        // An input file means the job has been handed its data; it is NOT completed until the owner
        // reports the conversion result (PATCH /api/conversion_jobs/{id}).
        if ($job !== null && $role === 'input' && $job->getStatus() === ConversionJob::STATUS_PENDING) {
            $job->setStatus(ConversionJob::STATUS_PROCESSING);
            $job->setStartedAt(new \DateTimeImmutable());
        }

        if ($role === 'avatar') {
            $previousKey = $user->getProfilePicture();
            $user->setProfilePicture($key);
            if ($previousKey && !str_contains($previousKey, '://')) {
                $this->deletePreviousAvatar($user, $previousKey);
            }
        }

        $this->em->flush();

        if ($role === 'input') {
            try {
                $this->usageStatsRepo->incrementStats($user->getId(), $currentPeriod, true, $sizeBytes);
            } catch (\Throwable $e) {
                $this->logger->warning('Usage stats update failed', ['exception' => $e, 'user' => $user->getId()]);
            }
        }

        $json = $this->serializer->serialize($mediaObject, 'json', ['groups' => ['media:read']]);

        return new JsonResponse($json, 201, [], true);
    }

    private function findOwnedJob(Request $request, User $user): ConversionJob
    {
        $jobId = (string) $request->request->get('jobId', '');
        // Accept a raw UUID or an IRI such as /api/conversion_jobs/{uuid}.
        if (str_contains($jobId, '/')) {
            $jobId = basename($jobId);
        }
        if ($jobId === '') {
            throw new BadRequestHttpException('Missing conversion job.');
        }
        if (!Uuid::isValid($jobId)) {
            throw new NotFoundHttpException('Conversion job not found.');
        }

        $job = $this->em->getRepository(ConversionJob::class)->find($jobId);

        // Same answer for "does not exist" and "belongs to someone else": do not reveal other users' jobs.
        if (!$job || (string) $job->getUser()?->getId() !== (string) $user->getId()) {
            if ($job) {
                $this->logger->warning('Upload rejected: job owned by another user', ['job' => $jobId, 'user' => $user->getId()]);
            }
            throw new NotFoundHttpException('Conversion job not found.');
        }

        return $job;
    }

    /** @return string the normalized extension used for the object key */
    private function validateFile(UploadedFile $file, string $role): string
    {
        $allowed = match ($role) {
            'avatar' => self::AVATAR_TYPES,
            'output' => self::SHEET_TYPES + self::OUTPUT_EXTRA_TYPES,
            default => self::SHEET_TYPES,
        };
        $maxBytes = $role === 'avatar' ? $this->maxAvatarBytes : $this->maxUploadBytes;

        $size = (int) $file->getSize();
        if ($size <= 0) {
            throw new BadRequestHttpException('The file is empty.');
        }
        if ($size > $maxBytes) {
            throw new BadRequestHttpException(sprintf('The file is too large (maximum %d MB).', (int) ceil($maxBytes / 1048576)));
        }

        $extension = strtolower(pathinfo($file->getClientOriginalName(), PATHINFO_EXTENSION));
        $mime = (string) $file->getMimeType(); // sniffed from the content, not the client header

        if (!isset($allowed[$extension]) || !in_array($mime, $allowed[$extension], true)) {
            $this->logger->info('Upload rejected: unsupported type', ['role' => $role, 'extension' => $extension, 'mime' => $mime]);
            throw new BadRequestHttpException($role === 'avatar'
                ? 'Unsupported image type. Use PNG, JPEG, WebP or GIF.'
                : 'Unsupported file type. Use .xlsx, .xls, .csv or .ods.');
        }

        return $extension;
    }

    private function deletePreviousAvatar(User $user, string $previousKey): void
    {
        $previous = $this->em->getRepository(MediaObject::class)->findOneBy(['user' => $user, 'role' => 'avatar', 'storageKey' => $previousKey]);
        try {
            $this->storage->delete($previousKey, $previous?->getBucket());
            if ($previous) {
                $this->em->remove($previous);
            }
        } catch (\Throwable $e) {
            // Not fatal: the old object is orphaned but private.
            $this->logger->warning('Could not delete previous avatar', ['exception' => $e, 'key' => $previousKey]);
        }
    }
}
