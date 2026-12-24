import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { BarChart3, CalendarDays, Clock, Gift, LogOut, Settings, Scissors, Users, UserCog } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { Row } from '../lib/api'
import { Establishment, getEstablishment } from '../config/establishments'
import Dashboard from './Dashboard'
import Agenda from './Agenda'
import ServicesAdmin from './ServicesAdmin'
import ProfessionalsAdmin from './ProfessionalsAdmin'
import ScheduleAdmin from './ScheduleAdmin'
import Customers from './Customers'
import SettingsAdmin from './SettingsAdmin'
import ExtrasAdmin from './ExtrasAdmin'

const TABS = [
  { id: 'dash', label: 'Painel', icon: BarChart3 }, { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'services', label: 'Serviços', icon: Scissors }, { id: 'pros', label: 'Profissionais', icon: UserCog },
  { id: 'schedule', label: 'Horários', icon: Clock }, { id: 'customers', label: 'Clientes', icon: Users },
  { id: 'extras', label: 'Extras', icon: Gift },
  { id: 'settings', label: 'Ajustes', icon: Settings },
] as const

export default function AdminRoutes() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [mems, setMems] = useState<Row[] | null>(null)
  const [estId, setEstId] = useState<string | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('dash')
  const [params] = useSearchParams()
  const slug = params.get('est') ?? undefined
  const cfg = getEstablishment(slug)

  useEffect(() => {
    if (!supabase) { setSession(null); return }
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!supabase || !session) { setMems(null); return }
    // O RLS já limita o resultado aos estabelecimentos deste usuário
    supabase.from('admin_members').select('establishment:establishments(*)').eq('user_id', session.user.id)
      .then(({ data }) => { const l = (data ?? []).map((r: Row) => r.establishment).filter(Boolean); setMems(l); setEstId(l.find((x: Row) => x.slug === slug)?.id ?? null) })
  }, [session?.user.id, slug])

  if (!supabase) return <Msg>Supabase não configurado (veja o README).</Msg>
  if (!cfg) return <Navigate to="/funcionarios" replace />
  if (session === undefined) return <Msg>Carregando…</Msg>
  if (!session) return <Login cfg={cfg} />
  if (mems === null) return <Msg>Carregando…</Msg>
  const est = mems.find(m => m.id === estId)
  if (!est) return (
    <Msg><div className="max-w-sm">
      <h1 className="font-display text-3xl font-semibold">Sem acesso a esta área</h1>
      <p className="mt-3 text-neutral-600">{mems.length === 0 ? 'Seu usuário ainda não está vinculado a nenhum estabelecimento. Peça ao responsável para liberar o seu acesso.' : `Seu usuário não tem acesso à área de ${cfg.name}.`}</p>
      <div className="mt-6 flex justify-center gap-3"><Link to="/funcionarios" className="rounded-full border px-5 py-2 text-sm">Escolher outra área</Link><button className="rounded-full bg-neutral-900 px-5 py-2 text-sm text-white" onClick={() => supabase!.auth.signOut()}>Sair</button></div>
    </div></Msg>)

  const View = { dash: Dashboard, agenda: Agenda, services: ServicesAdmin, pros: ProfessionalsAdmin, schedule: ScheduleAdmin, customers: Customers, extras: ExtrasAdmin, settings: SettingsAdmin }[tab]
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3"><Link to="/" className="font-display text-xl font-semibold">Admin</Link><span className="text-sm text-neutral-500">{est.name}</span></div>
          <div className="flex items-center gap-4 text-sm text-neutral-500"><Link to="/funcionarios" className="underline">Trocar de área</Link>
            <button onClick={() => supabase!.auth.signOut()} className="flex items-center gap-1"><LogOut className="h-4 w-4" /> Sair</button></div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4" aria-label="Seções">{TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id} className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${tab === t.id ? 'border-[#B8963E] font-medium' : 'border-transparent text-neutral-500'}`}><t.icon className="h-4 w-4" />{t.label}</button>))}</nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6"><View key={est.id + tab} est={est} /></main>
    </div>)
}

const Msg = ({ children }: { children: React.ReactNode }) => <main className="grid min-h-screen place-items-center p-6 text-center">{children}</main>

function Login({ cfg }: { cfg: Establishment }) {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase!.auth.signInWithPassword({ email, password: pw })
    if (error) setErr('E-mail ou senha incorretos.'); setBusy(false)
  }
  return (
    <main className="grid min-h-screen place-items-center p-6" style={{ background: cfg.theme.bg }}>
      <form onSubmit={go} className="w-full max-w-sm rounded-3xl border p-8" style={{ background: cfg.theme.surface, borderColor: cfg.theme.line, color: cfg.theme.ink }}>
        <Link to="/funcionarios" className="text-sm underline" style={{ color: cfg.theme.muted }}>← Trocar de estabelecimento</Link>
        <p className="mt-5 text-xs uppercase tracking-widest" style={{ color: cfg.theme.muted }}>Área de funcionários</p>
        <h1 className="mt-1 font-display text-3xl font-semibold leading-tight">{cfg.name}</h1>
        <label className="mt-6 block text-sm">E-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" className="mt-1 w-full rounded-xl border px-4 py-2.5" /></label>
        <label className="mt-4 block text-sm">Senha<input type="password" required value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" className="mt-1 w-full rounded-xl border px-4 py-2.5" /></label>
        {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="mt-6 w-full rounded-full py-2.5 text-sm font-medium disabled:opacity-60" style={{ background: cfg.theme.accent, color: cfg.theme.accentInk }}>Entrar</button>
      </form>
    </main>)
}
