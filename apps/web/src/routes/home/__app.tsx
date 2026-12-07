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
  FileSpreadsheet,
  Image,
  RefreshCw,
  X,
} from 'lucide-react'
import { Button } from '@sheetforge/ui/components/button'
import { FormulaBar } from '@sheetforge/ui/components/formula-bar'
import { CellRef } from '@sheetforge/ui/components/cell-ref'
import { GridTable, type GridColumn } from '@sheetforge/ui/components/grid-table'
import { StatusDot, type StatusTone } from '@sheetforge/ui/components/status-dot'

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

  const columns: GridColumn<ConversionJob>[] = [
    {
      key: 'conversion',
      header: 'Conversion',
      cell: (job) => (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase">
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
    { cell: 'A2', label: 'Conversions', value: loadState === 'ready' ? totalJobs : '—', tone: 'text-foreground' },
    { cell: 'B2', label: 'Done', value: loadState === 'ready' ? completed : '—', tone: 'text-success' },
    { cell: 'C2', label: 'Failed', value: loadState === 'ready' ? failed : '—', tone: failed > 0 ? 'text-destructive' : 'text-foreground' },
  ]

  return (
    <div className="flex flex-col gap-10 text-left">
      <FormulaBar
        cell="A1"
        title={user?.firstName ? `Hi ${user.firstName}` : 'Dashboard'}
        description="Turn spreadsheets into JSON, SQL, XML or CSV. Your recent conversions are below."
        actions={
          <Button nativeButton={false} render={<Link to="/convert" />} size="lg" className="h-10 px-4 font-semibold">
            <FileSpreadsheet aria-hidden="true" />
            Convert a spreadsheet
          </Button>
        }
      />

      {/* KPI cells: adjacent cells sharing borders, like a row in a sheet */}
      <section aria-label="Totals" className="grid grid-cols-3 overflow-hidden rounded-lg border bg-card">
        {kpis.map((k) => (
          <div key={k.cell} className="flex flex-col gap-2 border-r border-grid p-4 last:border-r-0 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{k.label}</span>
              <CellRef className="hidden sm:inline-flex" aria-hidden="true">{k.cell}</CellRef>
            </div>
            <span className={`font-mono text-3xl font-semibold tabular-nums ${k.tone}`}>
              {loadState === 'loading' ? <span className="inline-block h-8 w-12 animate-pulse rounded-sm bg-muted align-middle" /> : k.value}
            </span>
          </div>
        ))}
      </section>

      {/* Recent conversions as a sheet */}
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
          <div aria-busy="true" aria-label="Loading conversions" className="overflow-hidden rounded-lg border bg-card">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex h-11 items-center gap-4 border-b border-grid px-4 last:border-b-0">
                <div className="h-3 w-6 animate-pulse rounded-sm bg-muted" />
                <div className="h-3 w-28 animate-pulse rounded-sm bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded-sm bg-muted" />
              </div>
            ))}
          </div>
        ) : loadState === 'error' ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border bg-card sheet-grid px-6 py-12 text-center">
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
          <div className="flex flex-col items-center gap-3 rounded-lg border bg-card sheet-grid px-6 py-12 text-center">
            <CellRef>A1</CellRef>
            <div className="space-y-1">
              <p className="font-semibold">This sheet is empty</p>
              <p className="text-sm text-muted-foreground">Your first conversion takes about a minute.</p>
            </div>
            <Link to="/convert" className="text-sm font-semibold text-primary hover:underline">
              Convert your first file →
            </Link>
          </div>
        ) : (
          <GridTable
            caption="Recent conversions"
            columns={columns}
            rows={jobs.slice(0, 8)}
            rowKey={(job) => job.id}
            onRowClick={setSelectedJob}
            rowLabel={(job) => `Open ${job.sourceFormat} to ${job.targetFormat} job details`}
          />
        )}
      </section>

      {/* Tools as adjacent cells */}
      <section aria-labelledby="tools-heading" className="flex flex-col gap-3">
        <h2 id="tools-heading" className="text-lg font-bold tracking-tight">
          What you can convert
        </h2>
        <div className="grid overflow-hidden rounded-lg border bg-card md:grid-cols-3">
          <Link
            to="/convert"
            className="group relative flex flex-col gap-3 border-b border-grid p-5 transition-colors hover:bg-selection md:border-r md:border-b-0"
          >
            <span className="flex items-center justify-between">
              <FileSpreadsheet className="size-5 text-primary" aria-hidden="true" />
              <CellRef aria-hidden="true">A4</CellRef>
            </span>
            <span className="space-y-1">
              <span className="block font-semibold">Spreadsheets</span>
              <span className="block text-sm text-muted-foreground">XLSX, XLS, CSV or ODS to JSON, SQL, XML or CSV.</span>
            </span>
            <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold text-primary">
              Open converter <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>

          {[
            { cell: 'B4', title: 'Documents', feature: 'Document conversion', body: 'Word and PDF files to clean text or Markdown.', icon: BookOpen },
            { cell: 'C4', title: 'Images', feature: 'Image to text (OCR)', body: 'Pull the text out of scans and photos.', icon: Image },
          ].map(({ cell, title, feature, body, icon: Icon }) => (
            <button
              key={title}
              type="button"
              onClick={() => openProGate(feature)}
              aria-haspopup="dialog"
              className="group flex flex-col gap-3 border-b border-grid p-5 text-left transition-colors last:border-b-0 hover:bg-selection md:border-r md:border-b-0 md:last:border-r-0"
            >
              <span className="flex w-full items-center justify-between">
                <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
                <span className="flex items-center gap-1.5">
                  <span className="rounded-sm border px-1 font-mono text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Pro</span>
                  <CellRef aria-hidden="true">{cell}</CellRef>
                </span>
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
              className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border bg-card text-left shadow-xl animate-in zoom-in-95 duration-100"
            >
              <div className="flex items-start justify-between gap-4 border-b border-border p-5">
                <div className="space-y-1">
                  <h2 id="job-title" className="flex items-center gap-2 font-mono text-lg font-bold tracking-tight uppercase">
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
                    <dl className="divide-y divide-border rounded-md border text-sm">
                      {Object.entries(selectedJob.options).map(([key, val]) => (
                        <div key={key} className="flex justify-between gap-4 px-3 py-2">
                          <dt className="font-mono text-xs text-muted-foreground">{key}</dt>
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
