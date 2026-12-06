import { useMemo, useState } from 'react'
import { chartAxisTicks, smoothChartPath } from './chart'
import {
  createDeal,
  createLead,
  createTask,
  createSeedData,
  deleteDeal,
  deleteLead,
  deleteTask,
  filterTasks,
  getDashboardSnapshot,
  loadData,
  moveTask,
  resetData,
  saveData,
  setTaskBlocked,
  updateDeal,
  updateLead,
  updateTask,
} from './data'
import type { Deal, Division, Lead, Priority, TaskInput, TaskStatus, TaskSummary, TrendMetric } from './data/types'

type Data = ReturnType<typeof loadData>
type Task = Data['tasks'][number]
type Person = Data['people'][number]
type Filters = Parameters<typeof getDashboardSnapshot>[1]
type Period = Filters['period']
type View = 'dashboard' | 'kanban'
type FormValue = { id?: string; title: string; description: string; division: Division | ''; assigneeId: string; priority: Priority; dueDate: string; status: TaskStatus; blocked: boolean; blockedReason: string }
type BusinessForm = { kind: 'lead' | 'deal'; id?: string; name?: string; source?: string; leadStatus?: string; title?: string; customer?: string; amount?: number; dealStatus?: string; createdAt?: string; closedAt?: string }

const statuses: TaskStatus[] = ['Backlog', 'Siap dikerjakan', 'Dikerjakan', 'Review', 'Selesai']
const periodOptions: { value: Period; label: string }[] = [
  { value: 'today', label: 'Hari ini' },
  { value: 'last_7_days', label: '7 hari terakhir' },
  { value: 'this_month', label: 'Bulan ini' },
  { value: 'all', label: 'Semua data' },
]
const currency = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
const number = new Intl.NumberFormat('id-ID')
const dateText = (value?: string) => value ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(`${value.slice(0, 10)}T12:00:00`)) : 'Tanpa tenggat'
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
const getStatus = (task: Pick<Data['tasks'][number], 'blocked' | 'status'> | Pick<TaskSummary, 'blocked' | 'status'>) => task.blocked ? 'Terhambat' : task.status
const localDateTime = (date = new Date()) => { const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return adjusted.toISOString().slice(0, 16) }

const iconArt: Record<string, React.ReactNode> = {
  dashboard: <><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="11" width="7" height="10" rx="1.5"/><rect x="3" y="14" width="8" height="7" rx="1.5"/></>,
  add: <><path d="M12 5v14M5 12h14"/></>,
  tune: <><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="8" cy="18" r="2" fill="currentColor"/></>,
  calendar_month: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></>,
  domain: <><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5"/><path d="M8 9h.01M12 9h.01M16 9h.01M8 12h.01M12 12h.01M16 12h.01"/></>,
  person: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  schedule: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  arrow_forward: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  payments: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/></>,
  person_add: <><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/></>,
  handshake: <><path d="m3 12 4-4 4 1 2-1 7 4-5 6-4-2-3 1-5-5Z"/><path d="m7 8 3-3 5 1 2 2M8 13l4 3M11 11l5 4M14 10l4 3"/></>,
  monitoring: <><path d="M3 3v18h18M7 14l4-4 3 3 6-7"/><path d="M16 6h4v4"/></>,
  inbox: <><path d="M4 4h16l2 12H2L4 4Z"/><path d="M2 16h6l2 3h4l2-3h6"/></>,
  campaign: <><path d="m3 11 18-5v12l-18-5v-2Z"/><path d="M6 14l2 7h4l-2-6M5 9 3 7"/></>,
  inventory_2: <><path d="m4 7 8-4 8 4v13H4V7Z"/><path d="m4 7 8 4 8-4M12 11v9M9 14h.01M15 14h.01"/></>,
  account_balance: <><path d="m3 9 9-6 9 6H3ZM5 10v8M9 10v8M15 10v8M19 10v8M3 21h18M2 18h20"/></>,
  task_alt: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  donut_small: <><path d="M11 3a9 9 0 1 0 10 10h-9V3Z"/><path d="M14 3v7h7a9 9 0 0 0-7-7Z"/></>,
  warning: <><path d="M12 3 2.8 19h18.4L12 3Z"/><path d="M12 9v4M12 16h.01"/></>,
  block: <><circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/></>,
  edit: <><path d="m4 16-.8 4.8L8 20l11-11-4-4L4 16Z"/><path d="m13.5 6.5 4 4M4 21h16"/></>,
  delete: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></>,
  event: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01"/></>,
  check: <><path d="m5 12 4 4L19 6"/></>,
  close: <><path d="m6 6 12 12M18 6 6 18"/></>,
  edit_note: <><path d="M12 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h10M8 9h5M8 13h3M14 18l5.5-5.5 2 2L16 20h-2v-2Z"/></>,
}

function Icon({ children }: { children: string }) { return <svg className="symbol" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{iconArt[children] ?? iconArt.task_alt}</svg> }

function Empty({ title = 'Belum ada aktivitas', detail = 'Coba ubah filter atau tambahkan tugas.' }: { title?: string; detail?: string }) {
  return <div className="empty-state"><div><Icon>inbox</Icon><strong>{title}</strong><div style={{ marginTop: 5 }}>{detail}</div></div></div>
}

function MetricCard({ title, value, period, icon }: { title: string; value: string; period: string; icon: string }) {
  return <article className="kpi-card"><span className="kpi-label">{title}<span className="demo-badge">Demo</span></span><div className="kpi-value">{value}</div><div className="kpi-period">{period}</div><div className="kpi-icon"><Icon>{icon}</Icon></div></article>
}

function App() {
  const [initialState] = useState(() => {
    try { return { data: loadData(), error: '' } }
    catch (error) { return { data: createSeedData(), error: error instanceof Error ? error.message : 'Data lokal tidak dapat dibaca.' } }
  })
  const [data, setData] = useState<Data>(initialState.data)
  const [loadError, setLoadError] = useState(initialState.error)
  const [view, setView] = useState<View>('dashboard')
  const [period, setPeriod] = useState<Period>('last_7_days')
  const [division, setDivision] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<FormValue | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const [saveError, setSaveError] = useState('')
  const [metric, setMetric] = useState('omzet')
  const [pointIndex, setPointIndex] = useState<number | null>(null)
  const [dragging, setDragging] = useState('')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [businessOpen, setBusinessOpen] = useState(false)
  const [businessForm, setBusinessForm] = useState<BusinessForm | null>(null)

  const filters = useMemo(() => ({ period, division: division || undefined, assigneeId: assigneeId || undefined, trendMetric: metric as TrendMetric }), [period, division, assigneeId, metric]) as Filters
  const snapshot = useMemo(() => getDashboardSnapshot(data, filters), [data, filters])
  const tasks = useMemo(() => filterTasks(data.tasks, { division: division || undefined, assigneeId: assigneeId || undefined }), [data.tasks, division, assigneeId])
  const divisions = useMemo(() => [...new Set(data.tasks.map((task) => task.division))].sort(), [data.tasks])
  const filteredTasks = useMemo(() => tasks.filter((task) => `${task.title} ${task.description ?? ''} ${task.division}`.toLowerCase().includes(search.toLowerCase())), [tasks, search])
  const people = data.people as Person[]
  const personName = (id: string) => people.find((person) => person.id === id)?.name ?? 'Belum ditentukan'
  const periodLabel = periodOptions.find((option) => option.value === period)?.label ?? 'Periode terpilih'
  const visibleActivities = selectedDate ? snapshot.activities.filter((task) => task.dueDate === selectedDate) : snapshot.activities

  const commit = (next: Data, message: string) => {
    if (loadError) {
      setToast({ text: 'Data lokal gagal dibaca dan tidak ditimpa. Reset data contoh terlebih dahulu jika ingin memulai ulang.', error: true })
      window.setTimeout(() => setToast(null), 3600)
      return
    }
    setData(next)
    try {
      saveData(next)
      setSaveError('')
      setToast({ text: message })
    } catch {
      setSaveError('Perubahan terlihat di sesi ini, tetapi gagal disimpan di browser. Periksa ruang penyimpanan browser.')
      setToast({ text: 'Data belum tersimpan di browser.', error: true })
    }
    window.setTimeout(() => setToast(null), 3200)
  }

  const openNewTask = () => {
    setErrors({})
    setForm({ title: '', description: '', division: divisions[0] ?? '', assigneeId: '', priority: 'Normal', dueDate: '', status: 'Backlog', blocked: false, blockedReason: '' })
  }
  const openEditTask = (task: Task) => {
    setErrors({})
    setForm({ id: task.id, title: task.title, description: task.description ?? '', division: task.division, assigneeId: task.assigneeId, priority: task.priority ?? 'Normal', dueDate: task.dueDate ?? '', status: task.status, blocked: task.blocked, blockedReason: task.blockedReason ?? '' })
  }
  const persistMove = (taskId: string, status: TaskStatus) => {
    if (data.tasks.find((task) => task.id === taskId)?.status === status) return
    commit(moveTask(data, taskId, status), `Tugas dipindah ke ${status}.`)
  }
  const persistBlock = (task: Task) => {
    if (task.blocked) {
      commit(setTaskBlocked(data, task.id, false), 'Penanda terhambat dihapus.')
      return
    }
    const reason = window.prompt('Apa alasan tugas ini terhambat?')?.trim()
    if (reason) commit(setTaskBlocked(data, task.id, true, reason), 'Tugas ditandai terhambat.')
  }
  const submitTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form) return
    const nextErrors: Record<string, string> = {}
    if (!form.title.trim()) nextErrors.title = 'Judul wajib diisi.'
    if (!form.assigneeId) nextErrors.assigneeId = 'Pilih penanggung jawab.'
    if (!form.division) nextErrors.division = 'Pilih divisi.'
    if (form.blocked && !form.blockedReason.trim()) nextErrors.blockedReason = 'Alasan terhambat wajib diisi.'
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return }
    const input: TaskInput = { title: form.title.trim(), description: form.description.trim(), division: form.division as Division, assigneeId: form.assigneeId, priority: form.priority, dueDate: form.dueDate || undefined, status: form.status }
    let next: Data
    if (form.id) {
      next = updateTask(data, form.id, input)
      const changed = next.tasks.find((task) => task.id === form.id)
      if (changed && changed.blocked !== form.blocked) next = setTaskBlocked(next, form.id, form.blocked, form.blocked ? form.blockedReason : undefined)
      else if (form.blocked && changed?.blockedReason !== form.blockedReason) next = setTaskBlocked(next, form.id, true, form.blockedReason)
      setForm(null)
      commit(next, 'Perubahan tugas disimpan.')
    } else {
      next = createTask(data, input)
      const created = next.tasks[next.tasks.length - 1]
      if (created && form.blocked) next = setTaskBlocked(next, created.id, true, form.blockedReason)
      setForm(null)
      commit(next, 'Tugas baru ditambahkan.')
    }
  }
  const removeTask = (task: Task) => {
    if (!window.confirm(`Hapus tugas “${task.title}”?`)) return
    commit(deleteTask(data, task.id), 'Tugas dihapus.')
  }
  const handleReset = () => {
    if (!window.confirm('Reset semua data contoh? Semua perubahan lokal akan diganti dengan data awal.')) return
    try {
      const fresh = resetData()
      setData(fresh)
      setLoadError('')
      setSaveError('')
      setToast({ text: 'Data contoh dikembalikan.' })
    } catch {
      setSaveError('Reset gagal disimpan. Periksa ruang penyimpanan browser.')
      setToast({ text: 'Reset data gagal.', error: true })
    }
    window.setTimeout(() => setToast(null), 3200)
  }
  const editLead = (lead?: Lead) => setBusinessForm(lead ? { kind: 'lead', id: lead.id, name: lead.name, source: lead.source, leadStatus: lead.status, createdAt: localDateTime(new Date(lead.createdAt)) } : { kind: 'lead', name: '', source: 'Referral', leadStatus: 'new', createdAt: localDateTime() })
  const editDeal = (deal?: Deal) => setBusinessForm(deal ? { kind: 'deal', id: deal.id, title: deal.title, customer: deal.customer, amount: deal.amount, dealStatus: deal.status, createdAt: localDateTime(new Date(deal.createdAt)), closedAt: deal.closedAt ? localDateTime(new Date(deal.closedAt)) : '' } : { kind: 'deal', title: '', customer: '', amount: 0, dealStatus: 'open', createdAt: localDateTime() })
  const saveBusiness = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!businessForm) return
    const values = new FormData(event.currentTarget)
    const createdAt = new Date(String(values.get('createdAt'))).toISOString()
    if (businessForm.kind === 'lead') {
      const input = { name: String(values.get('name')).trim(), source: String(values.get('source')).trim(), status: String(values.get('leadStatus')) as 'new' | 'contacted' | 'qualified' | 'converted' | 'lost', createdAt }
      commit(businessForm.id ? updateLead(data, businessForm.id, input) : createLead(data, input), businessForm.id ? 'Lead diperbarui.' : 'Lead baru ditambahkan.')
    } else {
      const closedValue = String(values.get('closedAt') ?? '')
      const input = { title: String(values.get('title')).trim(), customer: String(values.get('customer')).trim(), amount: Number(values.get('amount')), status: String(values.get('dealStatus')) as 'open' | 'won' | 'lost', createdAt, closedAt: closedValue ? new Date(closedValue).toISOString() : undefined }
      commit(businessForm.id ? updateDeal(data, businessForm.id, input) : createDeal(data, input), businessForm.id ? 'Deal diperbarui.' : 'Deal baru ditambahkan.')
    }
    setBusinessForm(null)
  }
  const removeLead = (lead: Lead) => { if (window.confirm(`Hapus lead “${lead.name}”?`)) commit(deleteLead(data, lead.id), 'Lead dihapus.') }
  const removeDeal = (deal: Deal) => { if (window.confirm(`Hapus deal “${deal.title}”?`)) commit(deleteDeal(data, deal.id), 'Deal dihapus.') }

  const metrics = [
    { key: 'omzet', label: 'Omzet', icon: 'payments', value: currency.format(snapshot.kpis.omzet) },
    { key: 'leads', label: 'Leads Baru', icon: 'person_add', value: number.format(snapshot.kpis.leadsBaru) },
    { key: 'deals', label: 'Deal Customer', icon: 'handshake', value: number.format(snapshot.kpis.dealCustomer) },
    { key: 'pipelineValue', label: 'Nilai Pipeline', icon: 'monitoring', value: currency.format(snapshot.kpis.pipelineValue) },
  ]
  const points = snapshot.trend.points
  const visiblePointIndex = pointIndex ?? Math.max(0, points.length - 1)
  const activePoint = points[visiblePointIndex]
  const values = points.map((point) => point.value)
  const maxValue = Math.max(1, ...values)
  const chartCoords = points.map((point, index) => {
    const x = points.length <= 1 ? 40 : 40 + (480 * index) / (points.length - 1)
    return { x, y: 176 - (point.value / maxValue) * 140, value: point.value, date: point.date }
  })
  const path = smoothChartPath(chartCoords)
  const areaPath = chartCoords.length ? `${path} L ${chartCoords[chartCoords.length - 1].x} 190 L ${chartCoords[0].x} 190 Z` : ''
  const axisTicks = chartAxisTicks(maxValue, 36, 176)
  const totalPipeline = snapshot.pipeline.stages.reduce((sum, stage) => sum + stage.count, 0)
  const circumference = 2 * Math.PI * 56
  const colors = ['#ff7629', '#f5b24f', '#58a67a', '#8b83d2', '#70a8c8']
  let dashOffset = 0

  return <div className="app-shell">
    <div className="ambient" aria-hidden="true"><svg viewBox="0 0 1440 240" preserveAspectRatio="none"><defs><linearGradient id="wave" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fbb24c"/><stop offset=".52" stopColor="#ff7629"/><stop offset="1" stopColor="#f2574c"/></linearGradient></defs><path d="M0 165c240-65 425 45 710-10s480-135 730-95v180H0z" fill="url(#wave)"/></svg></div>
    <div className="app">
      <header className="topbar">
        <div className="brand"><div className="brand-mark"><Icon>dashboard</Icon></div><div><h1>SOUVIA</h1><p>Dashboard operasi &amp; bisnis</p></div></div>
        <div className="top-actions">
          <div className="nav-switch" aria-label="Navigasi utama"><button type="button" aria-current={view === 'dashboard' ? 'page' : undefined} onClick={() => setView('dashboard')}>Dashboard</button><button type="button" aria-current={view === 'kanban' ? 'page' : undefined} onClick={() => setView('kanban')}>Kanban</button></div>
          <button type="button" className="icon-button" aria-label="Pengaturan dashboard" title="Reset data contoh" onClick={handleReset}><Icon>tune</Icon></button>
          <button type="button" className="button primary" onClick={openNewTask}><Icon>add</Icon>Tambah Tugas</button>
        </div>
      </header>

      {view === 'dashboard' ? <>
        <section className="kpi-grid" aria-label="Metrik bisnis">
          {metrics.slice(0, 3).map((item) => <MetricCard key={item.key} title={item.label} value={item.value} period={periodLabel} icon={item.icon} />)}
        </section>
        <section className="dashboard-grid" aria-label="Ringkasan SOUVIA">
          <article className="panel activity-panel">
            <div className="panel-title"><div><h2 className="eyebrow">Aktivitas SOUVIA</h2><p className="panel-subtitle">{selectedDate ? `Tugas dengan tenggat ${dateText(selectedDate)}` : 'Pekerjaan terbaru lintas divisi'}</p></div><button className="date-button" type="button" onClick={() => setView('kanban')}><Icon>arrow_forward</Icon>Lihat Kanban</button></div>
            <div className="dashboard-filters">
              <div className="filter-row" role="group" aria-label="Filter dashboard">
                <label className="filter-label"><Icon>calendar_month</Icon><select className="filter-select" aria-label="Periode" value={period} onChange={(event) => setPeriod(event.target.value as Period)}>{periodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                <label className="filter-label"><Icon>domain</Icon><select className="filter-select" aria-label="Divisi" value={division} onChange={(event) => setDivision(event.target.value)}><option value="">Semua divisi</option>{divisions.map((value) => <option key={value}>{value}</option>)}</select></label>
                <label className="filter-label"><Icon>person</Icon><select className="filter-select" aria-label="Penanggung jawab" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}><option value="">Semua penanggung jawab</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
              </div>
              <span className="storage-note"><Icon>schedule</Icon>Data demo · diperbarui {new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date(data.updatedAt))}</span>
            </div>
            <WeekStrip selectedDate={selectedDate} onSelect={(date) => setSelectedDate((current) => current === date ? null : date)} />
              <div className="activity-summary" aria-label="Ringkasan tugas"><span><strong>{snapshot.kpis.activeTasks}</strong> aktif</span><span><strong>{snapshot.kpis.overdueTasks}</strong> terlambat</span><span><strong>{snapshot.kpis.blockedTasks}</strong> terhambat</span><span><strong>{snapshot.kpis.completedThisWeek}</strong> selesai minggu ini</span></div>
            <div className="activity-list">{visibleActivities.slice(0, 5).map((task) => <div className="activity-item" key={task.id} role="button" tabIndex={0} onClick={() => { const fullTask = data.tasks.find((item) => item.id === task.id); if (fullTask) openEditTask(fullTask) }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); const fullTask = data.tasks.find((item) => item.id === task.id); if (fullTask) openEditTask(fullTask) } }}>
              <div className="activity-icon"><Icon>{task.category === 'Marketing' ? 'campaign' : task.category === 'Sales' ? 'handshake' : task.category === 'Produksi' ? 'inventory_2' : task.category === 'Finance' ? 'account_balance' : 'task_alt'}</Icon></div>
              <div className="activity-copy"><strong>{task.title}</strong><p>{task.division} · {task.assignee} · Tenggat {dateText(task.dueDate)}</p></div>
              <div className="activity-meta"><span className="status-pill" data-status={task.status} data-blocked={task.blocked}>{getStatus(task)}</span><span className="chip">{task.category}</span></div>
            </div>)}{!visibleActivities.length && <Empty title={selectedDate ? 'Tidak ada tenggat pada tanggal ini' : 'Belum ada aktivitas'} detail={selectedDate ? 'Pilih tanggal lain atau klik tanggal terpilih untuk menampilkan semua aktivitas.' : 'Coba ubah filter atau tambahkan tugas.'} />}</div>
          </article>
          <div className="right-stack">
            <article className="panel chart-panel">
              <div className="panel-title"><div><h2 className="eyebrow">Tren Bisnis</h2><p className="panel-subtitle">Pergerakan metrik untuk {periodLabel.toLowerCase()}</p></div><label className="sr-only" htmlFor="metric-select">Metrik grafik</label><select id="metric-select" className="chart-select" value={metric} onChange={(event) => { setMetric(event.target.value); setPointIndex(null) }}>{metrics.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></div>
              <div className="chart-wrap"><svg viewBox="0 0 560 210" role="img" aria-label={`Grafik ${metrics.find((item) => item.key === metric)?.label ?? 'bisnis'}`}>
                <defs><linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff7629" stopOpacity=".22"/><stop offset="100%" stopColor="#ff7629" stopOpacity="0"/></linearGradient></defs>
                {axisTicks.map((tick) => <g key={tick.y}><line x1="40" y1={tick.y} x2="520" y2={tick.y} className="chart-gridline"/><text x="34" y={tick.y + 3} textAnchor="end" className="chart-axis-label">{metric === 'omzet' || metric === 'pipelineValue' ? currency.format(tick.value) : number.format(tick.value)}</text></g>)}
                {chartCoords.length > 0 && <><path d={areaPath} className="chart-area"/><path d={path} className="chart-line"/>{chartCoords.map((point, index) => <g key={`${point.date}-${index}`}><circle cx={point.x} cy={point.y} r={index === visiblePointIndex ? 5.5 : 3.5} className="chart-dot"/><circle cx={point.x} cy={point.y} r="16" className="chart-hit" tabIndex={0} role="button" aria-label={`${dateText(point.date)} ${metrics.find((item) => item.key === metric)?.label}: ${currency.format(point.value)}`} onMouseEnter={() => setPointIndex(index)} onFocus={() => setPointIndex(index)} onClick={() => setPointIndex(index)} onKeyDown={(event) => { if (event.key === 'ArrowLeft') setPointIndex(Math.max(0, index - 1)); if (event.key === 'ArrowRight') setPointIndex(Math.min(chartCoords.length - 1, index + 1)) }} /></g>)}</>}
              </svg>{activePoint && <div className="chart-tooltip" aria-live="polite">{dateText(activePoint.date)}<strong>{metrics.find((item) => item.key === metric)?.key === 'omzet' || metrics.find((item) => item.key === metric)?.key === 'pipelineValue' ? currency.format(activePoint.value) : number.format(activePoint.value)}</strong></div>}</div>
              <div className="chart-x-labels">{chartCoords.length ? <><span>{dateText(chartCoords[0].date)}</span><span>{dateText(chartCoords[Math.floor(chartCoords.length / 2)].date)}</span><span>{dateText(chartCoords[chartCoords.length - 1].date)}</span></> : <span>Belum ada data pada periode ini</span>}</div>
            </article>
            <article className="panel pipeline-panel">
              <div className="panel-title"><div><h2 className="eyebrow">Komposisi Pipeline</h2><p className="panel-subtitle">Tahapan deal demo</p></div><button className="date-button" type="button" onClick={() => setBusinessOpen(true)}><Icon>edit_note</Icon>Kelola data demo</button></div>
              <div className="pipeline-content"><div className="donut-center"><svg className="donut" viewBox="0 0 140 140" role="img" aria-label={`Komposisi pipeline, ${totalPipeline} data`}><circle className="donut-track" cx="70" cy="70" r="56"/>{snapshot.pipeline.stages.map((stage, index) => { const length = (stage.count / (totalPipeline || 1)) * circumference; const offset = dashOffset; dashOffset += length; return <circle key={stage.key} className="donut-segment" cx="70" cy="70" r="56" stroke={colors[index % colors.length]} strokeDasharray={`${Math.max(0, length - 2)} ${circumference - length + 2}`} strokeDashoffset={-offset}/> })}</svg><div className="donut-number"><strong>{number.format(totalPipeline)}</strong><span>data pipeline</span></div></div>
                <div className="legend">{snapshot.pipeline.stages.map((stage, index) => <div className="legend-row" key={stage.key}><span className="legend-dot" style={{ background: colors[index % colors.length] }}/><span className="legend-label">{stage.label}</span><span className="legend-value">{number.format(stage.count)} · {Math.round(stage.percentage)}%</span></div>)}{!snapshot.pipeline.stages.length && <Empty title="Belum ada pipeline" />}</div></div>
            </article>
          </div>
        </section>
      </> : <>
        <div className="section-toolbar"><div><h2 className="eyebrow">Kanban Tugas</h2><p className="panel-subtitle">{filteredTasks.length} tugas · ubah status lewat menu atau seret kartu</p></div><div className="filter-row"><input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari tugas…" aria-label="Cari tugas"/><select className="filter-select" aria-label="Filter divisi" value={division} onChange={(event) => setDivision(event.target.value)}><option value="">Semua divisi</option>{divisions.map((value) => <option key={value}>{value}</option>)}</select><select className="filter-select" aria-label="Filter penanggung jawab" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}><option value="">Semua orang</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></div></div>
        <section className="board" aria-label="Papan kanban">{statuses.map((status) => { const columnTasks = filteredTasks.filter((task) => task.status === status); return <section className="board-column" key={status} aria-label={`${status}, ${columnTasks.length} tugas`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData('text/plain'); if (id) persistMove(id, status); setDragging('') }}><div className="column-head"><h2>{status}</h2><span className="count-badge">{columnTasks.length}</span></div><div className="column-list">{columnTasks.map((task) => <article className={`task-card${dragging === task.id ? ' dragging' : ''}`} key={task.id} draggable onDragStart={(event) => { setDragging(task.id); event.dataTransfer.setData('text/plain', task.id); event.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setDragging('')}>
          <div className="task-top"><span className="chip">{task.division}</span><div className="card-actions"><button className="mini-action" type="button" aria-label={`Tandai ${task.title} ${task.blocked ? 'tidak terhambat' : 'terhambat'}`} title={task.blocked ? 'Hapus tanda terhambat' : 'Tandai terhambat'} onClick={() => persistBlock(task)}><Icon>{task.blocked ? 'warning' : 'block'}</Icon></button><button className="mini-action" type="button" aria-label={`Edit ${task.title}`} onClick={() => openEditTask(task)}><Icon>edit</Icon></button><button className="mini-action" type="button" aria-label={`Hapus ${task.title}`} onClick={() => removeTask(task)}><Icon>delete</Icon></button></div></div>
          <h3>{task.title}</h3>{task.description && <p>{task.description}</p>}{task.blocked && <p className="blocked-reason">Terhambat: {task.blockedReason}</p>}
          <div className="task-bottom"><span className="assignee-chip"><span className="avatar" aria-hidden="true">{initials(personName(task.assigneeId))}</span>{personName(task.assigneeId)}</span><span className={`priority${task.priority === 'Tinggi' ? ' overdue' : ''}`} data-priority={task.priority}>{task.priority ?? 'Normal'}</span></div>
          <div className="card-footer"><span className="storage-note"><Icon>event</Icon>{dateText(task.dueDate)}</span><label className="sr-only" htmlFor={`move-${task.id}`}>Pindahkan status tugas {task.title}</label><select id={`move-${task.id}`} className="move-select" value={task.status} onChange={(event) => persistMove(task.id, event.target.value as TaskStatus)}>{statuses.map((option) => <option key={option}>{option}</option>)}</select></div>
        </article>)}{!columnTasks.length && <Empty title="Kolom kosong" detail="Seret kartu ke sini atau gunakan menu status."/>}</div></section> })}</section>
      </>}

      {loadError && <div className="toast error" role="alert">{loadError} Data lama tidak ditimpa. Reset data contoh untuk memulai ulang.</div>}
      {saveError && <div className="toast error" role="alert">{saveError}</div>}
      {!saveError && toast && <div className={`toast${toast.error ? ' error' : ''}`} role="status">{toast.text}</div>}
      {businessOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBusinessOpen(false) }}><section className="modal business-modal" role="dialog" aria-modal="true" aria-labelledby="business-modal-title"><div className="modal-head"><div><h2 id="business-modal-title">Data bisnis demo</h2><p>Perubahan langsung memperbarui KPI, grafik, dan pipeline. Data tersimpan lokal.</p></div><button className="icon-button" type="button" aria-label="Tutup" onClick={() => setBusinessOpen(false)}><Icon>close</Icon></button></div>
        <div className="business-actions"><button className="button small" type="button" onClick={() => editLead()}><Icon>person_add</Icon>Tambah Lead</button><button className="button small" type="button" onClick={() => editDeal()}><Icon>handshake</Icon>Tambah Deal</button></div>
        <div className="business-list"><h3>Leads ({data.leads.length})</h3>{data.leads.length ? data.leads.map((lead) => <div className="business-row" key={lead.id}><div><strong>{lead.name}</strong><span>{lead.source} · {dateText(lead.createdAt)} · {({ new: 'Baru', contacted: 'Dihubungi', qualified: 'Qualified', converted: 'Menjadi deal', lost: 'Tidak lanjut' } as Record<string, string>)[lead.status]}</span></div><div className="card-actions"><button className="mini-action" type="button" aria-label={`Edit lead ${lead.name}`} onClick={() => editLead(lead)}><Icon>edit</Icon></button><button className="mini-action" type="button" aria-label={`Hapus lead ${lead.name}`} onClick={() => removeLead(lead)}><Icon>delete</Icon></button></div></div>) : <p className="panel-subtitle">Belum ada lead.</p>}</div>
        <div className="business-list"><h3>Deal ({data.deals.length})</h3>{data.deals.length ? data.deals.map((deal) => <div className="business-row" key={deal.id}><div><strong>{deal.title} · {deal.customer}</strong><span>{currency.format(deal.amount)} · {dateText(deal.createdAt)} · {({ open: 'Dalam proses', won: 'Menang', lost: 'Tidak menang' } as Record<string, string>)[deal.status]}</span></div><div className="card-actions"><button className="mini-action" type="button" aria-label={`Edit deal ${deal.title}`} onClick={() => editDeal(deal)}><Icon>edit</Icon></button><button className="mini-action" type="button" aria-label={`Hapus deal ${deal.title}`} onClick={() => removeDeal(deal)}><Icon>delete</Icon></button></div></div>) : <p className="panel-subtitle">Belum ada deal.</p>}</div>
      </section></div>}
      {businessForm && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBusinessForm(null) }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="business-form-title"><div className="modal-head"><div><h2 id="business-form-title">{businessForm.id ? 'Edit' : 'Tambah'} {businessForm.kind === 'lead' ? 'lead' : 'deal'}</h2><p>Angka demo diperbarui langsung setelah disimpan.</p></div><button className="icon-button" type="button" aria-label="Tutup" onClick={() => setBusinessForm(null)}><Icon>close</Icon></button></div>
        <form onSubmit={saveBusiness}><div className="form-grid">{businessForm.kind === 'lead' ? <>
          <div className="field full"><label htmlFor="biz-name">Nama lead</label><input id="biz-name" name="name" required maxLength={100} defaultValue={businessForm.name}/></div><div className="field"><label htmlFor="biz-source">Sumber</label><input id="biz-source" name="source" required maxLength={80} defaultValue={businessForm.source}/></div><div className="field"><label htmlFor="biz-lead-status">Status</label><select id="biz-lead-status" name="leadStatus" defaultValue={businessForm.leadStatus}>{[['new','Baru'],['contacted','Dihubungi'],['qualified','Qualified'],['converted','Menjadi deal'],['lost','Tidak lanjut']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        </> : <>
          <div className="field"><label htmlFor="biz-title">Nama deal</label><input id="biz-title" name="title" required maxLength={100} defaultValue={businessForm.title}/></div><div className="field"><label htmlFor="biz-customer">Customer</label><input id="biz-customer" name="customer" required maxLength={100} defaultValue={businessForm.customer}/></div><div className="field"><label htmlFor="biz-amount">Nilai (Rp)</label><input id="biz-amount" name="amount" type="number" min="0" step="1000" required defaultValue={businessForm.amount}/></div><div className="field"><label htmlFor="biz-deal-status">Status</label><select id="biz-deal-status" name="dealStatus" defaultValue={businessForm.dealStatus}>{[['open','Dalam proses'],['won','Menang'],['lost','Tidak menang']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="field"><label htmlFor="biz-closed-at">Tanggal deal (opsional)</label><input id="biz-closed-at" type="datetime-local" name="closedAt" defaultValue={businessForm.closedAt}/></div>
        </>}
          <div className="field"><label htmlFor="biz-created-at">Tanggal masuk</label><input id="biz-created-at" type="datetime-local" name="createdAt" required defaultValue={businessForm.createdAt}/></div>
        </div><div className="modal-actions"><button className="button" type="button" onClick={() => setBusinessForm(null)}>Batal</button><button className="button primary" type="submit"><Icon>check</Icon>Simpan</button></div></form>
      </section></div>}
      {form && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setForm(null) }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title"><div className="modal-head"><div><h2 id="task-modal-title">{form.id ? 'Edit tugas' : 'Tugas baru'}</h2><p>Data tersimpan lokal pada browser ini.</p></div><button className="icon-button" type="button" aria-label="Tutup" onClick={() => setForm(null)}><Icon>close</Icon></button></div>
        <form onSubmit={submitTask} noValidate><div className="form-grid">
          <div className="field full"><label htmlFor="task-title">Judul <span aria-hidden="true">*</span></label><input id="task-title" autoFocus value={form.title} aria-invalid={!!errors.title} aria-describedby={errors.title ? 'task-title-error' : undefined} onChange={(event) => setForm({ ...form, title: event.target.value })}/>{errors.title && <span className="field-error" id="task-title-error">{errors.title}</span>}</div>
          <div className="field full"><label htmlFor="task-description">Deskripsi</label><textarea id="task-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></div>
          <div className="field"><label htmlFor="task-division">Divisi <span aria-hidden="true">*</span></label><select id="task-division" value={form.division} aria-invalid={!!errors.division} onChange={(event) => setForm({ ...form, division: event.target.value as Division })}><option value="">Pilih divisi</option>{divisions.map((value) => <option key={value}>{value}</option>)}</select>{errors.division && <span className="field-error">{errors.division}</span>}</div>
          <div className="field"><label htmlFor="task-assignee">Penanggung jawab <span aria-hidden="true">*</span></label><select id="task-assignee" value={form.assigneeId} aria-invalid={!!errors.assigneeId} onChange={(event) => setForm({ ...form, assigneeId: event.target.value })}><option value="">Pilih orang</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>{errors.assigneeId && <span className="field-error">{errors.assigneeId}</span>}</div>
          <div className="field"><label htmlFor="task-priority">Prioritas</label><select id="task-priority" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}>{['Rendah', 'Normal', 'Tinggi', 'Mendesak'].map((item) => <option key={item}>{item}</option>)}</select></div>
          <div className="field"><label htmlFor="task-status">Status</label><select id="task-status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as TaskStatus })}>{statuses.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div className="field"><label htmlFor="task-due">Tenggat</label><input id="task-due" type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })}/></div>
          <div className="field"><label className="checkbox-row"><input type="checkbox" checked={form.blocked} onChange={(event) => setForm({ ...form, blocked: event.target.checked })}/>Tandai terhambat</label></div>
          {form.blocked && <div className="field full"><label htmlFor="task-blocked-reason">Alasan terhambat <span aria-hidden="true">*</span></label><input id="task-blocked-reason" value={form.blockedReason} aria-invalid={!!errors.blockedReason} onChange={(event) => setForm({ ...form, blockedReason: event.target.value })}/>{errors.blockedReason && <span className="field-error">{errors.blockedReason}</span>}</div>}
        </div><div className="modal-actions"><button className="button" type="button" onClick={() => setForm(null)}>Batal</button><button className="button primary" type="submit"><Icon>check</Icon>Simpan tugas</button></div></form>
      </section></div>}
    </div>
  </div>
}

function WeekStrip({ selectedDate, onSelect }: { selectedDate: string | null; onSelect: (date: string) => void }) {
  const today = new Date()
  const day = today.getDay()
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((day + 6) % 7))
  const days = Array.from({ length: 7 }, (_, index) => { const date = new Date(monday); date.setDate(monday.getDate() + index); return date })
  const weekday = new Intl.DateTimeFormat('id-ID', { weekday: 'short' })
  return <div className="week-strip" role="group" aria-label="Pilih tanggal tenggat minggu ini">{days.map((date) => { const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; const selected = selectedDate ? selectedDate === key : date.toDateString() === today.toDateString(); return <button type="button" className="day-button" key={date.toISOString()} aria-pressed={selected} aria-label={`${new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(date)}; tampilkan tenggat`} onClick={() => onSelect(key)}><span>{weekday.format(date).replace('.', '')}</span><span>{date.getDate()}</span></button> })}</div>
}

export default App
