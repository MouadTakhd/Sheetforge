<?php

namespace App\Serializer;

use App\Entity\MediaObject;
use App\Entity\User;
use App\Storage\MediaStorage;
use Psr\Log\LoggerInterface;
use Symfony\Component\Serializer\Normalizer\NormalizerAwareInterface;
use Symfony\Component\Serializer\Normalizer\NormalizerAwareTrait;
use Symfony\Component\Serializer\Normalizer\NormalizerInterface;

/**
 * Turns stored object keys into short-lived presigned URLs at read time:
 *  - MediaObject: adds `contentUrl` (only ever serialized for the owner, see MediaObject security)
 *  - User: `profilePicture` becomes a presigned URL of the avatar key
 * Works for both API Platform (jsonld/json) and plain serializer calls.
 */
final class MediaUrlNormalizer implements NormalizerInterface, NormalizerAwareInterface
{
    use NormalizerAwareTrait;

    private const ALREADY_CALLED = 'app_media_url_normalizer_';

    public function __construct(
        private MediaStorage $storage,
        private LoggerInterface $logger,
    ) {}

    public function normalize(mixed $data, ?string $format = null, array $context = []): array|string|int|float|bool|\ArrayObject|null
    {
        $context[self::ALREADY_CALLED . spl_object_id($data)] = true;
        $normalized = $this->normalizer->normalize($data, $format, $context);

        if (!is_array($normalized)) {
            return $normalized;
        }

        try {
            if ($data instanceof MediaObject && $data->getStorageKey()) {
                $normalized['contentUrl'] = $data->getRole() === 'avatar'
                    ? $this->storage->avatarUrl($data->getStorageKey())
                    : $this->storage->presignedGetUrl($data->getStorageKey(), $data->getBucket(), null, $data->getFileName());
            }

            if ($data instanceof User && array_key_exists('profilePicture', $normalized)) {
                $normalized['profilePicture'] = $this->avatarUrl($data->getProfilePicture());
            }
        } catch (\Throwable $e) {
            $this->logger->error('Could not presign media URL', ['exception' => $e]);
        }

        return $normalized;
    }

    private function avatarUrl(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        // External URLs (e.g. a Google profile photo) are returned as-is; anything else is a bucket key.
        if (preg_match('#^https?://#i', $value)) {
            return $value;
        }

        return $this->storage->avatarUrl($value);
    }

    public function supportsNormalization(mixed $data, ?string $format = null, array $context = []): bool
    {
        return ($data instanceof MediaObject || $data instanceof User)
            && !isset($context[self::ALREADY_CALLED . spl_object_id($data)]);
    }

    public function getSupportedTypes(?string $format): array
    {
        return [MediaObject::class => false, User::class => false];
    }
}
