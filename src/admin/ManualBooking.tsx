import { useEffect, useState } from 'react'
import { Row, errMsg, fetchSlots } from '../lib/api'
import { fmtTime, todayKey } from '../lib/datetime'
import { brl } from '../lib/format'
import { btnDark, btnLine, Card, db, inp } from './ui'

/** Reserva feita pelo próprio admin (balcão/telefone). Usa as mesmas regras do servidor; nasce "confirmado". */
export function ManualBooking({ est, onDone }: { est: Row; onDone: () => void }) {
  const [services, setServices] = useState<Row[]>([]); const [pros, setPros] = useState<Row[]>([])
  const [sel, setSel] = useState<string[]>([]); const [pro, setPro] = useState(''); const [day, setDay] = useState(todayKey())
  const [slots, setSlots] = useState<string[]>([]); const [slot, setSlot] = useState(''); const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [err, setErr] = useState('')
  useEffect(() => { Promise.all([db.from('services').select('*').eq('establishment_id', est.id).eq('is_active', true).order('name'), db.from('professionals').select('id,name').eq('establishment_id', est.id).eq('is_active', true)]).then(([s, p]) => { setServices(s.data ?? []); setPros(p.data ?? []) }) }, [est.id])
  useEffect(() => { setSlot(''); if (!sel.length) return setSlots([]); fetchSlots(est.id, sel, day, pro || null).then(r => setSlots([...new Set(r.map(x => x.slot_start))])).catch(() => setSlots([])) }, [sel.join(','), day, pro])
  const save = async () => {
    setErr('')
    const { error } = await db.rpc('admin_create_booking', { p_est: est.id, p_service_ids: sel, p_starts_at: slot, p_name: name, p_phone: phone, p_professional: pro || null, p_notes: null })
    if (error) return setErr(errMsg(error)); onDone()
  }
  return <Card title="Novo agendamento manual"><div className="space-y-3 text-sm">
    <div className="grid max-h-40 gap-1 overflow-auto sm:grid-cols-2">{services.map(s => <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={sel.includes(s.id)} onChange={e => setSel(e.target.checked ? [...sel, s.id] : sel.filter(x => x !== s.id))} />{s.name} <span className="text-neutral-400">{brl(s.price_cents / 100)}</span></label>)}</div>
    <div className="flex flex-wrap gap-2"><select className={inp} value={pro} onChange={e => setPro(e.target.value)}><option value="">Qualquer profissional</option>{pros.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><input type="date" className={inp} value={day} min={todayKey()} onChange={e => setDay(e.target.value)} /></div>
    <div className="flex flex-wrap gap-2">{sel.length === 0 ? <span className="text-neutral-500">Escolha os serviços para ver os horários.</span> : slots.length === 0 ? <span className="text-neutral-500">Sem horários neste dia.</span> : slots.map(s => <button key={s} onClick={() => setSlot(s)} className={btnLine + (slot === s ? ' bg-neutral-900 text-white' : '')}>{fmtTime(s)}</button>)}</div>
    <div className="flex flex-wrap gap-2"><input className={inp} placeholder="Nome do cliente" value={name} onChange={e => setName(e.target.value)} /><input className={inp} placeholder="Telefone" value={phone} onChange={e => setPhone(e.target.value)} /></div>
    {err && <p role="alert" className="text-red-600">{err}</p>}
    <div className="flex gap-2"><button className={btnDark} disabled={!slot || !name || !phone} onClick={save}>Agendar (confirmado)</button><button className={btnLine} onClick={onDone}>Fechar</button></div></div></Card>
}

export function Reschedule({ est, b, onDone }: { est: Row; b: Row; onDone: () => void }) {
  const ids = (b.items as Row[]).map(i => i.service_id).filter(Boolean) as string[]
  const [day, setDay] = useState(todayKey()); const [slots, setSlots] = useState<string[]>([]); const [err, setErr] = useState('')
  useEffect(() => { fetchSlots(est.id, ids, day, b.professional_id, b.id).then(r => setSlots([...new Set(r.map(x => x.slot_start))])).catch(() => setSlots([])) }, [day])
  const move = async (s: string) => { const { error } = await db.rpc('admin_reschedule', { p_booking: b.id, p_starts_at: s, p_professional: null }); if (error) setErr(errMsg(error)); else onDone() }
  return <div className="mt-3 rounded-xl bg-neutral-50 p-3 text-sm"><div className="flex items-center gap-2"><b>Novo horário</b><input type="date" className={inp} min={todayKey()} value={day} onChange={e => setDay(e.target.value)} /><button className={btnLine} onClick={onDone}>Fechar</button></div>
    <div className="mt-2 flex flex-wrap gap-2">{slots.length === 0 ? <span className="text-neutral-500">Sem horários livres neste dia.</span> : slots.map(s => <button key={s} className={btnLine} onClick={() => move(s)}>{fmtTime(s)}</button>)}</div>{err && <p role="alert" className="mt-2 text-red-600">{err}</p>}</div>
}
