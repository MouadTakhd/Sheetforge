// src/routes/features.tsx
import { createFileRoute } from '@tanstack/react-router'
import { requireAuth } from '@/lib/auth-guard'
import { privateHead } from '@/lib/site'
import { PageHeader } from '@sheetforge/ui/components/page-header'
import { Badge } from '@sheetforge/ui/components/badge'
import {
  Eye,
  Database,
  RefreshCw,
  Code2,
  Cpu,
  Layers,
  Server,
  Monitor,
  type LucideIcon,
} from 'lucide-react'

export const Route = createFileRoute('/features')({
  beforeLoad: requireAuth,
  head: () => privateHead('Integrations'),
  component: FeaturesPage,
})

// ─── RUNS IN THE BROWSER ───
const FRONTEND_FEATURES = [
  {
    icon: Cpu,
    title: 'Private by default',
    description:
      'Your file is processed in your browser. In demo mode it never leaves your device and nothing is saved.',
    badge: 'In your browser',
  },
  {
    icon: RefreshCw,
    title: 'Fix column types',
    description:
      'Change a detected type, mark a primary key or exclude a column before you export.',
    badge: 'Editable',
  },
  {
    icon: Code2,
    title: 'Sort, filter and preview code',
    description:
      'Search, sort and filter your rows, and see the generated code update live, ready to copy.',
    badge: 'Live preview',
  },
] as const

// ─── RUNS ON THE SERVER ───
const BACKEND_FEATURES = [
  {
    icon: Eye,
    title: 'Read text from images and PDFs',
    description:
      'Upload a scan, a photo or a PDF without selectable text. Our server reads it with OCR and turns it into rows.',
    badge: 'OCR',
  },
  {
    icon: Layers,
    title: 'Secure file storage',
    description:
      'Uploaded files are checked, then stored in private cloud storage so you can come back to them later.',
    badge: 'Cloud storage',
  },
  {
    icon: Database,
    title: 'SQL for your database',
    description:
      'Get ready-to-run CREATE TABLE scripts for PostgreSQL, MySQL or SQLite, generated from your columns.',
    badge: 'PostgreSQL · MySQL · SQLite',
  },
] as const

type Feature = {
  icon: LucideIcon
  title: string
  description: string
  badge: string
}

function FeatureSection({
  id,
  icon: Icon,
  title,
  description,
  features,
}: {
  id: string
  icon: LucideIcon
  title: string
  description: string
  features: ReadonlyArray<Feature>
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Icon className="mt-1 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="space-y-1">
          <h2 id={id} className="text-xl font-bold tracking-tight">
            {title}
          </h2>
          <p className="text-base text-muted-foreground">{description}</p>
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => (
          <li key={feature.title}>
            <FeatureCard feature={feature} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = feature.icon
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border bg-card p-6">
      <div className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h3 className="text-base font-semibold">{feature.title}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
      </div>
      <Badge variant="outline" className="mt-auto">
        {feature.badge}
      </Badge>
    </article>
  )
}

function FeaturesPage() {

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Integrations"
        description="What SheetForge does with your files, and where it happens."
      />

      <FeatureSection
        id="in-browser"
        icon={Monitor}
        title="In your browser"
        description="Works instantly, without uploading anything."
        features={FRONTEND_FEATURES}
      />

      <FeatureSection
        id="on-server"
        icon={Server}
        title="On our server"
        description="For heavier work: reading scans, storing files and generating SQL."
        features={BACKEND_FEATURES}
      />
    </div>
  )
}
