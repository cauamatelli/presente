import { useState } from 'react'
import { Row } from '../lib/api'
import { btnDark, db, inp, WEEK } from './ui'

type Day = { on: boolean; a: string; b: string; bs: string; be: string }
/** Edita um intervalo por dia da semana (com pausa opcional). Salva substituindo as linhas da tabela. */
export default function WeekEditor({ table, keyCol, keyVal, rows, withBreak, onSaved }: { table: 'business_hours' | 'professional_hours'; keyCol: string; keyVal: string; rows: Row[]; withBreak: boolean; onSaved: () => void }) {
  const [days, setDays] = useState<Day[]>(() => WEEK.map((_, i) => { const r = rows.find(x => x.weekday === i); return { on: !!r, a: (r?.opens ?? r?.starts ?? '09:00').slice(0, 5), b: (r?.closes ?? r?.ends ?? '18:00').slice(0, 5), bs: (r?.break_start ?? '').slice(0, 5), be: (r?.break_end ?? '').slice(0, 5) } }))
  const [msg, setMsg] = useState('')
  const set = (i: number, p: Partial<Day>) => setDays(d => d.map((x, j) => j === i ? { ...x, ...p } : x))
  const save = async () => {
    for (const d of days) if (d.on && d.b <= d.a) return setMsg('O fechamento precisa ser depois da abertura.')
    await db.from(table).delete().eq(keyCol, keyVal)
    const ins = days.map((d, i) => d.on ? (table === 'business_hours'
      ? { [keyCol]: keyVal, weekday: i, opens: d.a, closes: d.b, break_start: d.bs || null, break_end: d.be || null }
      : { [keyCol]: keyVal, weekday: i, starts: d.a, ends: d.b }) : null).filter(Boolean)
    const { error } = ins.length ? await db.from(table).insert(ins as Row[]) : { error: null }
    setMsg(error ? error.message : 'Salvo.'); onSaved()
  }
  return <div className="space-y-2 text-sm">
    {days.map((d, i) => <div key={i} className="flex flex-wrap items-center gap-2">
      <label className="flex w-28 items-center gap-2"><input type="checkbox" checked={d.on} onChange={e => set(i, { on: e.target.checked })} />{WEEK[i]}</label>
      {d.on ? <><input type="time" className={inp} value={d.a} onChange={e => set(i, { a: e.target.value })} aria-label="Abre" />–<input type="time" className={inp} value={d.b} onChange={e => set(i, { b: e.target.value })} aria-label="Fecha" />
        {withBreak && <span className="flex items-center gap-1 text-neutral-500">pausa <input type="time" className={inp} value={d.bs} onChange={e => set(i, { bs: e.target.value })} aria-label="Início da pausa" />–<input type="time" className={inp} value={d.be} onChange={e => set(i, { be: e.target.value })} aria-label="Fim da pausa" /></span>}</> : <span className="text-neutral-400">Fechado</span>}
    </div>)}
    <div className="flex items-center gap-3 pt-2"><button className={btnDark} onClick={save}>Salvar horários</button><span>{msg}</span></div>
  </div>
}
