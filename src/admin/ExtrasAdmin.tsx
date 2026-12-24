import { useCallback, useEffect, useState } from 'react'
import { Row } from '../lib/api'
import { fmtShort, fmtTime } from '../lib/datetime'
import { brFone, brl, waLink } from '../lib/format'
import { btnDark, btnLine, Card, db, inp } from './ui'

const SUB = ['Cupons', 'Lista de espera', 'Avaliações', 'Lembretes', 'Galeria'] as const

export default function ExtrasAdmin({ est }: { est: Row }) {
  const [sub, setSub] = useState<(typeof SUB)[number]>('Cupons')
  return <div>
    <div className="mb-4 flex flex-wrap gap-2">{SUB.map(s => <button key={s} onClick={() => setSub(s)} className={`rounded-full border px-3 py-1.5 text-sm ${sub === s ? 'bg-neutral-900 text-white' : 'bg-white'}`}>{s}</button>)}</div>
    {sub === 'Cupons' && <Coupons est={est} />}{sub === 'Lista de espera' && <Waitlist est={est} />}{sub === 'Avaliações' && <Reviews est={est} />}
    {sub === 'Lembretes' && <Reminders est={est} />}{sub === 'Galeria' && <Gallery est={est} />}
  </div>
}

function Coupons({ est }: { est: Row }) {
  const [list, setList] = useState<Row[]>([]); const [f, setF] = useState({ code: '', type: 'percent', value: 10, max: '', until: '' }); const [msg, setMsg] = useState('')
  const load = useCallback(async () => { const { data } = await db.from('coupons').select('*').eq('establishment_id', est.id).order('created_at', { ascending: false }); setList(data ?? []) }, [est.id])
  useEffect(() => { load() }, [load])
  const add = async () => {
    if (!f.code.trim() || f.value <= 0 || (f.type === 'percent' && f.value > 100)) return setMsg('Informe código e valor válidos (máx. 100%).')
    const { error } = await db.from('coupons').insert({ establishment_id: est.id, code: f.code.trim().toUpperCase(), discount_type: f.type, discount_value: f.type === 'percent' ? Math.round(f.value) : Math.round(f.value * 100), max_uses: f.max ? +f.max : null, valid_until: f.until ? new Date(f.until + 'T23:59:59-03:00').toISOString() : null })
    setMsg(error ? (error.code === '23505' ? 'Já existe um cupom com esse código.' : error.message) : ''); if (!error) { setF({ ...f, code: '' }); load() }
  }
  return <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
    <Card title="Cupons"><ul className="divide-y text-sm">{list.map(c => <li key={c.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${c.active ? '' : 'opacity-50'}`}>
      <span><b>{c.code}</b> · {c.discount_type === 'percent' ? `${c.discount_value}%` : brl(c.discount_value / 100)}<br /><span className="text-neutral-500">{c.uses}{c.max_uses ? `/${c.max_uses}` : ''} usos{c.valid_until && ` · até ${fmtShort(c.valid_until)}`}</span></span>
      <span className="flex gap-2"><button className={btnLine} onClick={async () => { await db.from('coupons').update({ active: !c.active }).eq('id', c.id); load() }}>{c.active ? 'Desativar' : 'Ativar'}</button><button className={btnLine + ' text-red-600'} onClick={async () => { if (confirm('Excluir cupom?')) { await db.from('coupons').delete().eq('id', c.id); load() } }}>Excluir</button></span></li>)}
      {list.length === 0 && <li className="py-2 text-neutral-500">Nenhum cupom.</li>}</ul></Card>
    <Card title="Novo cupom"><div className="space-y-3 text-sm">
      <input className={inp + ' w-full'} placeholder="CÓDIGO" value={f.code} onChange={e => setF({ ...f, code: e.target.value })} />
      <div className="flex gap-2"><select className={inp} value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="percent">% de desconto</option><option value="fixed">R$ fixo</option></select><input type="number" min={1} step="0.01" className={inp + ' w-28'} value={f.value} onChange={e => setF({ ...f, value: +e.target.value })} /></div>
      <label className="block">Limite de usos (opcional)<input type="number" min={1} className={inp + ' mt-1 w-full'} value={f.max} onChange={e => setF({ ...f, max: e.target.value })} /></label>
      <label className="block">Válido até (opcional)<input type="date" className={inp + ' mt-1 w-full'} value={f.until} onChange={e => setF({ ...f, until: e.target.value })} /></label>
      {msg && <p role="alert" className="text-red-600">{msg}</p>}<button className={btnDark} onClick={add}>Criar cupom</button></div></Card></div>
}

function Waitlist({ est }: { est: Row }) {
  const [list, setList] = useState<Row[]>([]); const [names, setNames] = useState<Record<string, string>>({})
  const load = useCallback(async () => {
    const [w, s] = await Promise.all([db.from('waitlist').select('*').eq('establishment_id', est.id).in('status', ['aguardando', 'avisado']).order('preferred_date'), db.from('services').select('id,name').eq('establishment_id', est.id)])
    setList(w.data ?? []); setNames(Object.fromEntries((s.data ?? []).map((x: Row) => [x.id, x.name])))
  }, [est.id])
  useEffect(() => { load() }, [load])
  const set = async (id: string, status: string) => { await db.from('waitlist').update({ status }).eq('id', id); load() }
  return <Card title="Lista de espera"><ul className="divide-y text-sm">{list.map(w => <li key={w.id} className="py-3">
    <b>{w.customer_name}</b> · {w.phone} <span className="rounded-full bg-neutral-100 px-2 text-xs">{w.status}</span>
    <div className="text-neutral-500">{fmtShort(w.preferred_date + 'T12:00:00-03:00')} · {w.service_ids.map((i: string) => names[i] ?? 'serviço removido').join(' + ')}</div>
    <div className="mt-2 flex flex-wrap gap-2"><a className={btnLine} target="_blank" rel="noreferrer" href={waLink(brFone(w.phone), `Olá, ${w.customer_name}! Abriu um horário na ${est.name}. Ainda tem interesse?`)} onClick={() => set(w.id, 'avisado')}>Avisar no WhatsApp</a><button className={btnLine} onClick={() => set(w.id, 'atendido')}>Atendido</button><button className={btnLine} onClick={() => set(w.id, 'removido')}>Remover</button></div></li>)}
    {list.length === 0 && <li className="py-2 text-neutral-500">Ninguém na lista de espera.</li>}</ul></Card>
}

function Reviews({ est }: { est: Row }) {
  const [list, setList] = useState<Row[]>([])
  const load = useCallback(async () => { const { data } = await db.from('reviews').select('*').eq('establishment_id', est.id).order('created_at', { ascending: false }); setList(data ?? []) }, [est.id])
  useEffect(() => { load() }, [load])
  return <Card title="Avaliações"><ul className="divide-y text-sm">{list.map(r => <li key={r.id} className={`flex justify-between gap-3 py-3 ${r.is_visible ? '' : 'opacity-50'}`}>
    <span><span style={{ color: '#B8963E' }}>{'★'.repeat(r.rating)}</span>{'☆'.repeat(5 - r.rating)} · {r.customer_name}{r.comment && <p className="text-neutral-600">{r.comment}</p>}</span>
    <button className={btnLine + ' h-fit'} onClick={async () => { await db.from('reviews').update({ is_visible: !r.is_visible }).eq('id', r.id); load() }}>{r.is_visible ? 'Ocultar' : 'Mostrar'}</button></li>)}
    {list.length === 0 && <li className="py-2 text-neutral-500">Ainda sem avaliações. Elas aparecem depois que o cliente avalia um atendimento concluído.</li>}</ul></Card>
}

function Reminders({ est }: { est: Row }) {
  const [list, setList] = useState<Row[]>([])
  const load = useCallback(async () => {
    const until = new Date(Date.now() + 48 * 3600e3).toISOString()
    const { data } = await db.from('reminders').select('*, booking:bookings(starts_at, customer:customers(full_name,phone), professional:professionals(name), items:booking_items(service_name))').eq('establishment_id', est.id).eq('status', 'pendente').lte('send_at', until).order('send_at')
    setList((data ?? []).filter((r: Row) => new Date(r.booking.starts_at).getTime() > Date.now())); 
  }, [est.id])
  useEffect(() => { load() }, [load])
  const sent = async (r: Row) => { await db.from('reminders').update({ status: 'enviado', sent_at: new Date().toISOString(), sent_by: (await db.auth.getUser()).data.user?.id }).eq('id', r.id); load() }
  return <Card title="Lembretes a enviar"><p className="mb-3 text-sm text-neutral-500">Os lembretes são criados quando você confirma um agendamento (24 h antes). O envio é manual, pelo WhatsApp, enquanto não houver integração oficial.</p>
    <ul className="divide-y text-sm">{list.map(r => { const b = r.booking; const msg = `Olá, ${b.customer.full_name}! Lembrete do seu horário na ${est.name}: ${fmtShort(b.starts_at)} às ${fmtTime(b.starts_at)} (${b.items.map((i: Row) => i.service_name).join(' + ')}, com ${b.professional.name}). Até lá!`
      return <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span><b>{b.customer.full_name}</b> · {fmtShort(b.starts_at)} {fmtTime(b.starts_at)}</span>
        <a className={btnLine} target="_blank" rel="noreferrer" href={waLink(brFone(b.customer.phone), msg)} onClick={() => sent(r)}>Enviar lembrete no WhatsApp</a></li> })}
      {list.length === 0 && <li className="py-2 text-neutral-500">Nenhum lembrete pendente para as próximas 48 horas.</li>}</ul></Card>
}

function Gallery({ est }: { est: Row }) {
  const [items, setItems] = useState<Row[]>([]); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const load = useCallback(async () => { const { data } = await db.from('gallery_items').select('*').eq('establishment_id', est.id).order('sort_order'); setItems(data ?? []) }, [est.id])
  useEffect(() => { load() }, [load])
  const upload = async (files: FileList | null) => {
    if (!files) return; setBusy(true); setMsg('')
    for (const f of Array.from(files)) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setMsg('Use imagens JPG, PNG ou WebP.'); continue }
      if (f.size > 5 * 1024 * 1024) { setMsg('Cada imagem deve ter até 5 MB.'); continue }
      const path = `${est.id}/${crypto.randomUUID()}.${f.type.split('/')[1]}`
      const up = await db.storage.from('media').upload(path, f, { contentType: f.type })
      if (up.error) { setMsg(up.error.message); continue }
      await db.from('gallery_items').insert({ establishment_id: est.id, image_url: db.storage.from('media').getPublicUrl(path).data.publicUrl, sort_order: items.length })
    }
    setBusy(false); load()
  }
  const del = async (g: Row) => { if (!confirm('Remover foto?')) return; const i = g.image_url.indexOf('/media/'); if (i > 0) await db.storage.from('media').remove([g.image_url.slice(i + 7)]); await db.from('gallery_items').delete().eq('id', g.id); load() }
  return <Card title="Galeria de resultados"><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={e => upload(e.target.files)} className="text-sm" aria-label="Enviar fotos" />{msg && <p role="alert" className="mt-2 text-sm text-red-600">{msg}</p>}
    <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{items.map(g => <li key={g.id} className="relative"><img src={g.image_url} alt="" className="aspect-square w-full rounded-xl object-cover" /><button className={btnLine + ' absolute right-1 top-1 bg-white'} onClick={() => del(g)}>Remover</button></li>)}</ul>
    {items.length === 0 && <p className="mt-3 text-sm text-neutral-500">Nenhuma foto. Elas aparecem na página pública.</p>}</Card>
}
