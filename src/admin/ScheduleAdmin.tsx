import { useCallback, useEffect, useState } from 'react'
import { Row } from '../lib/api'
import { fmtShort, fmtTime, inputToIso } from '../lib/datetime'
import { btnDark, btnLine, Card, db, inp } from './ui'
import WeekEditor from './WeekEditor'

export default function ScheduleAdmin({ est }: { est: Row }) {
  const [hours, setHours] = useState<Row[] | null>(null); const [blocks, setBlocks] = useState<Row[]>([]); const [pros, setPros] = useState<Row[]>([])
  const [b, setB] = useState({ pro: '', from: '', to: '', reason: '' }); const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    const [h, bl, p] = await Promise.all([db.from('business_hours').select('*').eq('establishment_id', est.id), db.from('time_blocks').select('*, professional:professionals(name)').eq('establishment_id', est.id).gte('ends_at', new Date().toISOString()).order('starts_at'), db.from('professionals').select('id,name').eq('establishment_id', est.id)])
    setHours(h.data ?? []); setBlocks(bl.data ?? []); setPros(p.data ?? [])
  }, [est.id])
  useEffect(() => { load() }, [load])
  const add = async () => {
    if (!b.from || !b.to || b.to <= b.from) return setMsg('Informe início e fim válidos.')
    const { error } = await db.from('time_blocks').insert({ establishment_id: est.id, professional_id: b.pro || null, starts_at: inputToIso(b.from), ends_at: inputToIso(b.to), reason: b.reason || null })
    setMsg(error ? error.message : ''); if (!error) { setB({ pro: '', from: '', to: '', reason: '' }); load() }
  }
  return <div className="grid gap-5 lg:grid-cols-2">
    <Card title="Horário de funcionamento">{hours && <WeekEditor table="business_hours" keyCol="establishment_id" keyVal={est.id} rows={hours} withBreak onSaved={load} />}</Card>
    <Card title="Folgas e bloqueios">
      <div className="space-y-2 text-sm">
        <select className={inp + ' w-full'} value={b.pro} onChange={e => setB({ ...b, pro: e.target.value })}><option value="">Todos os profissionais</option>{pros.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <div className="flex gap-2"><label className="flex-1">Início<input type="datetime-local" className={inp + ' w-full'} value={b.from} onChange={e => setB({ ...b, from: e.target.value })} /></label><label className="flex-1">Fim<input type="datetime-local" className={inp + ' w-full'} value={b.to} onChange={e => setB({ ...b, to: e.target.value })} /></label></div>
        <input className={inp + ' w-full'} placeholder="Motivo (opcional)" value={b.reason} onChange={e => setB({ ...b, reason: e.target.value })} />
        {msg && <p role="alert" className="text-red-600">{msg}</p>}<button className={btnDark} onClick={add}>Bloquear horário</button>
      </div>
      <ul className="mt-4 divide-y text-sm">{blocks.map(x => <li key={x.id} className="flex items-center justify-between gap-2 py-2"><span>{fmtShort(x.starts_at)} {fmtTime(x.starts_at)} → {fmtShort(x.ends_at)} {fmtTime(x.ends_at)}<br /><span className="text-neutral-500">{x.professional?.name ?? 'Todos'}{x.reason && ` · ${x.reason}`}</span></span><button className={btnLine} onClick={async () => { await db.from('time_blocks').delete().eq('id', x.id); load() }}>Remover</button></li>)}
        {blocks.length === 0 && <li className="py-2 text-neutral-500">Nenhum bloqueio futuro.</li>}</ul>
    </Card></div>
}
