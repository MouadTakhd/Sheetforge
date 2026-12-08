<?php

namespace App\Controller;

use App\Entity\ConversionJob;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Smalot\PdfParser\Parser as PdfParser;

// ─── THE NAMESPACE DECLARATION FIX ───
use thiagoalessio\TesseractOCR\TesseractOCR; 

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

class TranspileDocumentAction extends AbstractController
{
    private const ORIGIN_TYPES = ['pdf', 'docx', 'png', 'jpeg', 'jpg', 'webp'];
    private const TARGET_FORMATS = ['text', 'markdown', 'html'];

    public function __construct(
        private EntityManagerInterface $entityManager,
        private LoggerInterface $logger,
    ) {}

    #[Route('/api/conversion_jobs/transpile_document', name: 'api_transpile_document', methods: ['POST'])]
    public function __invoke(Request $request, #[CurrentUser] ?User $user): JsonResponse
    {
        if (!$user) {
            return new JsonResponse(['error' => 'Please log in again to continue.'], Response::HTTP_UNAUTHORIZED);
        }

        $uploadedFile = $request->files->get('file');
        $targetFormat = $request->request->get('targetFormat', 'text');
        $originType = $request->request->get('originType', 'docx');
        
        if (!$uploadedFile) {
            return new JsonResponse(['error' => 'Please choose a file to upload.'], Response::HTTP_BAD_REQUEST);
        }
        if (!in_array($originType, self::ORIGIN_TYPES, true) || !in_array($targetFormat, self::TARGET_FORMATS, true)) {
            return new JsonResponse(['error' => 'Unsupported file or output type.'], Response::HTTP_BAD_REQUEST);
        }

        $filePath = $uploadedFile->getRealPath();
        $extractedText = '';

        try {
            if ($originType === 'pdf') {
                $pdfParser = new PdfParser();
                $pdf = $pdfParser->parseFile($filePath);
                $extractedText = $pdf->getText();
            } 
            elseif (in_array($originType, ['png', 'jpeg', 'webp', 'jpg'])) {
                $ocrInstance = new TesseractOCR($filePath);
                $ocrInstance->executable('/usr/bin/tesseract');
                $extractedText = $ocrInstance->run();
            } 
            else {
                $zip = new \ZipArchive();
                if ($zip->open($filePath) === true) {
                    if (($xmlIndex = $zip->locateName('word/document.xml')) !== false) {
                        $xmlData = $zip->getFromIndex($xmlIndex);
                        $extractedText = strip_tags(str_replace('</w:p>', "\n", $xmlData));
                    }
                    $zip->close();
                } else {
                    throw new \Exception('Failed to decompose OpenXML container structures.');
                }
            }

            $extractedText = trim(preg_replace('/\n\s*\n/', "\n\n", $extractedText));

            if ($targetFormat === 'markdown') {
                $extractedText = "# OCR Extraction: " . pathinfo($uploadedFile->getClientOriginalName(), PATHINFO_FILENAME) . "\n\n" . $extractedText;
            } elseif ($targetFormat === 'html') {
                $extractedText = "<h1>OCR Extraction: " . htmlspecialchars(pathinfo($uploadedFile->getClientOriginalName(), PATHINFO_FILENAME)) . "</h1>\n<p>" . nl2br(htmlspecialchars($extractedText)) . "</p>";
            }

            $job = new ConversionJob();
            $job->setOriginType($originType);
            
            // ─── CRITICAL DATABASE FIX ───
            $job->setSourceFormat($originType); 
            $job->setTargetFormat($targetFormat);
            // ─────────────────────────────
            
            // This endpoint runs the conversion server-side, so the job is completed here.
            $job->setStatus(ConversionJob::STATUS_COMPLETED);
            $job->setProgressPct(100);
            $job->setStartedAt(new \DateTimeImmutable());
            $job->setFinishedAt(new \DateTimeImmutable());
            $job->setConversionType($originType . '_to_' . $targetFormat);
            $job->setCreatedAt(new \DateTimeImmutable());
            
            // Always the authenticated user: never trust a user id sent by the client.
            $job->setUser($user);

            $this->entityManager->persist($job);
            $this->entityManager->flush();

            return new JsonResponse([
                'extractedContent' => $extractedText,
                'jobId' => $job->getId()
            ], Response::HTTP_OK);

        } catch (\Throwable $e) {
            $this->logger->error('Document transpile failed', ['exception' => $e, 'originType' => $originType, 'user' => $user->getId()]);

            // Tesseract reports an image without any text as an error; tell the user plainly.
            $detail = str_contains($e->getMessage(), 'did not produce any output')
                ? 'The file has no readable text.'
                : 'We could not read this file. Check that it is not corrupted and try again.';

            return new JsonResponse([
                'error' => 'Conversion failed.',
                'detail' => $detail,
            ], Response::HTTP_UNPROCESSABLE_ENTITY);
        }
    }
}
