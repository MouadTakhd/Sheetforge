// src/routes/home/__app.tsx — dashboard
import { createFileRoute, Link } from '@tanstack/react-router'
import { requireAuth } from '@/lib/auth-guard'
import { privateHead } from '@/lib/site'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '@/stores/auth'
import api from '@/lib/api'
import { openProGate } from '@/components/layout/Navigation'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  FileSpreadsheet,
  Image,
  RefreshCw,
  X,
} from 'lucide-react'
import { Button } from '@sheetforge/ui/components/button'
import { PageHeader } from '@sheetforge/ui/components/page-header'
import { DataTable, type DataColumn } from '@sheetforge/ui/components/data-table'
import { StatusDot, type StatusTone } from '@sheetforge/ui/components/status-dot'

export const Route = createFileRoute('/home/__app')({
  beforeLoad: requireAuth,
  head: () => privateHead('Dashboard'),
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

const isDone = (s: string) => s === 'completed' || s === 'done'

function statusTone(status: string): StatusTone {
  if (isDone(status)) return 'success'
  if (status === 'failed') return 'destructive'
  return 'warning'
}

function StatusPill({ status }: { status: string }) {
  const label = isDone(status) ? 'Done' : status === 'failed' ? 'Failed' : 'In progress'
  return <StatusDot tone={statusTone(status)}>{label}</StatusDot>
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

  const [jobs, setJobs] = useState<ConversionJob[]>([])
  const [totalJobs, setTotalJobs] = useState(0)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedJob, setSelectedJob] = useState<ConversionJob | null>(null)

  const fetchJobHistory = async () => {
    setIsRefreshing(true)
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

  const columns: DataColumn<ConversionJob>[] = [
    {
      key: 'conversion',
      header: 'Conversion',
      cell: (job) => (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold uppercase">
          {job.sourceFormat}
          <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
          {job.targetFormat}
        </span>
      ),
    },
    { key: 'status', header: 'Status', cell: (job) => <StatusPill status={job.status} /> },
    {
      key: 'id',
      header: 'Job ID',
      cell: (job) => <span className="font-mono text-xs text-muted-foreground">{job.id.slice(0, 15)}</span>,
      className: 'hidden sm:table-cell',
    },
    { key: 'progress', header: 'Progress', numeric: true, cell: (job) => `${job.progressPct}%` },
    {
      key: 'when',
      header: 'Started',
      numeric: true,
      cell: (job) => <span className="text-muted-foreground">{relativeTime(job.createdAt)}</span>,
    },
  ]

  const kpis = [
    { label: 'Conversions', value: loadState === 'ready' ? totalJobs : '—', tone: 'text-foreground' },
    { label: 'Done', value: loadState === 'ready' ? completed : '—', tone: 'text-success' },
    { label: 'Failed', value: loadState === 'ready' ? failed : '—', tone: failed > 0 ? 'text-destructive' : 'text-foreground' },
  ]

  return (
    <div className="flex flex-col gap-10 text-left">
      <PageHeader
        title={user?.firstName ? `Hi ${user.firstName}` : 'Dashboard'}
        description="Turn spreadsheets into JSON, SQL, XML or CSV. Your recent conversions are below."
        actions={
          <Button nativeButton={false} render={<Link to="/convert" />} size="lg" className="h-11 rounded-xl px-5 font-semibold">
            <FileSpreadsheet aria-hidden="true" />
            Convert a spreadsheet
          </Button>
        }
      />

      {/* Totals */}
      <section aria-label="Totals" className="grid grid-cols-3 gap-3 sm:gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="flex flex-col gap-1 rounded-xl border bg-card p-4 sm:p-5">
            <span className="text-sm text-muted-foreground">{k.label}</span>
            <span className={`text-3xl font-extrabold tracking-tight tabular-nums ${k.tone}`}>
              {loadState === 'loading' ? <span className="inline-block h-8 w-12 animate-pulse rounded-md bg-muted align-middle" /> : k.value}
            </span>
          </div>
        ))}
      </section>

      {/* Recent conversions */}
      <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-4">
          <h2 id="recent-heading" className="text-lg font-bold tracking-tight">
            Recent conversions
          </h2>
          <Button variant="ghost" onClick={() => void fetchJobHistory()} disabled={isRefreshing} className="text-muted-foreground">
            <RefreshCw className={isRefreshing ? 'animate-spin' : undefined} aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {loadState === 'loading' ? (
          <div aria-busy="true" aria-label="Loading conversions" className="overflow-hidden rounded-xl border bg-card">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex h-12 items-center gap-4 border-b border-grid px-4 last:border-b-0">
                <div className="h-3 w-6 animate-pulse rounded-sm bg-muted" />
                <div className="h-3 w-28 animate-pulse rounded-sm bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded-sm bg-muted" />
              </div>
            ))}
          </div>
        ) : loadState === 'error' ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card dot-grid px-6 py-12 text-center">
            <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">We couldn't load your conversions</p>
              <p className="text-sm text-muted-foreground">The server didn't answer. It can take a few seconds to wake up.</p>
            </div>
            <Button variant="outline" onClick={() => void fetchJobHistory()}>
              Try again
            </Button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card dot-grid px-6 py-12 text-center">
            <FileSpreadsheet className="size-6 text-muted-foreground" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">No conversions yet</p>
              <p className="text-sm text-muted-foreground">Your first conversion takes about a minute.</p>
            </div>
            <Link to="/convert" className="text-sm font-semibold text-primary hover:underline">
              Convert your first file →
            </Link>
          </div>
        ) : (
          <DataTable
            caption="Recent conversions"
            columns={columns}
            rows={jobs.slice(0, 8)}
            rowKey={(job) => job.id}
            onRowClick={setSelectedJob}
            rowLabel={(job) => `Open ${job.sourceFormat} to ${job.targetFormat} job details`}
          />
        )}
      </section>

      {/* What you can convert */}
      <section aria-labelledby="tools-heading" className="flex flex-col gap-3">
        <h2 id="tools-heading" className="text-lg font-bold tracking-tight">
          What you can convert
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Link
            to="/convert"
            className="group flex flex-col gap-3 rounded-xl border bg-card p-5 transition-colors hover:border-primary/50"
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <FileSpreadsheet className="size-5" aria-hidden="true" />
            </span>
            <span className="space-y-1">
              <span className="block font-semibold">Spreadsheets</span>
              <span className="block text-sm text-muted-foreground">XLSX, XLS or CSV to JSON, SQL, XML or CSV.</span>
            </span>
            <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold text-primary">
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
              className="group flex flex-col gap-3 rounded-xl border bg-card p-5 text-left transition-colors hover:border-primary/50"
            >
              <span className="flex w-full items-start justify-between">
                <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="rounded-md bg-muted px-1.5 py-px text-[11px] font-semibold text-muted-foreground">Pro</span>
              </span>
              <span className="space-y-1">
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-muted-foreground">{body}</span>
              </span>
              <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold">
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
              className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-xl animate-in zoom-in-95 duration-100"
            >
              <div className="flex items-start justify-between gap-4 border-b border-border p-5">
                <div className="space-y-1">
                  <h2 id="job-title" className="flex items-center gap-2 text-lg font-bold tracking-tight uppercase">
                    {selectedJob.sourceFormat}
                    <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                    {selectedJob.targetFormat}
                  </h2>
                  <p className="font-mono text-xs break-all text-muted-foreground">{selectedJob.id}</p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedJob(null)} aria-label="Close" className="-mt-1 -mr-2">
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
                    <dl className="divide-y divide-border rounded-xl border text-sm">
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
                <Button variant="outline" onClick={() => setSelectedJob(null)}>
                  Close
                </Button>
                <Button
                  nativeButton={false}
                  render={<Link to="/convert" />}
                  onClick={() => setSelectedJob(null)}
                  className="font-semibold"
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
