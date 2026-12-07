import { createFileRoute, redirect } from '@tanstack/react-router'
import { useState, useMemo, useRef, ChangeEvent, DragEvent, useEffect } from 'react'
import { useConverterStore } from '@/stores/converterStore'
import { generateSql } from '@/utils/sqlGenerator'
import { exportToCsv, exportToJson, exportToXml } from '@/utils/dataExporter'
import api from '@/lib/api'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@sheetforge/ui/components/card'
import { Button } from '@sheetforge/ui/components/button'
import { Input } from '@sheetforge/ui/components/input'
import { Label } from '@sheetforge/ui/components/label'
import { AlertMatrix, type AlertMessage } from '@sheetforge/ui/components/AlertMatrix'
import { FormulaBar } from '@sheetforge/ui/components/formula-bar'
import { CellRef, columnLetter } from '@sheetforge/ui/components/cell-ref'

import {
  FileSpreadsheet,
  Upload,
  Database,
  FileText,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Copy,
  Check,
  Download,
  Trash2,
  Table as TableIcon,
  Code,
  FileCode,
  X,
  Loader2,
  ArrowUp,
  ArrowDown
} from 'lucide-react'

import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  SortingState
} from '@tanstack/react-table'

export const Route = createFileRoute('/convert')({
  // ─── STATIC ROUTE INTRUSION GUARD ───
  beforeLoad: () => {
    const isStaticMode = import.meta.env.VITE_API_BASE_URL === 'NO'
    const activeSessionToken = localStorage.getItem('sheetforge_jwt_token')
    
    // Allow pass-through if running in offline static mode or if a token exists
    if (!isStaticMode && !activeSessionToken) {
      throw redirect({ to: '/auth' })
    }
  },
  component: ConvertPage,
})

type ConversionTargetFormat = 'sql' | 'json' | 'csv' | 'xml'

function ConvertPage() {
  const {
    file,
    fileName,
    fileSize,
    sheets,
    currentSheet,
    columns,
    rawRows,
    tableName,
    dbDialect,
    inferredTypes,
    customTypes,
    columnExclusions,
    primaryKey,
    jsonFormat,
    isLoading,
    error,
    setSheet,
    setDbDialect,
    setTableName,
    toggleColumnExclusion,
    setColumnType,
    setPrimaryKey,
    setJsonFormat,
    reset,
    parseFile,
  } = useConverterStore()

  // Local UI States
  const [dragActive, setDragActive] = useState(false)
  const [activeTab, setActiveTab] = useState<'preview' | 'sql' | 'json' | 'csv' | 'xml'>('preview')
  const [copied, setCopied] = useState(false)
  const [columnSearch, setColumnSearch] = useState('')
  const [rowSearch, setRowSearch] = useState('')
  const [alert, setAlert] = useState<AlertMessage | null>(null)
  const [isUploading, setIsUploading] = useState(false)

  // Stage Targets
  const [stagedFile, setStagedFile] = useState<File | null>(null)
  const [chosenTargetFormat, setChosenTargetFormat] = useState<ConversionTargetFormat>('json')

  // XML Custom Elements
  const [xmlRootElement, setXmlRootElement] = useState('dataset')
  const [xmlRowElement, setXmlRowElement] = useState('row')

  const fileInputRef = useRef<HTMLInputElement>(null)

  const isStaticMode = import.meta.env.VITE_API_BASE_URL === 'NO'

  // Synchronize runtime parsing errors down to AlertMatrix
  useEffect(() => {
    if (error) {
      setAlert({ type: 'error', text: error })
    }
  }, [error])

  // ─── ADAPTIVE DATA INGESTION PIPELINE EXECUTION ───
  const processDocumentPipeline = async () => {
    if (!stagedFile) return
    
    setIsUploading(true)
    
    try {
      const preservedFileBlob = stagedFile.slice(0, stagedFile.size, stagedFile.type);
      const stableFilePayload = new File([preservedFileBlob], stagedFile.name, {
        type: stagedFile.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      // ─── OPTION A: HYBRID IN-BROWSER STATIC COMPILER ───
      if (isStaticMode) {
        setAlert({ type: 'pending', text: 'Reading your file…' })
        
        // Simulates network frame delay for high density UI styling fidelity
        await new Promise((resolve) => setTimeout(resolve, 700))
        
        // Feed the file directly to your client-side data parsing layout store
        await parseFile(stableFilePayload)
        setActiveTab(chosenTargetFormat)
        setAlert({ type: 'success', text: 'File converted. Check the result below.' })
        setIsUploading(false)
        return
      }

      // ─── OPTION B: PRODUCTION CLOUD S3 PIPELINE ───
      setAlert({ type: 'pending', text: 'Preparing your conversion…' })
      const ext = stableFilePayload.name.split('.').pop()?.toLowerCase() || 'xlsx'
      
      const jobResponse = await api.post('/conversion_jobs', {
        conversionType: `${ext}_to_${chosenTargetFormat}`,
        sourceFormat: ext,
        targetFormat: chosenTargetFormat,
        options: { delimiter: ';', sheet_name: currentSheet || 'Sheet1', encoding: 'UTF-8' }
      })

      const registeredJobId = jobResponse.data.id

      setAlert({ type: 'pending', text: 'Uploading your file…' })
      const multipartPayload = new FormData()
      multipartPayload.append('file', stableFilePayload)
      multipartPayload.append('jobId', registeredJobId)
      multipartPayload.append('role', 'input')

      await api.post('/media_objects', multipartPayload)

      await parseFile(stableFilePayload)
      setActiveTab(chosenTargetFormat)
      setAlert({ type: 'success', text: 'File uploaded and converted. Check the result below.' })
    } catch (err: any) {
      console.error(err)
      setAlert({ 
        type: 'error', 
        text: err.response?.data?.detail || "We couldn't upload your file. Check your connection and try again." 
      })
    } finally {
      setIsUploading(false)
    }
  }

  const handleClearWorkspace = () => {
    setStagedFile(null)
    reset()
  }

  // Drag & Drop Event Handlers
  const handleDrag = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleStageValidation = (target: File) => {
    const ext = target.name.split('.').pop()?.toLowerCase()
    if (['xlsx', 'xls', 'csv'].includes(ext || '')) {
      setStagedFile(target)
      setAlert(null)
    } else {
      setAlert({ type: 'error', text: "That file type isn't supported. Choose an .xlsx, .xls or .csv file." })
    }
  }

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleStageValidation(e.dataTransfer.files[0])
    }
  }

  const handleFileInput = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleStageValidation(e.target.files[0])
    }
  }

  const formatBytes = (bytes: number | null): string => {
    if (bytes === null) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  // TanStack Table Configuration Maps
  const tableColumns = useMemo(() => {
    return columns
      .filter((col) => !columnExclusions[col])
      .map((col) => ({
        accessorKey: col,
        header: col,
        cell: (info: any) => {
          const val = info.getValue()
          if (val === null || val === undefined) {
            return <span className="text-muted-foreground italic text-xs">null</span>
          }
          if (typeof val === 'boolean') {
            return (
              <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-medium ${val ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>
                {val ? 'true' : 'false'}
              </span>
            )
          }
          if (val instanceof Date) {
            return val.toLocaleDateString()
          }
          return String(val)
        },
      }))
  }, [columns, columnExclusions])

  const [sorting, setSorting] = useState<SortingState>([])

  const table = useReactTable({
    data: rawRows,
    columns: tableColumns,
    state: { sorting, globalFilter: rowSearch },
    onSortingChange: setSorting,
    onGlobalFilterChange: setRowSearch,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  })

  // Computed Text Code Exports
  const generatedSqlCode = useMemo(() => {
    if (!file || rawRows.length === 0) return ''
    return generateSql({
      dialect: dbDialect,
      tableName,
      columns,
      inferredTypes,
      customTypes,
      columnExclusions,
      primaryKey,
      rows: rawRows,
    })
  }, [file, dbDialect, tableName, columns, inferredTypes, customTypes, columnExclusions, primaryKey, rawRows])

  const generatedJsonCode = useMemo(() => {
    if (!file || rawRows.length === 0) return ''
    return exportToJson(rawRows, columns, columnExclusions, jsonFormat, primaryKey)
  }, [file, rawRows, columns, columnExclusions, jsonFormat, primaryKey])

  const generatedCsvCode = useMemo(() => {
    if (!file || rawRows.length === 0) return ''
    return exportToCsv(rawRows, columns, columnExclusions)
  }, [file, rawRows, columns, columnExclusions])

  const generatedXmlCode = useMemo(() => {
    if (!file || rawRows.length === 0) return ''
    return exportToXml(rawRows, columns, columnExclusions, xmlRootElement, xmlRowElement)
  }, [file, rawRows, columns, columnExclusions, xmlRootElement, xmlRowElement])

  const activeCodeContent = useMemo(() => {
    switch (activeTab) {
      case 'sql': return generatedSqlCode
      case 'json': return generatedJsonCode
      case 'csv': return generatedCsvCode
      case 'xml': return generatedXmlCode
      default: return ''
    }
  }, [activeTab, generatedSqlCode, generatedJsonCode, generatedCsvCode, generatedXmlCode])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCodeContent)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy code parameters', err)
    }
  }

  const handleDownload = () => {
    let content = activeCodeContent
    let extension = 'txt'
    let mimeType = 'text/plain'

    switch (activeTab) {
      case 'sql': extension = 'sql'; mimeType = 'application/sql'; break
      case 'json': extension = 'json'; mimeType = 'application/json'; break
      case 'csv': extension = 'csv'; mimeType = 'text/csv'; break
      case 'xml': extension = 'xml'; mimeType = 'application/xml'; break
    }

    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const downloadName = tableName ? `${tableName}.${extension}` : `export.${extension}`
    a.download = downloadName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const sqlTypesList = useMemo(() => {
    if (dbDialect === 'mysql') {
      return ['INT', 'BIGINT', 'VARCHAR(255)', 'VARCHAR(100)', 'TEXT', 'DOUBLE', 'DECIMAL(10,2)', 'DATETIME', 'DATE', 'TINYINT(1)']
    }
    if (dbDialect === 'postgres') {
      return ['INTEGER', 'BIGINT', 'VARCHAR(255)', 'VARCHAR(100)', 'TEXT', 'DOUBLE PRECISION', 'NUMERIC(10,2)', 'TIMESTAMP', 'DATE', 'BOOLEAN']
    }
    return ['INTEGER', 'REAL', 'TEXT', 'BLOB', 'NONE']
  }, [dbDialect])

  const filteredColumns = useMemo(() => {
    return columns.filter((col) => col.toLowerCase().includes(columnSearch.toLowerCase()))
  }, [columns, columnSearch])

  const formatOptions: { id: ConversionTargetFormat; title: string; desc: string; icon: typeof Database }[] = [
    { id: 'json', title: 'JSON', desc: 'For apps and APIs', icon: FileCode },
    { id: 'sql', title: 'SQL', desc: 'A script to create and fill a table', icon: Database },
    { id: 'csv', title: 'CSV', desc: 'A clean, plain spreadsheet', icon: FileText },
    { id: 'xml', title: 'XML', desc: 'Tags you can name yourself', icon: Code },
  ]

  const isNumericColumn = (col: string) =>
    /INT|DOUBLE|DECIMAL|NUMERIC|REAL/i.test(customTypes[col] || inferredTypes[col] || '')

  const filteredRowCount = table.getFilteredRowModel().rows.length
  const { pageIndex, pageSize } = table.getState().pagination
  const shownFrom = filteredRowCount === 0 ? 0 : pageIndex * pageSize + 1
  const shownTo = Math.min((pageIndex + 1) * pageSize, filteredRowCount)

  const fieldLabel = 'text-sm font-medium text-muted-foreground'
  const selectClass = 'h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

  return (
    <div className="flex flex-col gap-8">
      <FormulaBar
        cell="B1"
        title="Convert a spreadsheet"
        description="Turn an Excel or CSV file into SQL, JSON, CSV or XML."
        actions={
          file ? (
            <Button variant="outline" onClick={handleClearWorkspace}>
              <Trash2 aria-hidden="true" />
              Start over
            </Button>
          ) : undefined
        }
      />

      <AlertMatrix message={alert} onClose={() => setAlert(null)} />

      {isLoading || isUploading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-[40vh] flex-col items-center justify-center gap-4 rounded-lg border bg-card sheet-grid p-8 text-center"
        >
          <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-primary" />
          <div className="space-y-1">
            <h2 className="text-base font-bold">Converting your file…</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              {isStaticMode
                ? 'Reading the rows in your browser. This usually takes a few seconds.'
                : 'Uploading and reading your file. This usually takes a few seconds.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Step 1: no file yet */}
          {!file && !stagedFile && (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center rounded-lg border-2 border-dashed sheet-grid p-8 text-center transition-colors sm:p-16 ${
                dragActive ? 'border-primary bg-selection' : 'border-grid bg-background hover:border-primary/50'
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileInput}
                accept=".xlsx,.xls,.csv"
                className="hidden"
                aria-label="Spreadsheet file"
              />
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-grid bg-background text-primary">
                <Upload aria-hidden="true" className="h-6 w-6" />
              </div>
              <h2 className="bg-background px-2 text-xl font-bold tracking-tight">
                {dragActive ? 'Drop to add your file' : 'Drop your spreadsheet here'}
              </h2>
              <p className="mt-1 bg-background px-2 text-sm text-muted-foreground">
                Drop an .xlsx, .xls or .csv file, or
              </p>
              {/* Click bubbles to the drop zone, which opens the file picker */}
              <Button type="button" size="lg" className="mt-4 px-5">
                Choose a file
              </Button>
            </div>
          )}

          {/* Step 2: file chosen, pick an output format */}
          {!file && stagedFile && (
            <Card className="mx-auto w-full max-w-xl rounded-lg p-6">
              <div className="space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileSpreadsheet aria-hidden="true" className="h-8 w-8 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold tracking-tight">{stagedFile.name}</h2>
                      <p className="font-mono text-sm text-muted-foreground tabular-nums">{formatBytes(stagedFile.size)}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleClearWorkspace}
                    aria-label="Remove file"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>

                <div className="space-y-3">
                  <h3 id="format-label" className="text-sm font-semibold">Convert to</h3>
                  <div role="radiogroup" aria-labelledby="format-label" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {formatOptions.map(({ id, title, desc, icon: Icon }, i) => {
                      const selected = chosenTargetFormat === id
                      return (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setChosenTargetFormat(id)}
                          className={`relative flex cursor-pointer items-center gap-3 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                            selected ? 'border-primary bg-selection ring-2 ring-primary' : 'border-grid bg-background hover:bg-header'
                          }`}
                        >
                          <span aria-hidden="true" className="absolute right-2 top-1.5 font-mono text-[10px] text-header-foreground">{columnLetter(i)}1</span>
                          <Icon aria-hidden="true" className={`h-5 w-5 shrink-0 ${selected ? 'text-primary' : 'text-muted-foreground'}`} />
                          <span>
                            <span className="block text-sm font-semibold">{title}</span>
                            <span className="block text-xs text-muted-foreground">{desc}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button variant="outline" size="lg" onClick={handleClearWorkspace} className="flex-1">
                    Cancel
                  </Button>
                  <Button size="lg" onClick={processDocumentPipeline} className="flex-1">
                    Convert to {chosenTargetFormat.toUpperCase()}
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {/* Step 3: result */}
          {file && (
            <div className="flex flex-col gap-6">
              <Card className="rounded-lg">
                <CardContent className="flex flex-col gap-5 p-5 lg:flex-row lg:items-end lg:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileSpreadsheet aria-hidden="true" className="h-8 w-8 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <h2 className="truncate text-lg font-bold tracking-tight">{fileName}</h2>
                        {tableColumns.length > 0 && rawRows.length > 0 && (
                          <CellRef title="Data range">A1:{columnLetter(tableColumns.length - 1)}{rawRows.length + 1}</CellRef>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        <span className="font-mono tabular-nums">{formatBytes(fileSize)}</span> · Sheet <span className="font-medium text-foreground">{currentSheet}</span> · <span className="font-mono tabular-nums">{rawRows.length.toLocaleString()}</span> rows
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:flex md:flex-wrap md:items-end">
                    {sheets.length > 1 && (
                      <div className="flex w-full flex-col gap-1.5 md:w-40">
                        <Label htmlFor="sheet-select" className={fieldLabel}>Sheet</Label>
                        <select id="sheet-select" value={currentSheet || ''} onChange={(e) => setSheet(e.target.value)} className={selectClass}>
                          {sheets.map((sheet) => <option key={sheet} value={sheet}>{sheet}</option>)}
                        </select>
                      </div>
                    )}

                    <div className="flex w-full flex-col gap-1.5 md:w-44">
                      <Label htmlFor="table-name" className={fieldLabel}>Table name</Label>
                      <Input id="table-name" type="text" value={tableName} onChange={(e: ChangeEvent<HTMLInputElement>) => setTableName(e.target.value)} placeholder="my_table" className="h-9" />
                    </div>

                    <div className="flex w-full flex-col gap-1.5 md:w-auto">
                      <span id="dialect-label" className={fieldLabel}>Database</span>
                      <div role="radiogroup" aria-labelledby="dialect-label" className="inline-flex w-full gap-0.5 rounded-md border border-grid bg-header p-0.5">
                        {[
                          { value: 'mysql', label: 'MySQL' },
                          { value: 'postgres', label: 'PostgreSQL' },
                          { value: 'sqlite', label: 'SQLite' },
                        ].map(({ value, label }) => (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={dbDialect === value}
                            onClick={() => setDbDialect(value as any)}
                            className={`flex-1 cursor-pointer whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                              dbDialect === value ? 'bg-background text-foreground ring-1 ring-primary' : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr] xl:grid-cols-[320px_1fr]">
                {/* Column settings */}
                <Card className="flex w-full flex-col gap-0 overflow-hidden rounded-lg py-0 lg:max-h-[650px]">
                  <CardHeader className="border-b border-grid bg-header p-4">
                    <CardTitle className="text-base font-bold">Columns</CardTitle>
                    <CardDescription className="text-sm">Untick a column to leave it out. Change its SQL type if needed.</CardDescription>
                  </CardHeader>

                  <CardContent className="flex w-full flex-col gap-3 overflow-hidden p-4">
                    <div className="relative w-full">
                      <Search aria-hidden="true" className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        aria-label="Search columns"
                        placeholder="Search columns"
                        value={columnSearch}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setColumnSearch(e.target.value)}
                        className="h-9 pl-8 pr-8"
                      />
                      {columnSearch && (
                        <button
                          type="button"
                          aria-label="Clear column search"
                          onClick={() => setColumnSearch('')}
                          className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                        >
                          <X aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="max-h-[300px] overflow-y-auto rounded-md border border-grid lg:max-h-[440px]">
                      {filteredColumns.length === 0 && (
                        <p className="px-3 py-4 text-center text-sm text-muted-foreground">No columns match “{columnSearch}”.</p>
                      )}
                      {filteredColumns.map((col) => {
                        const isExcluded = !!columnExclusions[col]
                        const inferredType = inferredTypes[col] || 'VARCHAR(255)'
                        const customType = customTypes[col] || ''
                        const isPK = primaryKey === col

                        return (
                          <div key={col} className={`flex border-b border-grid last:border-b-0 ${isPK ? 'bg-selection' : ''}`}>
                            <div
                              aria-hidden="true"
                              className="flex w-9 shrink-0 items-start justify-center border-r border-grid bg-header pt-2.5 font-mono text-[11px] font-medium text-header-foreground"
                            >
                              {columnLetter(columns.indexOf(col))}
                            </div>
                          <div className="min-w-0 flex-1 space-y-2 px-3 py-2">
                            <div className="flex w-full items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-1 items-center gap-2">
                                <input
                                  type="checkbox"
                                  id={`exclude-${col}`}
                                  checked={!isExcluded}
                                  onChange={() => toggleColumnExclusion(col)}
                                  className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
                                />
                                <Label
                                  htmlFor={`exclude-${col}`}
                                  className={`cursor-pointer select-none truncate font-mono text-sm ${isExcluded ? 'text-muted-foreground line-through' : 'text-foreground'}`}
                                  title={col}
                                >
                                  {col}
                                </Label>
                              </div>
                              {!isExcluded && (
                                <button
                                  type="button"
                                  onClick={() => setPrimaryKey(isPK ? null : col)}
                                  aria-pressed={isPK}
                                  aria-label={`Use ${col} as primary key`}
                                  title="Primary key"
                                  className={`cursor-pointer rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors ${
                                    isPK ? 'border-primary bg-background text-primary' : 'border-border text-muted-foreground hover:text-foreground'
                                  }`}
                                >
                                  Key
                                </button>
                              )}
                            </div>
                            {!isExcluded && (
                              <div className="flex w-full items-center gap-2 pl-6">
                                <label htmlFor={`type-${col}`} className="shrink-0 text-xs text-muted-foreground">Type</label>
                                <select
                                  id={`type-${col}`}
                                  value={customType || inferredType}
                                  onChange={(e) => setColumnType(col, e.target.value)}
                                  className="h-8 w-full rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                                >
                                  <optgroup label="Detected"><option value={inferredType}>{inferredType}</option></optgroup>
                                  <optgroup label="Other types">{sqlTypesList.filter(t => t !== inferredType).map(t => <option key={t} value={t}>{t}</option>)}</optgroup>
                                </select>
                              </div>
                            )}
                          </div>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>

                {/* Preview and output */}
                <div className="w-full min-w-0 space-y-4">
                  <div role="tablist" aria-label="Result view" className="flex w-full gap-1 overflow-x-auto border-b">
                    {[
                      { id: 'preview', label: 'Preview', icon: TableIcon },
                      { id: 'sql', label: 'SQL', icon: Database },
                      { id: 'json', label: 'JSON', icon: FileCode },
                      { id: 'csv', label: 'CSV', icon: FileText },
                      { id: 'xml', label: 'XML', icon: Code },
                    ].map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === id}
                        onClick={() => setActiveTab(id as any)}
                        className={`-mb-px flex cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
                          activeTab === id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Icon aria-hidden="true" className="h-4 w-4" />
                        {label}
                      </button>
                    ))}
                  </div>

                  {activeTab === 'preview' && (
                    <div role="tabpanel" className="w-full space-y-4">
                      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="relative w-full sm:max-w-xs">
                          <Search aria-hidden="true" className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            aria-label="Search rows"
                            placeholder="Search rows"
                            value={rowSearch}
                            onChange={(e: ChangeEvent<HTMLInputElement>) => setRowSearch(e.target.value)}
                            className="h-9 pl-8 pr-8"
                          />
                          {rowSearch && (
                            <button
                              type="button"
                              aria-label="Clear row search"
                              onClick={() => setRowSearch('')}
                              className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                            >
                              <X aria-hidden="true" className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground sm:justify-end">
                          <span className="font-mono tabular-nums">
                            Showing {shownFrom}–{shownTo} of {filteredRowCount.toLocaleString()} rows
                          </span>
                          <div className="flex items-center gap-2">
                            <label htmlFor="page-size">Rows per page</label>
                            <select
                              id="page-size"
                              value={pageSize}
                              onChange={(e) => table.setPageSize(Number(e.target.value))}
                              className="h-8 rounded-md border border-border bg-background px-2 font-mono text-sm text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                              {[10, 25, 50].map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="w-full overflow-x-auto rounded-lg border bg-card">
                        <table className="w-full min-w-[500px] border-collapse text-left text-sm">
                          <thead className="text-xs font-semibold text-muted-foreground">
                            <tr className="bg-header" aria-hidden="true">
                              <th className="w-10 border-r border-b border-grid" />
                              {table.getVisibleLeafColumns().map((column, i) => (
                                <th
                                  key={column.id}
                                  className="border-r border-b border-grid px-3 py-1 text-center font-mono text-[11px] font-medium text-header-foreground last:border-r-0"
                                >
                                  {columnLetter(i)}
                                </th>
                              ))}
                            </tr>
                            {table.getHeaderGroups().map((headerGroup) => (
                              <tr key={headerGroup.id}>
                                <th scope="col" className="w-10 border-r border-b border-grid bg-header">
                                  <span className="sr-only">Row</span>
                                </th>
                                {headerGroup.headers.map((header) => {
                                  const sorted = header.column.getIsSorted()
                                  const numeric = isNumericColumn(header.column.id)
                                  return (
                                    <th
                                      key={header.id}
                                      colSpan={header.colSpan}
                                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                                      className={`border-r border-b border-grid p-0 last:border-r-0 ${numeric ? 'text-right' : ''}`}
                                    >
                                      <button
                                        type="button"
                                        onClick={header.column.getToggleSortingHandler()}
                                        className={`flex w-full cursor-pointer items-center gap-1 px-3 py-2 font-mono hover:bg-header hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${numeric ? 'justify-end' : ''} ${sorted ? 'text-primary' : ''}`}
                                      >
                                        <span className="max-w-[140px] truncate">
                                          {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                                        </span>
                                        {sorted === 'asc' && <ArrowUp aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
                                        {sorted === 'desc' && <ArrowDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
                                      </button>
                                    </th>
                                  )
                                })}
                              </tr>
                            ))}
                          </thead>
                          <tbody>
                            {table.getRowModel().rows.length === 0 && (
                              <tr>
                                <td colSpan={tableColumns.length + 1} className="sheet-grid p-6 text-center text-sm text-muted-foreground">
                                  {rowSearch ? `No rows match “${rowSearch}”.` : 'This sheet has no rows.'}
                                </td>
                              </tr>
                            )}
                            {table.getRowModel().rows.map((row, r) => (
                              <tr key={row.id} className="group hover:bg-selection">
                                <th
                                  scope="row"
                                  className="relative w-10 border-r border-b border-grid bg-header text-center font-mono text-[11px] font-medium text-header-foreground group-last:border-b-0"
                                >
                                  {pageIndex * pageSize + r + 1}
                                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-primary opacity-0 group-hover:opacity-100" />
                                </th>
                                {row.getVisibleCells().map((cell) => {
                                  const numeric = typeof cell.getValue() === 'number' || isNumericColumn(cell.column.id)
                                  return (
                                    <td
                                      key={cell.id}
                                      className={`max-w-[160px] truncate border-r border-b border-grid px-3 py-2 text-xs last:border-r-0 group-last:border-b-0 ${numeric ? 'text-right font-mono tabular-nums' : ''}`}
                                    >
                                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </td>
                                  )
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {table.getPageCount() > 1 && (
                        <nav aria-label="Pagination" className="flex w-full items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <Button variant="outline" size="icon" aria-label="First page" onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()}><ChevronsLeft aria-hidden="true" /></Button>
                            <Button variant="outline" size="icon" aria-label="Previous page" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}><ChevronLeft aria-hidden="true" /></Button>
                          </div>
                          <span className="font-mono text-sm text-muted-foreground tabular-nums">
                            Page {pageIndex + 1} of {table.getPageCount()}
                          </span>
                          <div className="flex items-center gap-1">
                            <Button variant="outline" size="icon" aria-label="Next page" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}><ChevronRight aria-hidden="true" /></Button>
                            <Button variant="outline" size="icon" aria-label="Last page" onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()}><ChevronsRight aria-hidden="true" /></Button>
                          </div>
                        </nav>
                      )}
                    </div>
                  )}

                  {activeTab !== 'preview' && (
                    <div role="tabpanel" className="w-full space-y-3">
                      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex w-full items-center gap-3 sm:w-auto">
                          {activeTab === 'json' && (
                            <div className="flex w-full items-center gap-2">
                              <label htmlFor="json-format" className="shrink-0 text-sm text-muted-foreground">Shape</label>
                              <select
                                id="json-format"
                                value={jsonFormat}
                                onChange={(e) => setJsonFormat(e.target.value as any)}
                                className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-auto"
                              >
                                <option value="object-array">List of objects</option>
                                <option value="array-array">List of rows (arrays)</option>
                                <option value="keyed-object">Object keyed by primary key</option>
                              </select>
                            </div>
                          )}

                          {activeTab === 'xml' && (
                            <div className="flex w-full flex-wrap items-center gap-4 sm:flex-nowrap">
                              <div className="flex items-center gap-2">
                                <label htmlFor="xml-root" className="text-sm text-muted-foreground">Root tag</label>
                                <Input id="xml-root" type="text" value={xmlRootElement} onChange={(e: ChangeEvent<HTMLInputElement>) => setXmlRootElement(e.target.value)} className="h-8 w-28 font-mono" />
                              </div>
                              <div className="flex items-center gap-2">
                                <label htmlFor="xml-row" className="text-sm text-muted-foreground">Row tag</label>
                                <Input id="xml-row" type="text" value={xmlRowElement} onChange={(e: ChangeEvent<HTMLInputElement>) => setXmlRowElement(e.target.value)} className="h-8 w-28 font-mono" />
                              </div>
                            </div>
                          )}

                          {activeTab === 'sql' && (
                            <p className="text-sm text-muted-foreground">
                              Starts with <code className="font-mono text-foreground">DROP TABLE IF EXISTS</code>, so running it replaces a table with the same name.
                            </p>
                          )}
                          {activeTab === 'csv' && (
                            <p className="text-sm text-muted-foreground">Values that contain commas or quotes are wrapped in double quotes.</p>
                          )}
                        </div>

                        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                          <Button variant="outline" onClick={handleCopy} className="flex-1 sm:flex-initial">
                            {copied ? <Check aria-hidden="true" className="text-success" /> : <Copy aria-hidden="true" />}
                            <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
                          </Button>
                          <Button onClick={handleDownload} className="flex-1 sm:flex-initial">
                            <Download aria-hidden="true" />
                            Download .{activeTab}
                          </Button>
                        </div>
                      </div>

                      <pre
                        aria-label={`${activeTab.toUpperCase()} output`}
                        tabIndex={0}
                        className="max-h-[400px] overflow-auto whitespace-pre-wrap rounded-lg border border-grid bg-header p-5 text-left font-mono text-xs leading-relaxed text-foreground lg:max-h-[500px]"
                      >
                        {activeCodeContent}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
