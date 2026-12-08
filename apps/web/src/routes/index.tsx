import { createFileRoute, Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { ArrowRight, Check, FileSpreadsheet, Lock, Moon, Sun, Upload, Download, SlidersHorizontal } from 'lucide-react'
import { Button } from '@sheetforge/ui/components/button'
import { Logo } from '@sheetforge/ui/components/logo'
import { useTheme } from '@sheetforge/ui/components/theme-provider'
import { TOKEN_KEY } from '@/lib/api'
import { SITE_URL } from '@/lib/site'

const TITLE = 'SheetForge: convert Excel and CSV to JSON, SQL, XML or CSV'
const DESCRIPTION =
  'Upload an .xlsx, .xls or .csv file and get clean JSON, SQL inserts, XML or CSV in seconds. Headers become keys, numbers stay numbers, and your file is parsed in your browser.'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { name: 'robots', content: 'index, follow' },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:url', content: `${SITE_URL}/` },
    ],
    links: [{ rel: 'canonical', href: `${SITE_URL}/` }],
  }),
  component: Landing,
})

type Format = 'json' | 'sql' | 'xml' | 'csv'
const FORMATS: { id: Format; label: string; blurb: string }[] = [
  { id: 'json', label: 'JSON', blurb: 'An array of objects, one per row. Header cells become keys.' },
  { id: 'sql', label: 'SQL', blurb: 'INSERT statements ready to paste into Postgres, MySQL or SQLite.' },
  { id: 'xml', label: 'XML', blurb: 'One <row> element per line, for older systems and feeds.' },
  { id: 'csv', label: 'CSV', blurb: 'A clean comma-separated file with consistent quoting.' },
]

const SAMPLE = `order_id\tcity\tqty
A-1042\tCasablanca\t1284
A-1043\tRabat\t962
A-1044\tTangier\t431`

const FAQ = [
  {
    q: 'Which files can I convert?',
    a: 'Excel workbooks (.xlsx and .xls) and CSV files. The first row is read as the header, and every row after it becomes a record.',
  },
  {
    q: 'Is my spreadsheet uploaded to a server?',
    a: 'The conversion itself runs in your browser. The original file is stored in your private workspace so you can find it again, and only you can download it.',
  },
  {
    q: 'What output formats are supported?',
    a: 'JSON, SQL INSERT statements, XML and CSV. You can switch between them after uploading without uploading again.',
  },
  {
    q: 'Do numbers stay numbers?',
    a: 'Yes. Numeric cells are written as numbers in JSON and SQL, and text cells are quoted, so the output is ready for an API or a database.',
  },
  {
    q: 'Is SheetForge free?',
    a: 'Spreadsheet conversion is free with an account. Word document and image conversion are in early access and can be requested from the app.',
  },
]

/* ---------- tiny converter for the live demo ---------- */
function parseRows(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => (line.includes('\t') ? line.split('\t') : line.split(',')).map((c) => c.trim()))
}
const isNum = (v: string) => v !== '' && !Number.isNaN(Number(v))
const sqlVal = (v: string) => (isNum(v) ? v : `'${v.replace(/'/g, "''")}'`)
const xmlEsc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const csvVal = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

function convert(text: string, format: Format): string {
  const [header = [], ...rows] = parseRows(text)
  if (header.length === 0) return ''
  const keys = header.map((h, i) => h.replace(/\s+/g, '_') || `column_${i + 1}`)
  switch (format) {
    case 'json':
      return JSON.stringify(
        rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, isNum(r[i] ?? '') ? Number(r[i]) : (r[i] ?? '')]))),
        null,
        2,
      )
    case 'sql':
      return rows.map((r) => `INSERT INTO sheet (${keys.join(', ')}) VALUES (${keys.map((_, i) => sqlVal(r[i] ?? '')).join(', ')});`).join('\n')
    case 'xml':
      return `<rows>\n${rows
        .map((r) => `  <row>\n${keys.map((k, i) => `    <${k}>${xmlEsc(r[i] ?? '')}</${k}>`).join('\n')}\n  </row>`)
        .join('\n')}\n</rows>`
    case 'csv':
      return [keys, ...rows].map((r) => r.map((c) => csvVal(c ?? '')).join(',')).join('\n')
  }
}

function Landing() {
  const signedIn = typeof window !== 'undefined' && !!localStorage.getItem(TOKEN_KEY)
  const { resolvedTheme, setTheme } = useTheme()
  const [input, setInput] = useState(SAMPLE)
  const [format, setFormat] = useState<Format>('json')
  const output = useMemo(() => convert(input, format), [input, format])
  const rows = useMemo(() => parseRows(input), [input])

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'SheetForge',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Web',
        url: `${SITE_URL}/`,
        description: DESCRIPTION,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  }

  const primaryCta = signedIn ? (
    <Button size="lg" className="h-12 rounded-xl px-5 text-base" nativeButton={false} render={<Link to="/convert" />}>
      Open the converter <ArrowRight aria-hidden="true" />
    </Button>
  ) : (
    <Button size="lg" className="h-12 rounded-xl px-5 text-base" nativeButton={false} render={<Link to="/auth" />}>
      Start converting, free <ArrowRight aria-hidden="true" />
    </Button>
  )

  return (
    <div className="min-h-svh bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Header */}
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 rounded-lg" aria-label="SheetForge home">
          <Logo />
          <span className="text-base font-extrabold tracking-tight">SheetForge</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-sm font-medium">
          <a href="#formats" className="hidden rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground sm:block">Formats</a>
          <a href="#faq" className="hidden rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground sm:block">FAQ</a>
          <Button
            variant="ghost"
            size="icon"
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          >
            {resolvedTheme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </Button>
          {signedIn ? (
            <Button variant="outline" nativeButton={false} render={<Link to="/home" />}>Dashboard</Button>
          ) : (
            <Button variant="outline" nativeButton={false} render={<Link to="/auth" />}>Sign in</Button>
          )}
        </nav>
      </header>

      <main>
        {/* Hero: copy left, working demo right */}
        <section className="mx-auto grid max-w-6xl gap-12 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:pt-20">
          <div className="flex flex-col gap-6">
            <p className="inline-flex w-fit items-center gap-2 rounded-full border bg-accent/50 px-3 py-1 text-xs font-semibold text-accent-foreground">
              <FileSpreadsheet className="size-3.5" aria-hidden="true" /> .xlsx · .xls · .csv
            </p>
            <h1 className="text-5xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl">
              Spreadsheets in.
              <br />
              <span className="text-primary">Clean data</span> out.
            </h1>
            <p className="max-w-lg text-lg text-pretty text-muted-foreground">
              Turn an Excel or CSV file into JSON, SQL, XML or CSV in three steps. Headers become keys, numbers stay
              numbers, and the parsing happens in your browser.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {primaryCta}
              <a href="#demo" className="rounded-lg px-2 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
                Try the live demo, no account
              </a>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {['Free for spreadsheets', 'Private by default', 'Dark mode'].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-primary" aria-hidden="true" /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Live demo */}
          <div id="demo" className="scroll-mt-8 rounded-2xl border bg-accent/30 p-2 shadow-sm dot-grid">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col overflow-hidden rounded-xl border bg-card">
                <div className="flex h-11 items-center justify-between border-b px-3">
                  <label htmlFor="demo-input" className="text-sm font-semibold">Your rows</label>
                  <span className="text-xs text-muted-foreground tabular-nums">{Math.max(rows.length - 1, 0)} rows</span>
                </div>
                <textarea
                  id="demo-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  spellCheck={false}
                  aria-describedby="demo-hint"
                  className="min-h-64 flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed outline-none focus-visible:bg-accent/20"
                />
                <p id="demo-hint" className="border-t px-3 py-2 text-xs text-muted-foreground">
                  Edit the rows, or paste cells copied from Excel.
                </p>
              </div>
              <div className="flex flex-col overflow-hidden rounded-xl border bg-card">
                <div role="tablist" aria-label="Output format" className="flex h-11 items-center gap-1 border-b px-1.5">
                  {FORMATS.map((f) => (
                    <button
                      key={f.id}
                      role="tab"
                      aria-selected={format === f.id}
                      aria-controls="demo-output"
                      onClick={() => setFormat(f.id)}
                      className="h-8 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground aria-selected:bg-primary aria-selected:text-primary-foreground"
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <pre
                  id="demo-output"
                  role="tabpanel"
                  aria-live="polite"
                  tabIndex={0}
                  className="max-h-80 min-h-64 flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed"
                >
                  {output || 'Add a header row to see output.'}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how" className="border-y bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 id="how" className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">
              Three steps. No setup.
            </h2>
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {[
                { icon: Upload, title: 'Upload', body: 'Drop an .xlsx, .xls or .csv file. We read the first sheet and its header row.' },
                { icon: SlidersHorizontal, title: 'Choose a format', body: 'Pick JSON, SQL, XML or CSV and preview the result before you take it.' },
                { icon: Download, title: 'Download', body: 'Copy the output or download the file. Your conversion is saved to your history.' },
              ].map((s, i) => (
                <li key={s.title} className="flex flex-col gap-3 rounded-xl border bg-card p-6">
                  <span className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-primary text-sm font-extrabold text-primary-foreground tabular-nums">
                      {i + 1}
                    </span>
                    <s.icon className="size-5 text-muted-foreground" aria-hidden="true" />
                  </span>
                  <h3 className="text-lg font-bold">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Formats */}
        <section id="formats" aria-labelledby="formats-h" className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr]">
          <div className="flex flex-col gap-4">
            <h2 id="formats-h" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Four outputs from one file</h2>
            <p className="text-muted-foreground">
              Switch formats after uploading without uploading again. Each one is built for where the data goes next.
            </p>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            {FORMATS.map((f) => (
              <div key={f.id} className="rounded-xl border bg-card p-6">
                <dt className="font-mono text-sm font-bold text-primary">.{f.id}</dt>
                <dd className="mt-2 text-sm text-muted-foreground">{f.blurb}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Privacy */}
        <section aria-labelledby="privacy" className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 rounded-2xl bg-primary p-8 text-primary-foreground sm:flex-row sm:items-center sm:p-10">
            <Lock className="size-8 shrink-0" aria-hidden="true" />
            <div className="flex-1">
              <h2 id="privacy" className="text-2xl font-extrabold tracking-tight">Your files stay yours</h2>
              <p className="mt-1 opacity-90">
                Parsing runs in your browser. Stored originals are private to your account and served through short-lived links.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-h" className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr]">
          <h2 id="faq-h" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Questions</h2>
          <div className="divide-y rounded-xl border bg-card">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="border-t bg-muted/40">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
            <h2 className="text-3xl font-extrabold tracking-tight">Convert your first sheet in under a minute.</h2>
            {primaryCta}
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
        <span>© {new Date().getFullYear()} SheetForge</span>
        <span>Built by Mouad Takhdoukhi</span>
      </footer>
    </div>
  )
}
