import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, MessageCircle } from 'lucide-react'
import { Row, errMsg, lookupBooking, savedBookings, submitReview } from '../lib/api'
import { fmtDate, fmtTime } from '../lib/datetime'
import { STATUS, brl, waLink } from '../lib/format'

export default function MyBookings() {
  const [list, setList] = useState<Row[] | null>(null)
  const load = () => Promise.all(savedBookings().map(async b => { const r = await lookupBooking(b.id, b.phone); return r && { ...r, _phone: b.phone } })).then(r => setList(r.filter(Boolean) as Row[])).catch(() => setList([]))
  useEffect(() => { load() }, [])
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-6 py-10">
      <Link to="/" className="flex items-center gap-2 text-sm text-neutral-500"><ArrowLeft className="h-4 w-4" /> Início</Link>
      <h1 className="mt-6 font-display text-4xl font-semibold">Meus agendamentos</h1>
      <p className="mt-1 text-sm text-neutral-500">Mostra as reservas feitas neste aparelho. Para alterar ou cancelar, fale com o estabelecimento pelo WhatsApp.</p>
      {list === null && <p className="mt-8">Carregando…</p>}
      {list?.length === 0 && <p className="mt-8 text-neutral-500">Nenhum agendamento encontrado neste aparelho.</p>}
      <ul className="mt-6 space-y-3">{list?.map(b => (
        <li key={b.id} className="rounded-2xl border p-5">
          <div className="flex justify-between gap-3"><b>{b.establishment.name}</b><span className="rounded-full bg-neutral-100 px-3 py-0.5 text-xs">{STATUS[b.status]}</span></div>
          <p className="mt-1 text-sm">{b.items.map((i: Row) => i.name).join(' + ')} com {b.professional}</p>
          <p className="text-sm text-neutral-500">{fmtDate(b.starts_at)}, às {fmtTime(b.starts_at)} · {brl(b.total_cents / 100)}{b.discount_cents > 0 && ` (desconto de ${brl(b.discount_cents / 100)})`}</p>
          {b.deposit && <p className="mt-1 text-sm">Sinal de {brl(b.deposit.amount_cents / 100)}: {b.deposit.status}</p>}
          {b.status === 'concluido' && !b.reviewed && <Review b={b} onDone={load} />}
          {b.reviewed && <p className="mt-2 text-sm text-neutral-500">Obrigado pela sua avaliação!</p>}
          {b.establishment.whatsapp && <a href={waLink(b.establishment.whatsapp, `Olá! Sobre meu agendamento ${b.id.slice(0, 8)}…`)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm underline"><MessageCircle className="h-4 w-4" /> Falar pelo WhatsApp</a>}
        </li>))}</ul>
    </main>)
}

function Review({ b, onDone }: { b: Row; onDone: () => void }) {
  const [r, setR] = useState(0); const [c, setC] = useState(''); const [err, setErr] = useState('')
  const send = async () => { try { await submitReview(b.id, b._phone, r, c); onDone() } catch (e) { setErr(errMsg(e)) } }
  return <div className="mt-3 rounded-xl bg-neutral-50 p-4 text-sm">
    <b>Como foi seu atendimento?</b>
    <div className="mt-1 flex gap-1" role="radiogroup" aria-label="Nota">{[1, 2, 3, 4, 5].map(n => <button key={n} role="radio" aria-checked={r === n} aria-label={`${n} estrelas`} onClick={() => setR(n)} className="text-2xl" style={{ color: n <= r ? '#B8963E' : '#ccc' }}>★</button>)}</div>
    <textarea value={c} onChange={e => setC(e.target.value)} maxLength={500} rows={2} placeholder="Comentário (opcional)" className="mt-2 w-full rounded-lg border px-3 py-2" />
    {err && <p role="alert" className="mt-1 text-red-600">{err}</p>}
    <button disabled={!r} onClick={send} className="mt-2 rounded-full bg-neutral-900 px-4 py-2 text-white disabled:opacity-40">Enviar avaliação</button></div>
}
