import { useCallback, useEffect, useState } from 'react'
import { Row } from '../lib/api'
import { addDays, dateKey, dayStart, fmtShort, fmtTime, todayKey } from '../lib/datetime'
import { STATUS, brl } from '../lib/format'
import { Card, db, useRealtime } from './ui'

export default function Dashboard({ est }: { est: Row }) {
  const [rows, setRows] = useState<Row[]>([])
  const load = useCallback(async () => {
    const from = dayStart(addDays(todayKey(), -6)).toISOString()
    const { data } = await db.from('bookings').select('*, customer:customers(full_name), professional:professionals(name)').eq('establishment_id', est.id).gte('starts_at', from).order('starts_at')
    setRows(data ?? [])
  }, [est.id])
  useEffect(() => { load() }, [load]); useRealtime(est.id, load)

  const today = todayKey(); const now = Date.now()
  const isToday = (r: Row) => dateKey(r.starts_at) === today
  const td = rows.filter(isToday)
  const revenue = td.filter(r => ['pendente', 'confirmado', 'em_atendimento', 'concluido'].includes(r.status)).reduce((a, r) => a + r.total_cents, 0)
  const upcoming = rows.filter(r => new Date(r.ends_at).getTime() > now && ['pendente', 'confirmado', 'em_atendimento'].includes(r.status)).slice(0, 6)
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const counts = days.map(d => rows.filter(r => dateKey(r.starts_at) === d && r.status !== 'cancelado').length)
  const max = Math.max(1, ...counts)
  const stat = (l: string, v: string | number) => <div className="rounded-2xl border bg-white p-4"><div className="text-2xl font-semibold">{v}</div><div className="text-xs text-neutral-500">{l}</div></div>
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {stat('Agendamentos hoje', td.filter(r => r.status !== 'cancelado').length)}
        {stat('Pendentes (hoje em diante)', rows.filter(r => r.status === 'pendente' && new Date(r.ends_at).getTime() > now).length)}
        {stat('Concluídos hoje', td.filter(r => r.status === 'concluido').length)}
        {stat('Cancelamentos hoje', td.filter(r => r.status === 'cancelado').length)}
        {stat('Não compareceram hoje', td.filter(r => r.status === 'nao_compareceu').length)}
        {stat('Faturamento estimado hoje', brl(revenue / 100))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Próximos atendimentos">
          {upcoming.length === 0 ? <p className="text-sm text-neutral-500">Nenhum atendimento futuro.</p> :
            <ul className="divide-y text-sm">{upcoming.map(r => <li key={r.id} className="flex justify-between gap-3 py-2"><span><b>{fmtShort(r.starts_at)} {fmtTime(r.starts_at)}</b> · {r.customer?.full_name}<br /><span className="text-neutral-500">{r.professional?.name}</span></span><span className="text-xs text-neutral-500">{STATUS[r.status]}</span></li>)}</ul>}
        </Card>
        <Card title="Agendamentos nos últimos 7 dias">
          <svg viewBox="0 0 280 120" className="w-full" role="img" aria-label="Gráfico de agendamentos por dia">
            {counts.map((c, i) => <g key={i}><rect x={i * 40 + 8} y={96 - (c / max) * 84} width="24" height={(c / max) * 84} rx="4" fill="#B8963E" /><text x={i * 40 + 20} y={92 - (c / max) * 84} textAnchor="middle" fontSize="10">{c}</text><text x={i * 40 + 20} y="112" textAnchor="middle" fontSize="9" fill="#888">{days[i].slice(8)}/{days[i].slice(5, 7)}</text></g>)}
          </svg>
        </Card>
      </div>
      <Reports est={est} />
    </div>)
}

function Reports({ est }: { est: Row }) {
  const [top, setTop] = useState<{ name: string; n: number; cents: number }[]>([])
  useEffect(() => { (async () => {
    const from = dayStart(addDays(todayKey(), -29)).toISOString()
    const { data } = await db.from('booking_items').select('service_name, price_cents, booking:bookings!inner(status, starts_at, establishment_id)').eq('booking.establishment_id', est.id).gte('booking.starts_at', from).in('booking.status', ['confirmado', 'em_atendimento', 'concluido'])
    const m = new Map<string, { name: string; n: number; cents: number }>()
    ;(data ?? []).forEach((i: Row) => { const x = m.get(i.service_name) ?? { name: i.service_name, n: 0, cents: 0 }; x.n++; x.cents += i.price_cents; m.set(i.service_name, x) })
    setTop([...m.values()].sort((a, b) => b.n - a.n).slice(0, 8))
  })() }, [est.id])
  return <Card title="Serviços mais procurados (30 dias, confirmados ou concluídos)">
    {top.length === 0 ? <p className="text-sm text-neutral-500">Sem dados ainda.</p> :
      <table className="w-full text-sm"><tbody>{top.map(r => <tr key={r.name} className="border-t"><td className="py-1.5">{r.name}</td><td className="text-right">{r.n}×</td><td className="text-right">{brl(r.cents / 100)}</td></tr>)}</tbody></table>}</Card>
}
