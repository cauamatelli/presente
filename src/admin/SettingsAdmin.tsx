import { useState } from 'react'
import { Row } from '../lib/api'
import { btnDark, Card, db, inp } from './ui'

export default function SettingsAdmin({ est }: { est: Row }) {
  const [f, setF] = useState({ phone_whatsapp: est.phone_whatsapp ?? '', address: est.address ?? '', maps_url: est.maps_url ?? '', instagram: est.instagram ?? '', pix_key: est.pix_key ?? '', deposit: (est.deposit_cents ?? 0) / 100, slot_step_minutes: est.slot_step_minutes, booking_lead_minutes: est.booking_lead_minutes })
  const [msg, setMsg] = useState('')
  const save = async () => {
    const { deposit, ...rest } = f
    const { error } = await db.from('establishments').update({ ...rest, phone_whatsapp: rest.phone_whatsapp.replace(/\D/g, '') || null, address: rest.address || null, maps_url: rest.maps_url || null, instagram: rest.instagram.replace('@', '') || null, pix_key: rest.pix_key || null, deposit_cents: Math.round(deposit * 100) }).eq('id', est.id)
    setMsg(error ? error.message : 'Salvo.')
  }
  const F = (label: string, k: keyof typeof f, p: Row = {}) => <label className="block text-sm">{label}<input className={inp + ' mt-1 w-full'} value={f[k] as string | number} onChange={e => setF({ ...f, [k]: p.type === 'number' ? +e.target.value : e.target.value })} {...p} /></label>
  return <Card title="Dados do estabelecimento e pagamentos"><div className="grid max-w-xl gap-4">
    {F('WhatsApp (com DDI, ex.: 5519999999999)', 'phone_whatsapp')}{F('Endereço', 'address')}{F('Link do mapa (Google Maps)', 'maps_url')}{F('Instagram (sem @)', 'instagram')}
    {F('Chave Pix', 'pix_key')}{F('Sinal antecipado (R$) — 0 desativa', 'deposit', { type: 'number', min: 0, step: '0.01' })}
    {F('Intervalo entre inícios de horário (min)', 'slot_step_minutes', { type: 'number', min: 5, max: 60 })}{F('Antecedência mínima para reservar (min)', 'booking_lead_minutes', { type: 'number', min: 0 })}
    <div className="flex items-center gap-3"><button className={btnDark} onClick={save}>Salvar</button><span className="text-sm">{msg}</span></div></div></Card>
}
