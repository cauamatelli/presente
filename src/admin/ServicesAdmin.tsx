import { useCallback, useEffect, useState } from 'react'
import { Row } from '../lib/api'
import { brl, duration } from '../lib/format'
import { btnDark, btnLine, Card, db, inp } from './ui'

const blank = { name: '', description: '', category: '', minutes: 30, price: 0, from: false, combo: false, sum: false, active: true, parts: [] as string[] }

export default function ServicesAdmin({ est }: { est: Row }) {
  const [list, setList] = useState<Row[]>([]); const [cats, setCats] = useState<Row[]>([])
  const [f, setF] = useState<typeof blank & { id?: string }>(blank); const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    const [s, c] = await Promise.all([db.from('services').select('*, category:service_categories(name)').eq('establishment_id', est.id).order('sort_order'), db.from('service_categories').select('*').eq('establishment_id', est.id).order('sort_order')])
    setList(s.data ?? []); setCats(c.data ?? [])
  }, [est.id])
  useEffect(() => { load() }, [load])

  const sumParts = (parts: string[]) => list.filter(s => parts.includes(s.id)).reduce((a, s) => a + s.duration_minutes, 0)
  const save = async () => {
    setMsg('')
    if (!f.name.trim() || f.minutes <= 0) return setMsg('Informe nome e duração maior que zero.')
    let cat = cats.find(c => c.name.toLowerCase() === f.category.trim().toLowerCase())
    if (!cat && f.category.trim()) { const { data } = await db.from('service_categories').insert({ establishment_id: est.id, name: f.category.trim(), sort_order: cats.length }).select().single(); cat = data }
    const row = { establishment_id: est.id, category_id: cat?.id ?? null, name: f.name.trim(), description: f.description || null, duration_minutes: Math.round(f.minutes), price_cents: Math.round(f.price * 100), price_is_from: f.from, is_combo: f.combo, duration_is_sum: f.sum, is_active: f.active }
    const { error } = f.id ? await db.from('services').update(row).eq('id', f.id) : await db.from('services').insert({ ...row, sort_order: list.length })
    if (error) return setMsg(error.message)
    setF(blank); load()
  }
  const toggle = async (s: Row) => { await db.from('services').update({ is_active: !s.is_active }).eq('id', s.id); load() }
  const del = async (s: Row) => { if (confirm(`Excluir "${s.name}"? Agendamentos antigos mantêm o nome e o preço.`)) { await db.from('services').delete().eq('id', s.id); load() } }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <Card title="Serviços">
        <ul className="divide-y">{list.map(s => <li key={s.id} className={`flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm ${s.is_active ? '' : 'opacity-50'}`}>
          <span><b>{s.name}</b>{s.is_combo && <em className="ml-2 text-xs text-neutral-500">combo</em>}<br /><span className="text-neutral-500">{s.category?.name ?? 'Sem categoria'} · {duration(s.duration_minutes)} · {s.price_is_from && 'a partir de '}{brl(s.price_cents / 100)}</span></span>
          <span className="flex gap-2"><button className={btnLine} onClick={() => setF({ id: s.id, name: s.name, description: s.description ?? '', category: s.category?.name ?? '', minutes: s.duration_minutes, price: s.price_cents / 100, from: s.price_is_from, combo: s.is_combo, sum: s.duration_is_sum, active: s.is_active, parts: [] })}>Editar</button>
            <button className={btnLine} onClick={() => toggle(s)}>{s.is_active ? 'Desativar' : 'Ativar'}</button><button className={btnLine + ' text-red-600'} onClick={() => del(s)}>Excluir</button></span></li>)}</ul>
      </Card>
      <Card title={f.id ? 'Editar serviço' : 'Novo serviço ou combo'}>
        <div className="space-y-3 text-sm">
          <label className="block">Nome<input className={inp + ' mt-1 w-full'} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
          <label className="block">Categoria<input list="cats" className={inp + ' mt-1 w-full'} value={f.category} onChange={e => setF({ ...f, category: e.target.value })} /><datalist id="cats">{cats.map(c => <option key={c.id} value={c.name} />)}</datalist></label>
          <label className="block">Descrição<textarea rows={2} className={inp + ' mt-1 w-full'} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
          <div className="flex gap-3"><label className="flex-1">Duração (min)<input type="number" min={1} className={inp + ' mt-1 w-full'} value={f.minutes} onChange={e => setF({ ...f, minutes: +e.target.value })} /></label>
            <label className="flex-1">Preço (R$)<input type="number" min={0} step="0.01" className={inp + ' mt-1 w-full'} value={f.price} onChange={e => setF({ ...f, price: +e.target.value })} /></label></div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.from} onChange={e => setF({ ...f, from: e.target.checked })} />Preço “a partir de”</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.combo} onChange={e => setF({ ...f, combo: e.target.checked })} />É combo/promoção</label>
          {f.combo && <div className="rounded-lg border p-3"><p className="mb-2 text-xs text-neutral-500">Marque os serviços do combo para somar a duração (você pode ajustar depois).</p>
            <div className="max-h-36 space-y-1 overflow-auto">{list.filter(s => !s.is_combo && s.id !== f.id).map(s => <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={f.parts.includes(s.id)} onChange={e => { const parts = e.target.checked ? [...f.parts, s.id] : f.parts.filter(x => x !== s.id); setF({ ...f, parts, sum: true, minutes: sumParts(parts) || f.minutes }) }} />{s.name} <span className="text-neutral-400">{s.duration_minutes} min</span></label>)}</div></div>}
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.active} onChange={e => setF({ ...f, active: e.target.checked })} />Ativo (visível aos clientes)</label>
          {msg && <p role="alert" className="text-red-600">{msg}</p>}
          <div className="flex gap-2"><button className={btnDark} onClick={save}>Salvar</button>{f.id && <button className={btnLine} onClick={() => setF(blank)}>Cancelar edição</button>}</div>
        </div></Card>
    </div>)
}
