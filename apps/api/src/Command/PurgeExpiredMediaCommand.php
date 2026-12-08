<?php

namespace App\Command;

use App\Entity\MediaObject;
use App\Storage\MediaStorage;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Deletes expired input/output files from object storage, then their database rows.
 * Avatars have no expiry and are never touched.
 *
 * Schedule it (e.g. hourly):
 *   cron:    0 * * * * cd /srv/app && php bin/console app:media:purge-expired --no-interaction
 *   docker:  docker compose exec backend php bin/console app:media:purge-expired
 * A row is only removed once its object is gone (or already missing), so a storage outage just
 * leaves the row for the next run.
 */
#[AsCommand(
    name: 'app:media:purge-expired',
    description: 'Deletes expired uploaded/converted files from S3 and their database rows.',
)]
class PurgeExpiredMediaCommand extends Command
{
    public function __construct(
        private EntityManagerInterface $em,
        private MediaStorage $storage,
        private LoggerInterface $logger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'List what would be deleted without deleting')
            ->addOption('batch-size', null, InputOption::VALUE_REQUIRED, 'Rows per batch', '200');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $dryRun = (bool) $input->getOption('dry-run');
        $batchSize = max(1, (int) $input->getOption('batch-size'));
        $now = new \DateTimeImmutable();

        $deleted = 0;
        $failed = 0;
        $lastId = null;

        do {
            $qb = $this->em->getRepository(MediaObject::class)->createQueryBuilder('m')
                ->where('m.expiresAt IS NOT NULL')
                ->andWhere('m.expiresAt <= :now')
                ->setParameter('now', $now)
                ->orderBy('m.id', 'ASC')
                ->setMaxResults($batchSize);
            if ($lastId !== null) {
                $qb->andWhere('m.id > :lastId')->setParameter('lastId', $lastId);
            }
            /** @var MediaObject[] $batch */
            $batch = $qb->getQuery()->getResult();

            foreach ($batch as $media) {
                $lastId = $media->getId();
                if ($dryRun) {
                    $io->writeln(sprintf('would delete %s (%s)', $media->getStorageKey(), $media->getExpiresAt()?->format(DATE_ATOM)));
                    ++$deleted;
                    continue;
                }
                try {
                    // DeleteObject succeeds for keys that no longer exist, so reruns are safe.
                    $this->storage->delete($media->getStorageKey(), $media->getBucket());
                    $this->em->remove($media);
                    ++$deleted;
                } catch (\Throwable $e) {
                    ++$failed;
                    $this->logger->error('Could not delete expired media object', ['exception' => $e, 'id' => $media->getId()]);
                }
            }

            if (!$dryRun) {
                $this->em->flush();
            }
            $this->em->clear();
        } while (count($batch) === $batchSize);

        $message = sprintf('%s %d expired file(s); %d failure(s).', $dryRun ? 'Would delete' : 'Deleted', $deleted, $failed);
        $failed > 0 ? $io->warning($message) : $io->success($message);

        return $failed > 0 ? Command::FAILURE : Command::SUCCESS;
    }
}
