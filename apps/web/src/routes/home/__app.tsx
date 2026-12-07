// src/routes/home/__app.tsx — dashboard
import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '@/stores/auth'
import api from '@/lib/api'
import { openProGate } from '@/components/layout/Navigation'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ChevronRight,
  FileSpreadsheet,
  Image,
  RefreshCw,
  X,
} from 'lucide-react'
import { Button } from '@sheetforge/ui/components/button'

export const Route = createFileRoute('/home/__app')({
  beforeLoad: () => {
    const isStaticMode = import.meta.env.VITE_API_BASE_URL === 'NO'
    const token = localStorage.getItem('sheetforge_jwt_token')
    if (!isStaticMode && !token) {
      throw redirect({ to: '/auth' })
    }
  },
  component: DashboardWorkspace,
})

interface ConversionJob {
  '@id': string
  id: string
  status: string
  conversionType: string
  sourceFormat: string
  targetFormat: string
  progressPct: number
  createdAt: string
  options?: Record<string, unknown>
}

interface ApiResponse {
  member: ConversionJob[]
  totalItems: number
}

// Demo data for static mode (VITE_API_BASE_URL=NO)
const MOCK_HISTORICAL_JOBS: ConversionJob[] = [
  {
    '@id': '/api/conversion_jobs/1',
    id: 'sf-job-bf482d91-x01',
    status: 'completed',
    conversionType: 'xlsx_to_json',
    sourceFormat: 'xlsx',
    targetFormat: 'json',
    progressPct: 100,
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    options: { sheet_name: 'Q2_Financial_Grid', parsed_rows: 842, encoding: 'UTF-8' },
  },
  {
    '@id': '/api/conversion_jobs/2',
    id: 'sf-job-ac1190ee-p44',
    status: 'completed',
    conversionType: 'csv_to_sql',
    sourceFormat: 'csv',
    targetFormat: 'sql',
    progressPct: 100,
    createdAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    options: { table_name: 'analytics_events', dialect: 'PostgreSQL', delimiter: ',' },
  },
  {
    '@id': '/api/conversion_jobs/3',
    id: 'sf-job-fa33118b-c09',
    status: 'failed',
    conversionType: 'ods_to_xml',
    sourceFormat: 'ods',
    targetFormat: 'xml',
    progressPct: 40,
    createdAt: new Date(Date.now() - 1000 * 60 * 1440).toISOString(),
    options: { error: 'The file looks damaged and could not be read.' },
  },
]

const isDone = (s: string) => s === 'completed' || s === 'done'

function StatusPill({ status }: { status: string }) {
  const tone = isDone(status)
    ? 'bg-success/10 text-success border-success/25'
    : status === 'failed'
      ? 'bg-destructive/10 text-destructive border-destructive/25'
      : 'bg-warning/10 text-warning border-warning/25'
  const label = isDone(status) ? 'Done' : status === 'failed' ? 'Failed' : 'In progress'
  return <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
}

function relativeTime(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export function DashboardWorkspace() {
  const user = useAuth((state) => state.user)
  const isStaticMode = import.meta.env.VITE_API_BASE_URL === 'NO'

  const [jobs, setJobs] = useState<ConversionJob[]>([])
  const [totalJobs, setTotalJobs] = useState(0)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedJob, setSelectedJob] = useState<ConversionJob | null>(null)

  const fetchJobHistory = async () => {
    setIsRefreshing(true)
    if (isStaticMode) {
      await new Promise((resolve) => setTimeout(resolve, 400))
      setJobs(MOCK_HISTORICAL_JOBS)
      setTotalJobs(MOCK_HISTORICAL_JOBS.length)
      setLoadState('ready')
      setIsRefreshing(false)
      return
    }
    if (!user?.id) return
    try {
      const response = await api.get<ApiResponse>(
        `/conversion_jobs?order[createdAt]=desc&user=/api/users/${user.id}`,
      )
      setJobs(response.data.member || [])
      setTotalJobs(response.data.totalItems || 0)
      setLoadState('ready')
    } catch (error) {
      console.error('Failed to load conversion history:', error)
      setLoadState('error')
    } finally {
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    void fetchJobHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  useEffect(() => {
    if (!selectedJob) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelectedJob(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedJob])

  const completed = jobs.filter((j) => isDone(j.status)).length
  const failed = jobs.filter((j) => j.status === 'failed').length

  return (
    <div className="flex flex-col gap-10 text-left">
      {/* 1. Page header: who/where + the one main action */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            {user?.firstName ? `Hi ${user.firstName}` : 'Dashboard'}
          </h1>
          <p className="max-w-xl text-base text-muted-foreground">
            Turn spreadsheets into JSON, SQL, XML or CSV. Your recent conversions are below.
          </p>
        </div>
        <Button
          nativeButton={false}
          render={<Link to="/convert" />}
          className="h-11 rounded-xl px-5 text-sm font-bold hover:bg-primary/90"
        >
          <FileSpreadsheet aria-hidden="true" />
          Convert a spreadsheet
        </Button>
      </header>

      {/* 2. Recent conversions — the user's own data, on the page, not behind a modal */}
      <section aria-labelledby="recent-heading" className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="recent-heading" className="text-lg font-black tracking-tight">
              Recent conversions
            </h2>
            {loadState === 'ready' && totalJobs > 0 && (
              <p className="text-sm text-muted-foreground">
                <span className="tabular-nums">{totalJobs}</span> total ·{' '}
                <span className="tabular-nums text-success">{completed}</span> done
                {failed > 0 && (
                  <>
                    {' '}· <span className="tabular-nums text-destructive">{failed}</span> failed
                  </>
                )}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            onClick={() => void fetchJobHistory()}
            disabled={isRefreshing}
            className="h-9 rounded-xl px-3 text-muted-foreground"
          >
            <RefreshCw className={isRefreshing ? 'animate-spin' : undefined} aria-hidden="true" />
            Refresh
          </Button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {loadState === 'loading' ? (
            <ul aria-busy="true" aria-label="Loading conversions" className="divide-y divide-border">
              {Array.from({ length: 3 }).map((_, i) => (
                <li key={i} className="flex items-center gap-4 p-4">
                  <div className="size-10 animate-pulse rounded-xl bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-40 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                  </div>
                </li>
              ))}
            </ul>
          ) : loadState === 'error' ? (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">We couldn't load your conversions</p>
                <p className="text-sm text-muted-foreground">The server didn't answer. It can take a few seconds to wake up.</p>
              </div>
              <Button variant="outline" onClick={() => void fetchJobHistory()} className="h-9 rounded-xl px-4">
                Try again
              </Button>
            </div>
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <FileSpreadsheet className="size-6 text-muted-foreground" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">No conversions yet</p>
                <p className="text-sm text-muted-foreground">Your first one takes about a minute.</p>
              </div>
              <Link to="/convert" className="text-sm font-semibold text-primary hover:underline">
                Convert your first file →
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {jobs.slice(0, 6).map((job) => (
                <li key={job.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedJob(job)}
                    className="group flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted font-mono text-[11px] font-bold uppercase">
                      {job.sourceFormat}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <span className="uppercase">{job.sourceFormat}</span>
                        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        <span className="uppercase">{job.targetFormat}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {relativeTime(job.createdAt)} · <span className="font-mono">{job.id.slice(0, 15)}</span>
                      </span>
                    </span>
                    <StatusPill status={job.status} />
                    <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 3. What you can convert */}
      <section aria-labelledby="tools-heading" className="flex flex-col gap-4">
        <h2 id="tools-heading" className="text-lg font-black tracking-tight">
          What you can convert
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Link
            to="/convert"
            className="group flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileSpreadsheet className="size-5" aria-hidden="true" />
            </span>
            <span className="space-y-1">
              <span className="block font-bold">Spreadsheets</span>
              <span className="block text-sm text-muted-foreground">XLSX, XLS, CSV or ODS to JSON, SQL, XML or CSV.</span>
            </span>
            <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-primary">
              Open converter <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>

          {[
            { title: 'Documents', feature: 'Document conversion', body: 'Word and PDF files to clean text or Markdown.', icon: BookOpen },
            { title: 'Images', feature: 'Image to text (OCR)', body: 'Pull the text out of scans and photos.', icon: Image },
          ].map(({ title, feature, body, icon: Icon }) => (
            <button
              key={title}
              type="button"
              onClick={() => openProGate(feature)}
              aria-haspopup="dialog"
              className="group flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex w-full items-start justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="rounded-md border border-border px-1.5 py-px text-[11px] font-semibold text-muted-foreground">Pro</span>
              </span>
              <span className="space-y-1">
                <span className="block font-bold">{title}</span>
                <span className="block text-sm text-muted-foreground">{body}</span>
              </span>
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-foreground">
                Request access <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Job details */}
      {selectedJob &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-100"
            onClick={() => setSelectedJob(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="job-title"
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-xl animate-in zoom-in-95 duration-100"
            >
              <div className="flex items-start justify-between gap-4 border-b border-border p-5">
                <div className="space-y-1">
                  <h2 id="job-title" className="flex items-center gap-2 text-lg font-black tracking-tight uppercase">
                    {selectedJob.sourceFormat}
                    <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                    {selectedJob.targetFormat}
                  </h2>
                  <p className="font-mono text-xs break-all text-muted-foreground">{selectedJob.id}</p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedJob(null)} aria-label="Close" className="-mt-1 -mr-2 size-8 rounded-lg">
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Status</dt>
                    <dd className="mt-1"><StatusPill status={selectedJob.status} /></dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Progress</dt>
                    <dd className="mt-1 font-semibold tabular-nums">{selectedJob.progressPct}%</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Started</dt>
                    <dd className="mt-1 font-semibold">{new Date(selectedJob.createdAt).toLocaleString()}</dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold">Settings used</h3>
                  {selectedJob.options && Object.keys(selectedJob.options).length > 0 ? (
                    <dl className="divide-y divide-border rounded-xl border border-border text-sm">
                      {Object.entries(selectedJob.options).map(([key, val]) => (
                        <div key={key} className="flex justify-between gap-4 px-3 py-2">
                          <dt className="text-muted-foreground">{key.replace(/_/g, ' ')}</dt>
                          <dd className="text-right font-medium break-all">{String(val)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-sm text-muted-foreground">Default settings.</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-border p-4">
                <Button variant="outline" onClick={() => setSelectedJob(null)} className="h-9 rounded-xl px-4">
                  Close
                </Button>
                <Button
                  nativeButton={false}
                  render={<Link to="/convert" />}
                  onClick={() => setSelectedJob(null)}
                  className="h-9 rounded-xl px-4 font-bold hover:bg-primary/90"
                >
                  {selectedJob.status === 'failed' ? 'Try again in converter' : 'Open converter'}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
