<?php

namespace App\Controller;

use App\Entity\MediaObject;
use App\Entity\User;
use App\Storage\MediaStorage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Uid\Uuid;

/**
 * GET /api/media_objects/{id}/download
 *
 * Owner-only. Answers 302 to a short-lived presigned URL of the private object. Clients that cannot
 * follow a cross-origin redirect with their Authorization header (XHR/fetch) can send
 * `Accept: application/json` to get {"url": "...", "expiresIn": seconds} instead.
 */
class DownloadMediaObjectAction extends AbstractController
{
    public function __construct(
        private EntityManagerInterface $em,
        private MediaStorage $storage,
    ) {}

    #[Route('/api/media_objects/{id}/download', name: 'api_media_object_download', methods: ['GET'], priority: 10)]
    public function __invoke(string $id, Request $request, #[CurrentUser] ?User $user): Response
    {
        if (!$user) {
            throw new AccessDeniedHttpException('Please log in again to continue.');
        }

        $media = Uuid::isValid($id) ? $this->em->getRepository(MediaObject::class)->find($id) : null;

        // Not found, someone else's file and expired files all get the same 404.
        if (
            !$media
            || (string) $media->getUser()?->getId() !== (string) $user->getId()
            || ($media->getExpiresAt() !== null && $media->getExpiresAt() <= new \DateTimeImmutable())
        ) {
            throw new NotFoundHttpException('File not found.');
        }

        $url = $this->storage->presignedGetUrl($media->getStorageKey(), $media->getBucket(), null, $media->getFileName());

        if (in_array('application/json', $request->getAcceptableContentTypes(), true)) {
            return new JsonResponse(['url' => $url, 'expiresIn' => $this->storage->getDownloadTtl()], 200, ['Cache-Control' => 'no-store']);
        }

        return new RedirectResponse($url, 302, ['Cache-Control' => 'no-store']);
    }
}
