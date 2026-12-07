// src/routes/features.tsx
import { createFileRoute, redirect } from '@tanstack/react-router'
import { FormulaBar } from '@sheetforge/ui/components/formula-bar'
import { CellRef, columnLetter } from '@sheetforge/ui/components/cell-ref'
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
  row,
  icon: Icon,
  title,
  description,
  features,
}: {
  id: string
  /** Sheet row number used for the cell references (A1, B1, C1…). */
  row: number
  icon: LucideIcon
  title: string
  description: string
  features: ReadonlyArray<Feature>
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="space-y-0.5">
          <h2 id={id} className="text-lg font-bold tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>

      {/* Joined cells: the list draws the top/left lines, each cell its right/bottom. */}
      <ul className="grid grid-cols-1 overflow-hidden rounded-md border-t border-l border-grid bg-card sm:grid-cols-3">
        {features.map((feature, index) => (
          <li key={feature.title} className="border-r border-b border-grid">
            <FeatureCell feature={feature} cell={`${columnLetter(index)}${row}`} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function FeatureCell({ feature, cell }: { feature: Feature; cell: string }) {
  const Icon = feature.icon
  return (
    <article className="flex h-full flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <Icon className="h-5 w-5 text-primary" aria-hidden />
        <CellRef aria-hidden="true">{cell}</CellRef>
      </div>
      <div className="space-y-1.5">
        <h3 className="text-base font-bold tracking-tight">{feature.title}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
      </div>
      <p className="mt-auto font-mono text-[11px] font-medium tracking-wide text-header-foreground uppercase">
        {feature.badge}
      </p>
    </article>
  )
}

function FeaturesPage() {
  if (typeof document !== 'undefined') {
    document.title = 'Integrations | SheetForge'
  }

  return (
    <div className="flex flex-col gap-8">
      <FormulaBar
        cell="D1"
        title="Integrations"
        description="What SheetForge does with your files, and where it happens."
      />

      <FeatureSection
        id="in-browser"
        row={1}
        icon={Monitor}
        title="In your browser"
        description="Works instantly, without uploading anything."
        features={FRONTEND_FEATURES}
      />

      <FeatureSection
        id="on-server"
        row={2}
        icon={Server}
        title="On our server"
        description="For heavier work: reading scans, storing files and generating SQL."
        features={BACKEND_FEATURES}
      />
    </div>
  )
}
