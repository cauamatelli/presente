import { useCallback, useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { Row } from '../lib/api'
import { addDays, dayStart, fmtShort, fmtTime, todayKey } from '../lib/datetime'
import { STATUS, brFone, brl, duration, waLink } from '../lib/format'
import { btnLine, db, inp, useRealtime } from './ui'
import { ManualBooking, Reschedule } from './ManualBooking'

const NEXT: Record<string, { to: string; label: string }[]> = {
  pendente: [{ to: 'confirmado', label: 'Confirmar' }],
  confirmado: [{ to: 'em_atendimento', label: 'Iniciar atendimento' }],
  em_atendimento: [{ to: 'concluido', label: 'Concluir' }],
}
const COLORS: Record<string, string> = { pendente: 'bg-amber-100', confirmado: 'bg-sky-100', em_atendimento: 'bg-violet-100', concluido: 'bg-emerald-100', cancelado: 'bg-neutral-200', nao_compareceu: 'bg-red-100' }

export default function Agenda({ est }: { est: Row }) {
  const [mode, setMode] = useState<'dia' | 'semana' | 'mes'>('dia')
  const [day, setDay] = useState(todayKey())
  const [rows, setRows] = useState<Row[]>([])
  const [editing, setEditing] = useState<string | null>(null); const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState('')
  const [resched, setResched] = useState<string | null>(null); const [manual, setManual] = useState(false)

  const load = useCallback(async () => {
    const len = mode === 'dia' ? 1 : mode === 'semana' ? 7 : 31
    const start = mode === 'mes' ? day.slice(0, 7) + '-01' : day
    const { data } = await db.from('bookings')
      .select('*, customer:customers(full_name,phone), professional:professionals(name), items:booking_items(service_name,service_id), payments(id,status,amount_cents)')
      .eq('establishment_id', est.id).gte('starts_at', dayStart(start).toISOString()).lt('starts_at', dayStart(addDays(start, len)).toISOString()).order('starts_at')
    setRows(data ?? [])
  }, [est.id, mode, day])
  useEffect(() => { load() }, [load]); useRealtime(est.id, load)

  const setStatus = async (r: Row, to: string) => {
    if (to === 'cancelado' && !confirm(`Cancelar o agendamento de ${r.customer?.full_name}? O horário será liberado.`)) return
    const { error } = await db.from('bookings').update({ status: to }).eq('id', r.id)
    setMsg(error ? 'Não foi possível atualizar: ' + error.message : ''); load()
  }
  const confirmPay = async (p: Row) => { await db.from('payments').update({ status: 'confirmado', confirmed_at: new Date().toISOString(), confirmed_by: (await db.auth.getUser()).data.user?.id }).eq('id', p.id); load() }
  const saveNotes = async (r: Row) => { await db.from('bookings').update({ notes }).eq('id', r.id); setEditing(null); load() }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['dia', 'semana', 'mes'] as const).map(m => <button key={m} onClick={() => setMode(m)} className={`rounded-full border px-3 py-1.5 text-sm ${mode === m ? 'bg-neutral-900 text-white' : 'bg-white'}`}>{m === 'mes' ? 'Mês' : m[0].toUpperCase() + m.slice(1)}</button>)}
        <input type="date" value={day} onChange={e => e.target.value && setDay(e.target.value)} className={inp} aria-label="Data" />
        <button className={btnLine} onClick={() => setDay(todayKey())}>Hoje</button>
        <button className={btnLine + ' ml-auto bg-neutral-900 text-white'} onClick={() => setManual(true)}>+ Novo agendamento</button>
      </div>
      {manual && <div className="mb-4"><ManualBooking est={est} onDone={() => { setManual(false); load() }} /></div>}
      {msg && <p role="alert" className="mb-3 text-sm text-red-600">{msg}</p>}
      {rows.length === 0 && <p className="text-sm text-neutral-500">Nenhum agendamento neste período.</p>}
      <ul className="space-y-3">{rows.map(r => {
        const dep = r.payments?.[0]
        return (
        <li key={r.id} className="rounded-2xl border bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><b>{fmtShort(r.starts_at)} · {fmtTime(r.starts_at)}–{fmtTime(r.ends_at)}</b> <span className="text-sm text-neutral-500">({duration(r.total_duration_minutes)})</span>
              <div className="text-sm">{r.customer?.full_name} · {r.customer?.phone}</div>
              <div className="text-sm text-neutral-500">{r.items.map((i: Row) => i.service_name).join(' + ')} · {r.professional?.name} · {brl(r.total_cents / 100)}</div></div>
            <span className={`rounded-full px-3 py-1 text-xs ${COLORS[r.status]}`}>{STATUS[r.status]}</span>
          </div>
          {dep && <p className="mt-2 text-sm">Sinal {brl(dep.amount_cents / 100)}: <b>{dep.status}</b> {dep.status === 'aguardando' && <button className={btnLine + ' ml-2'} onClick={() => confirm('Confirmar que o Pix foi recebido na conta?') && confirmPay(dep)}>Confirmar pagamento recebido</button>}</p>}
          {editing === r.id
            ? <div className="mt-2 flex gap-2"><input className={inp + ' flex-1'} value={notes} onChange={e => setNotes(e.target.value)} aria-label="Observações" /><button className={btnLine} onClick={() => saveNotes(r)}>Salvar</button></div>
            : r.notes && <p className="mt-2 text-sm text-neutral-600">Obs.: {r.notes}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {(NEXT[r.status] ?? []).map(n => <button key={n.to} className={btnLine + ' bg-neutral-900 text-white'} onClick={() => setStatus(r, n.to)}>{n.label}</button>)}
            {['pendente', 'confirmado'].includes(r.status) && <button className={btnLine} onClick={() => setStatus(r, 'nao_compareceu')}>Não compareceu</button>}
            {!['cancelado', 'concluido', 'nao_compareceu'].includes(r.status) && <button className={btnLine + ' text-red-600'} onClick={() => setStatus(r, 'cancelado')}>Cancelar</button>}
            {!['cancelado', 'concluido', 'nao_compareceu'].includes(r.status) && <button className={btnLine} onClick={() => setResched(resched === r.id ? null : r.id)}>Reagendar</button>}
            <button className={btnLine} onClick={() => { setEditing(r.id); setNotes(r.notes ?? '') }}>Editar observações</button>
            <a className={btnLine + ' inline-flex items-center gap-1'} target="_blank" rel="noreferrer" href={waLink(brFone(r.customer?.phone ?? ''), `Olá, ${r.customer?.full_name}! Sobre seu agendamento na ${est.name} em ${fmtShort(r.starts_at)} às ${fmtTime(r.starts_at)}.`)}><MessageCircle className="h-3.5 w-3.5" />Contatar cliente</a>
          </div>
          {resched === r.id && <Reschedule est={est} b={r} onDone={() => { setResched(null); load() }} />}
        </li>) })}</ul>
    </div>)
}
