import { useCallback, useEffect, useState } from 'react'
import { Row } from '../lib/api'
import { btnDark, btnLine, Card, db, inp } from './ui'
import WeekEditor from './WeekEditor'

export default function ProfessionalsAdmin({ est }: { est: Row }) {
  const [pros, setPros] = useState<Row[]>([]); const [services, setServices] = useState<Row[]>([]); const [name, setName] = useState(''); const [bio, setBio] = useState(''); const [open, setOpen] = useState<string | null>(null); const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    const [p, s] = await Promise.all([db.from('professionals').select('*, svc:professional_services(service_id), hours:professional_hours(*)').eq('establishment_id', est.id).order('name'), db.from('services').select('id,name').eq('establishment_id', est.id).eq('is_active', true).order('name')])
    setPros(p.data ?? []); setServices(s.data ?? [])
  }, [est.id])
  useEffect(() => { load() }, [load])
  const add = async () => { if (name.trim().length < 2) return setMsg('Informe o nome.'); const { error } = await db.from('professionals').insert({ establishment_id: est.id, name: name.trim(), bio: bio || null }); setMsg(error?.message ?? ''); setName(''); setBio(''); load() }
  const toggleSvc = async (p: Row, sid: string, on: boolean) => { await (on ? db.from('professional_services').insert({ professional_id: p.id, service_id: sid }) : db.from('professional_services').delete().eq('professional_id', p.id).eq('service_id', sid)); load() }
  const toggle = async (p: Row) => { await db.from('professionals').update({ is_active: !p.is_active }).eq('id', p.id); load() }
  return <div className="space-y-5">
    <Card title="Novo profissional"><div className="flex flex-wrap gap-2"><input className={inp} placeholder="Nome" value={name} onChange={e => setName(e.target.value)} /><input className={inp + ' flex-1'} placeholder="Apresentação (opcional)" value={bio} onChange={e => setBio(e.target.value)} /><button className={btnDark} onClick={add}>Cadastrar</button></div>{msg && <p role="alert" className="mt-2 text-sm text-red-600">{msg}</p>}</Card>
    {pros.map(p => <Card key={p.id}>
      <div className="flex flex-wrap items-center justify-between gap-2"><b className={p.is_active ? '' : 'opacity-50'}>{p.name}</b><span className="flex gap-2"><button className={btnLine} onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? 'Fechar' : 'Serviços e horários'}</button><button className={btnLine} onClick={() => toggle(p)}>{p.is_active ? 'Desativar' : 'Ativar'}</button></span></div>
      {open === p.id && <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div><h3 className="mb-2 text-sm font-medium">Serviços que realiza</h3><p className="mb-2 text-xs text-neutral-500">Sem nenhum marcado, o profissional realiza todos os serviços.</p>
          <div className="space-y-1 text-sm">{services.map(s => <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={p.svc.some((x: Row) => x.service_id === s.id)} onChange={e => toggleSvc(p, s.id, e.target.checked)} />{s.name}</label>)}</div></div>
        <div><h3 className="mb-2 text-sm font-medium">Horários individuais</h3><p className="mb-2 text-xs text-neutral-500">Sem nenhum dia marcado, vale o horário do estabelecimento. Fica restrito ao funcionamento do local.</p>
          <WeekEditor table="professional_hours" keyCol="professional_id" keyVal={p.id} rows={p.hours} withBreak={false} onSaved={load} /></div></div>}
    </Card>)}
  </div>
}
