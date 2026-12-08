<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * media_objects stores the object KEY + bucket instead of a public URL; files are served through
 * presigned URLs. Existing rows (path-style URLs "<endpoint>/<bucket>/<key>") are converted, and so
 * are users.profile_picture values that point at an avatar in our bucket.
 */
final class Version20261208115211 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'media_objects: replace file_path_url with bucket + storage_key; users.profile_picture stores avatar keys';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('DROP INDEX uniq_d3cd4abaf44b7626');
        $this->addSql('ALTER TABLE media_objects ADD bucket VARCHAR(63) DEFAULT NULL');
        $this->addSql('ALTER TABLE media_objects RENAME COLUMN file_path_url TO storage_key');

        // "<scheme>://<host>/<bucket>/<key>"  ->  bucket, key
        $this->addSql("UPDATE media_objects SET bucket = split_part(regexp_replace(storage_key, '^[a-zA-Z]+://[^/]+/', ''), '/', 1), storage_key = regexp_replace(storage_key, '^[a-zA-Z]+://[^/]+/[^/]+/', '') WHERE storage_key ~ '^[a-zA-Z]+://'");
        $this->addSql("UPDATE users SET profile_picture = regexp_replace(profile_picture, '^[a-zA-Z]+://[^/]+/[^/]+/', '') WHERE profile_picture ~ '^[a-zA-Z]+://[^/]+/[^/]+/user_[^/]+/avatars/'");

        $this->addSql('ALTER TABLE media_objects ALTER bucket SET NOT NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_D3CD4ABA111795A5 ON media_objects (storage_key)');
        $this->addSql('CREATE INDEX idx_media_objects_expires_at ON media_objects (expires_at)');
    }

    public function down(Schema $schema): void
    {
        // Public URLs depended on the storage endpoint at upload time and cannot be rebuilt reliably.
        $this->throwIrreversibleMigrationException('Object keys cannot be converted back to public URLs.');
    }
}
