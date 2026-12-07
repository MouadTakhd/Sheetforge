// src/routes/features.tsx
import { createFileRoute, redirect } from '@tanstack/react-router'
import { Badge } from '@sheetforge/ui/components/badge'
import { Card, CardContent, CardTitle } from '@sheetforge/ui/components/card'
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
  beforeLoad: () => {
    // 🛡️ Safe quote-stripping sanitization to prevent infinite auth redirects
    const isStaticMode = import.meta.env.VITE_API_BASE_URL?.replace(/['"]/g, '') === 'NO'
    const token = localStorage.getItem('sheetforge_jwt_token')

    if (!isStaticMode && !token) {
      throw redirect({ to: '/auth' })
    }
  },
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
      'Change a detected type, mark a primary key or exclude a column before you export, right in the table.',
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
        <Icon className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="space-y-1">
          <h2 id={id} className="text-lg font-bold tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{description}</p>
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
    <Card className="h-full rounded-2xl border bg-card p-5">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="rounded-xl bg-primary/10 p-2">
            <Icon className="h-5 w-5 text-primary" aria-hidden />
          </div>
          <Badge variant="secondary" className="rounded-full text-xs font-medium">
            {feature.badge}
          </Badge>
        </div>
        <div className="space-y-1.5">
          <CardTitle className="text-base font-bold tracking-tight">{feature.title}</CardTitle>
          <CardContent className="p-0 text-sm leading-relaxed text-muted-foreground">
            {feature.description}
          </CardContent>
        </div>
      </div>
    </Card>
  )
}

function FeaturesPage() {
  if (typeof document !== 'undefined') {
    document.title = 'Integrations | SheetForge'
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-black tracking-tight">Integrations</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          What SheetForge does with your files, and where it happens.
        </p>
      </header>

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
