<?php

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\ConversionJob;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * PATCH /api/conversion_jobs/{id}: the owner reports the outcome of the conversion.
 * Allowed transitions: pending|processing -> completed|failed. A finished job cannot be changed.
 * (Value validation and the owner check are declared on the ConversionJob Patch operation.)
 */
final class ConversionJobStatusProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.persist_processor')]
        private ProcessorInterface $persistProcessor,
    ) {}

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        if ($data instanceof ConversionJob) {
            $previous = $context['previous_data'] ?? null;
            $previousStatus = $previous instanceof ConversionJob ? $previous->getStatus() : null;

            if ($previousStatus !== null && !in_array($previousStatus, [ConversionJob::STATUS_PENDING, ConversionJob::STATUS_PROCESSING], true)) {
                throw new ConflictHttpException('This conversion has already finished.');
            }

            $now = new \DateTimeImmutable();
            $data->setStartedAt($data->getStartedAt() ?? $now);
            $data->setFinishedAt($now);
            if ($data->getStatus() === ConversionJob::STATUS_COMPLETED) {
                $data->setProgressPct(100);
                $data->setErrorMessage(null);
            }
        }

        return $this->persistProcessor->process($data, $operation, $uriVariables, $context);
    }
}
