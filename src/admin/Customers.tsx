import { useEffect, useState } from 'react'
import { Row } from '../lib/api'
import { fmtShort, fmtTime } from '../lib/datetime'
import { STATUS, brl } from '../lib/format'
import { Card, db, inp } from './ui'

export default function Customers({ est }: { est: Row }) {
  const [list, setList] = useState<Row[]>([]); const [q, setQ] = useState(''); const [open, setOpen] = useState<string | null>(null); const [hist, setHist] = useState<Row[]>([])
  useEffect(() => { db.from('customers').select('*').eq('establishment_id', est.id).order('full_name').then(({ data }) => setList(data ?? [])) }, [est.id])
  const show = async (id: string) => {
    if (open === id) return setOpen(null)
    setOpen(id)
    const { data } = await db.from('bookings').select('*, items:booking_items(service_name)').eq('customer_id', id).order('starts_at', { ascending: false })
    setHist(data ?? [])
  }
  const f = list.filter(c => (c.full_name + c.phone).toLowerCase().includes(q.toLowerCase()))
  return <Card title="Histórico de clientes">
    <input className={inp + ' mb-3 w-full'} placeholder="Buscar por nome ou telefone" value={q} onChange={e => setQ(e.target.value)} />
    {f.length === 0 && <p className="text-sm text-neutral-500">Nenhum cliente ainda.</p>}
    <ul className="divide-y">{f.map(c => <li key={c.id} className="py-2 text-sm">
      <button className="w-full text-left" onClick={() => show(c.id)}><b>{c.full_name}</b> · {c.phone}</button>
      {open === c.id && <ul className="mt-2 space-y-1 pl-3 text-neutral-600">{hist.map(b => <li key={b.id}>{fmtShort(b.starts_at)} {fmtTime(b.starts_at)} · {b.items.map((i: Row) => i.service_name).join(' + ')} · {brl(b.total_cents / 100)} · {STATUS[b.status]}</li>)}</ul>}
    </li>)}</ul></Card>
}
