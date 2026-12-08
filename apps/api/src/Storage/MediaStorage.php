<?php

namespace App\Storage;

use Aws\S3\S3Client;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Provider-agnostic access to the private media bucket (MinIO, AWS S3, Cloudflare R2).
 *
 * The bucket is infrastructure: it must already exist and stay private. This class never creates
 * buckets, sets policies or uses ACLs. Browsers get short-lived presigned GET URLs, signed for the
 * public endpoint (AWS_S3_PUBLIC_ENDPOINT) while the API itself talks to AWS_S3_ENDPOINT.
 */
class MediaStorage
{
    private S3Client $client;
    private S3Client $presignClient;

    public function __construct(
        #[Autowire('%env(AWS_S3_BUCKET)%')] private string $bucket,
        #[Autowire('%env(AWS_S3_REGION)%')] string $region,
        #[Autowire('%env(AWS_S3_KEY)%')] string $key,
        #[Autowire('%env(AWS_S3_SECRET)%')] string $secret,
        #[Autowire('%env(default::AWS_S3_ENDPOINT)%')] ?string $endpoint,
        #[Autowire('%env(default::AWS_S3_PUBLIC_ENDPOINT)%')] ?string $publicEndpoint,
        #[Autowire('%env(bool:default:media_path_style_default:AWS_S3_USE_PATH_STYLE_ENDPOINT)%')] bool $usePathStyle,
        #[Autowire('%env(int:default:media_download_ttl_default:MEDIA_DOWNLOAD_URL_TTL)%')] private int $downloadTtl,
        #[Autowire('%env(int:default:media_avatar_ttl_default:MEDIA_AVATAR_URL_TTL)%')] private int $avatarTtl,
    ) {
        $config = [
            'version' => 'latest',
            'region' => $region,
            'use_path_style_endpoint' => $usePathStyle,
            'credentials' => ['key' => $key, 'secret' => $secret],
        ];

        $this->client = new S3Client($config + ($endpoint ? ['endpoint' => $endpoint] : []));

        // Presigning is a local computation (no network call); the signature covers the host, so it
        // must be computed for the host the browser will actually hit.
        $publicEndpoint = $publicEndpoint ?: $endpoint;
        $this->presignClient = new S3Client($config + ($publicEndpoint ? ['endpoint' => $publicEndpoint] : []));
    }

    public function getBucket(): string
    {
        return $this->bucket;
    }

    public function upload(string $key, string $sourceFile, string $contentType): void
    {
        $this->client->putObject([
            'Bucket' => $this->bucket,
            'Key' => $key,
            'SourceFile' => $sourceFile,
            'ContentType' => $contentType,
        ]);
    }

    public function delete(string $key, ?string $bucket = null): void
    {
        $this->client->deleteObject(['Bucket' => $bucket ?? $this->bucket, 'Key' => $key]);
    }

    /**
     * @param string|null $downloadName when set, the browser saves the file under this name
     */
    public function presignedGetUrl(string $key, ?string $bucket = null, ?int $ttlSeconds = null, ?string $downloadName = null): string
    {
        $args = ['Bucket' => $bucket ?? $this->bucket, 'Key' => $key];
        if ($downloadName !== null) {
            $ascii = preg_replace('/[^\x20-\x7E]|["\\\\]/', '_', $downloadName);
            $args['ResponseContentDisposition'] = sprintf(
                'attachment; filename="%s"; filename*=UTF-8\'\'%s',
                $ascii,
                rawurlencode($downloadName)
            );
        }

        $command = $this->presignClient->getCommand('GetObject', $args);
        $request = $this->presignClient->createPresignedRequest($command, sprintf('+%d seconds', $ttlSeconds ?? $this->downloadTtl));

        return (string) $request->getUri();
    }

    public function avatarUrl(string $key): string
    {
        return $this->presignedGetUrl($key, null, $this->avatarTtl);
    }

    public function getDownloadTtl(): int
    {
        return $this->downloadTtl;
    }
}
