import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Star, ChevronLeft, ChevronRight, Clock, Loader2, MessageCircle } from 'lucide-react'
import { getEstablishment } from '../config/establishments'
import { ERRORS, Row, createBooking, joinWaitlist, validateCoupon, errMsg, fetchBusinessHours, fetchEstablishment, fetchProfessionals, fetchServices, fetchSlots, lookupBooking, saveBooking } from '../lib/api'
import { isSupabaseConfigured } from '../lib/supabase'
import { addDays, dateKey, fmtDate, fmtTime, todayKey } from '../lib/datetime'
import { brl, duration, waLink } from '../lib/format'

const STEPS = ['Serviços', 'Profissional', 'Data e horário', 'Seus dados', 'Confirmação']

export default function BookingPage() {
  const { slug } = useParams()
  const cfg = getEstablishment(slug)
  const [est, setEst] = useState<Row | null>(null)
  const [services, setServices] = useState<Row[]>([])
  const [pros, setPros] = useState<Row[]>([])
  const [hours, setHours] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState(0)
  const [sel, setSel] = useState<string[]>([])
  const [pro, setPro] = useState<string | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [slot, setSlot] = useState<string | null>(null)
  const [slots, setSlots] = useState<{ slot_start: string; professional_id: string }[] | null>(null)
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [notes, setNotes] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Row | null>(null)
  const [month, setMonth] = useState(todayKey().slice(0, 7))
  const [q, setQ] = useState('')
  const [coupon, setCoupon] = useState(''); const [disc, setDisc] = useState<{ code: string; cents: number } | null>(null); const [couponMsg, setCouponMsg] = useState('')
  const [fav, setFav] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('fav_services') || '[]') } catch { return [] } })
  const [wl, setWl] = useState({ name: '', phone: '', sent: false, err: '' })

  useEffect(() => {
    if (!cfg || !isSupabaseConfigured) { setLoading(false); return }
    ;(async () => {
      const e = await fetchEstablishment(cfg.slug)
      if (e) { setEst(e); const [s, p, h] = await Promise.all([fetchServices(e.id), fetchProfessionals(e.id), fetchBusinessHours(e.id)]); setServices(s); setPros(p); setHours(h) }
      setLoading(false)
    })().catch(() => setLoading(false))
  }, [cfg?.slug])

  const chosen = useMemo(() => services.filter(s => sel.includes(s.id)), [services, sel])
  const totalMin = chosen.reduce((a, s) => a + s.duration_minutes, 0)
  const totalCents = chosen.reduce((a, s) => a + s.price_cents, 0)
  const eligible = useMemo(() => pros.filter(p => p.services.length === 0 || sel.every(id => p.services.some((x: Row) => x.service_id === id))), [pros, sel])

  // Horários vêm do servidor. Recarrega a cada 15s para refletir reservas de outras pessoas.
  useEffect(() => {
    if (step !== 2 || !day || !est) return
    let alive = true
    const load = () => fetchSlots(est.id, sel, day, pro).then(r => { if (alive) { setSlots(r); if (slot && !r.some(x => x.slot_start === slot)) setSlot(null) } }).catch(() => alive && setSlots([]))
    setSlots(null); load()
    const t = setInterval(load, 15000)
    return () => { alive = false; clearInterval(t) }
  }, [step, day, pro, est?.id, sel.join(',')])

  if (!cfg) return <main className="grid min-h-screen place-items-center"><Link to="/" className="underline">Voltar ao início</Link></main>
  const t = cfg.theme; const btn = { background: t.accent, color: t.accentInk }
  const card = { background: t.surface, borderColor: t.line }
  const shell = (c: React.ReactNode) => (
    <div style={{ background: t.bg, color: t.ink }} className="min-h-screen">
      <header className="border-b" style={{ borderColor: t.line }}>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link to={`/${cfg.slug}`} className="flex items-center gap-2 text-sm" style={{ color: t.muted }}><ArrowLeft className="h-4 w-4" /> {cfg.short}</Link>
          <span className="font-display text-xl font-semibold">Agendar</span><span className="w-16" />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">{c}</main>
    </div>)

  if (!isSupabaseConfigured) return shell(<p>{ERRORS.supabase_nao_configurado}</p>)
  if (loading) return shell(<Loader2 className="mx-auto h-6 w-6 animate-spin" />)
  if (!est) return shell(<p>Este estabelecimento ainda não foi cadastrado no banco. Rode os seeds do README.</p>)

  if (done) {
    const d = done; const dep = d.deposit; const wa = d.establishment.whatsapp ?? cfg.whatsapp
    const msg = `Olá! Acabei de agendar na ${d.establishment.name}.\n\nNome: ${name}\nServiço: ${d.items.map((i: Row) => i.name).join(' + ')}\nProfissional: ${d.professional}\nData: ${fmtDate(d.starts_at)}\nHorário: ${fmtTime(d.starts_at)}\nValor: ${brl(d.total_cents / 100)}\nCódigo: ${d.id.slice(0, 8)}`
    return shell(
      <div className="rounded-3xl border p-8" style={card}>
        <span className="grid h-12 w-12 place-items-center rounded-full" style={btn}><Check className="h-6 w-6" /></span>
        <h1 className="mt-4 font-display text-4xl font-semibold">Pedido de agendamento enviado</h1>
        <p className="mt-2" style={{ color: t.muted }}>Status: <b>Pendente</b>. O estabelecimento vai confirmar seu horário.</p>
        <dl className="mt-6 space-y-1 text-sm">
          <div>{d.items.map((i: Row) => i.name).join(' + ')} com {d.professional}</div>
          <div>{fmtDate(d.starts_at)}, às {fmtTime(d.starts_at)} ({duration(d.duration)})</div>
          <div>Total: <b>{brl(d.total_cents / 100)}</b></div>
        </dl>
        {dep && (
          <div className="mt-6 rounded-2xl border p-5 text-sm" style={{ borderColor: t.line }}>
            <b>Para reservar o horário, pague {brl(dep.amount_cents / 100)} antecipados via Pix.</b>
            <p className="mt-1" style={{ color: t.muted }}>O restante é pago no dia. O pagamento só é confirmado depois que o estabelecimento verificar o recebimento.</p>
            <p className="mt-2">Chave Pix: {d.establishment.pix_key ? <b className="select-all">{d.establishment.pix_key}</b> : <i>será informada pelo estabelecimento no WhatsApp</i>}</p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {wa && <a href={waLink(wa, msg)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium" style={btn}><MessageCircle className="h-4 w-4" /> Enviar pelo WhatsApp</a>}
          <Link to="/meus-agendamentos" className="rounded-full border px-5 py-2.5 text-sm" style={{ borderColor: t.line }}>Meus agendamentos</Link>
        </div>
        <p className="mt-4 text-xs" style={{ color: t.muted }}>Para alterar ou cancelar, fale com o estabelecimento pelo WhatsApp.</p>
      </div>)
  }

  // ---- calendário ----
  const openDays = new Set(hours.map(h => h.weekday))
  const [y, m] = month.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1)); const lead = first.getUTCDay()
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const maxDay = addDays(todayKey(), 60)
  const shiftMonth = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)) }

  const times = slots ? [...new Set(slots.map(s => s.slot_start))] : []

  const next = () => { setErr(''); setStep(s => s + 1) }
  const applyCoupon = async () => {
    setCouponMsg('')
    try { const r = await validateCoupon(est.id, coupon, totalCents); if (r.valid) { setDisc({ code: r.code!, cents: r.discount_cents! }); setCouponMsg('Cupom aplicado.') } else { setDisc(null); setCouponMsg(ERRORS.cupom_invalido) } }
    catch (e) { setCouponMsg(errMsg(e)) }
  }
  const toggleFav = (id: string) => { const n = fav.includes(id) ? fav.filter(x => x !== id) : [...fav, id]; setFav(n); try { localStorage.setItem('fav_services', JSON.stringify(n)) } catch { /* ignore */ } }
  const sendWaitlist = async () => {
    setWl(w => ({ ...w, err: '' }))
    try { await joinWaitlist({ est: est.id, services: sel, date: day!, name: wl.name, phone: wl.phone }); setWl(w => ({ ...w, sent: true })) } catch (e) { setWl(w => ({ ...w, err: errMsg(e) })) }
  }
  const submit = async () => {
    setBusy(true); setErr('')
    try {
      const id = await createBooking({ est: est.id, services: sel, startsAt: slot!, name, phone, professional: pro, notes, coupon: disc?.code })
      saveBooking(id, phone)
      const r = await lookupBooking(id, phone)
      setDone(r)
    } catch (e) { setErr(errMsg(e)); if (String((e as Error).message).includes('horario_indisponivel')) { setSlot(null); setStep(2) } }
    setBusy(false)
  }
  const proName = pro ? pros.find(p => p.id === pro)?.name : 'Qualquer profissional disponível'
  const canNext = [sel.length > 0, true, !!slot, name.trim().length >= 3 && phone.replace(/\D/g, '').length >= 10, true][step]

  const groups = [...new Set(services.map(s => s.category?.name ?? 'Serviços'))]
  return shell(<>
    <ol className="mb-8 flex flex-wrap gap-2 text-xs">{STEPS.map((s, i) => (
      <li key={s} className="rounded-full px-3 py-1" style={i === step ? btn : { background: t.surface, color: t.muted }}>{i + 1}. {s}</li>))}</ol>

    {step === 0 && <section>
      <h1 className="font-display text-3xl font-semibold">Escolha um ou mais serviços</h1>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar serviço" aria-label="Buscar serviço" className="mt-4 w-full rounded-full border px-4 py-2 text-sm outline-none" style={card} />
      {groups.map(g => { const list = services.filter(s => (s.category?.name ?? 'Serviços') === g && s.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(fav.includes(b.id)) - Number(fav.includes(a.id))); return list.length ? (
        <div key={g} className="mt-6"><h2 className="font-display text-xl font-semibold" style={{ color: t.accent }}>{g}</h2>
          <ul className="mt-2 space-y-2">{list.map(s => { const on = sel.includes(s.id); return (
            <li key={s.id} className="relative"><button onClick={() => { setSel(on ? sel.filter(x => x !== s.id) : [...sel, s.id]); setPro(null); setSlot(null); setDisc(null) }} aria-pressed={on}
              className="flex w-full items-start justify-between gap-4 rounded-2xl border p-4 text-left transition" style={on ? { ...card, borderColor: t.accent, boxShadow: `0 0 0 1px ${t.accent}` } : card}>
              <span><b className="font-medium">{s.name}</b><span className="mt-0.5 flex items-center gap-1 text-sm" style={{ color: t.muted }}><Clock className="h-3.5 w-3.5" />{duration(s.duration_minutes)}</span>
                {s.description && <span className="mt-1 block text-sm" style={{ color: t.muted }}>{s.description}</span>}</span>
              <span className="whitespace-nowrap font-semibold">{s.price_is_from && <small className="mr-1 font-normal" style={{ color: t.muted }}>a partir de</small>}{brl(s.price_cents / 100)}</span>
            </button><button onClick={() => toggleFav(s.id)} aria-label={fav.includes(s.id) ? 'Remover dos favoritos' : 'Favoritar'} aria-pressed={fav.includes(s.id)} className="absolute bottom-3 right-4 p-1"><Star className="h-4 w-4" style={{ color: t.accent }} fill={fav.includes(s.id) ? t.accent : 'none'} /></button></li>) })}</ul></div>) : null })}
    </section>}

    {step === 1 && <section>
      <h1 className="font-display text-3xl font-semibold">Quem vai atender você?</h1>
      <div className="mt-5 space-y-2">
        {[{ id: null as string | null, name: 'Qualquer profissional disponível', bio: 'Escolhemos quem estiver livre no horário.' }, ...eligible].map(p => (
          <button key={p.id ?? 'any'} onClick={() => { setPro(p.id); setSlot(null) }} aria-pressed={pro === p.id} className="w-full rounded-2xl border p-4 text-left"
            style={pro === p.id ? { ...card, borderColor: t.accent, boxShadow: `0 0 0 1px ${t.accent}` } : card}><b className="font-medium">{p.name}</b>{p.bio && <span className="block text-sm" style={{ color: t.muted }}>{p.bio}</span>}</button>))}
        {eligible.length === 0 && <p className="text-sm" style={{ color: t.muted }}>Nenhum profissional realiza todos os serviços escolhidos juntos. Volte e escolha menos serviços.</p>}
      </div>
    </section>}

    {step === 2 && <section>
      <h1 className="font-display text-3xl font-semibold">Escolha a data e o horário</h1>
      <div className="mt-5 rounded-3xl border p-5" style={card}>
        <div className="flex items-center justify-between"><button aria-label="Mês anterior" onClick={() => shiftMonth(-1)} disabled={month <= todayKey().slice(0, 7)} className="p-2 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
          <b className="capitalize">{new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first)}</b>
          <button aria-label="Próximo mês" onClick={() => shiftMonth(1)} disabled={month >= maxDay.slice(0, 7)} className="p-2 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs" style={{ color: t.muted }}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: lead }).map((_, i) => <span key={'e' + i} />)}
          {Array.from({ length: dim }).map((_, i) => { const k = `${month}-${String(i + 1).padStart(2, '0')}`; const dow = new Date(Date.UTC(y, m - 1, i + 1)).getUTCDay()
            const off = k < todayKey() || k > maxDay || !openDays.has(dow); const on = day === k
            return <button key={k} disabled={off} onClick={() => { setDay(k); setSlot(null) }} aria-pressed={on} className="aspect-square rounded-full text-sm disabled:opacity-25" style={on ? btn : undefined}>{i + 1}</button> })}
        </div>
      </div>
      {day && <div className="mt-6"><h2 className="font-medium capitalize">{fmtDate(day + 'T12:00:00-03:00')}</h2>
        {slots === null ? <Loader2 className="mt-3 h-5 w-5 animate-spin" /> : times.length === 0
          ? <div><p className="mt-2 text-sm" style={{ color: t.muted }}>Sem horários livres neste dia para {totalMin} min de atendimento. Tente outro dia ou entre na lista de espera.</p>
            <div className="mt-4 rounded-2xl border p-4 text-sm" style={card}>
              {wl.sent ? <p>Pronto! Avisaremos pelo WhatsApp se surgir um horário. Isso não garante a vaga.</p> : <>
                <b>Lista de espera para este dia</b>
                <div className="mt-2 grid gap-2 sm:grid-cols-2"><input value={wl.name} onChange={e => setWl({ ...wl, name: e.target.value })} placeholder="Seu nome" aria-label="Seu nome" className="rounded-lg border px-3 py-2" /><input value={wl.phone} onChange={e => setWl({ ...wl, phone: e.target.value })} placeholder="WhatsApp com DDD" inputMode="tel" aria-label="WhatsApp" className="rounded-lg border px-3 py-2" /></div>
                {wl.err && <p role="alert" className="mt-2 text-red-700">{wl.err}</p>}
                <button onClick={sendWaitlist} className="mt-3 rounded-full px-4 py-2 text-sm font-medium" style={btn}>Entrar na lista de espera</button></>}
            </div></div>
          : <div className="mt-3 flex flex-wrap gap-2">{times.map(s => <button key={s} onClick={() => setSlot(s)} aria-pressed={slot === s} className="rounded-full border px-4 py-2 text-sm" style={slot === s ? btn : card}>{fmtTime(s)}</button>)}</div>}
      </div>}
    </section>}

    {step === 3 && <section>
      <h1 className="font-display text-3xl font-semibold">Seus dados</h1>
      <div className="mt-5 space-y-4">
        <label className="block text-sm">Nome completo<input value={name} onChange={e => setName(e.target.value)} autoComplete="name" className="mt-1 w-full rounded-xl border px-4 py-3 outline-none" style={card} /></label>
        <label className="block text-sm">Telefone / WhatsApp<input value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="(19) 90000-0000" className="mt-1 w-full rounded-xl border px-4 py-3 outline-none" style={card} /></label>
        <label className="block text-sm">Observações (opcional)<textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border px-4 py-3 outline-none" style={card} /></label>
      </div>
    </section>}

    {step === 4 && <section>
      <h1 className="font-display text-3xl font-semibold">Confirme seu agendamento</h1>
      <div className="mt-5 space-y-3 rounded-3xl border p-6 text-sm" style={card}>
        <Line k="Estabelecimento" v={cfg.name} /><Line k="Serviço(s)" v={chosen.map(s => s.name).join(' + ')} /><Line k="Profissional" v={proName ?? ''} />
        <Line k="Data" v={fmtDate(slot!)} /><Line k="Horário" v={fmtTime(slot!)} /><Line k="Duração total" v={duration(totalMin)} />
        {disc && <Line k={`Cupom ${disc.code}`} v={`− ${brl(disc.cents / 100)}`} />}
        <Line k="Valor total" v={brl((totalCents - (disc?.cents ?? 0)) / 100)} bold />
        <div className="flex gap-2 border-t pt-3" style={{ borderColor: t.line }}><input value={coupon} onChange={e => { setCoupon(e.target.value); setDisc(null) }} placeholder="Cupom de desconto" aria-label="Cupom de desconto" className="flex-1 rounded-lg border px-3 py-2" /><button onClick={applyCoupon} disabled={!coupon.trim()} className="rounded-full border px-4 text-sm disabled:opacity-40" style={{ borderColor: t.line }}>Aplicar</button></div>
        {couponMsg && <p role="status" className="text-xs" style={{ color: t.muted }}>{couponMsg}</p>}
        {est.deposit_cents > 0 && <p className="border-t pt-3" style={{ borderColor: t.line, color: t.muted }}>Reserva com sinal de {brl(est.deposit_cents / 100)} via Pix; as instruções aparecem após confirmar.</p>}
      </div>
    </section>}

    {err && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</p>}
    <div className="mt-8 flex items-center justify-between">
      <button onClick={() => { setErr(''); setStep(s => s - 1) }} disabled={step === 0} className="rounded-full border px-5 py-2.5 text-sm disabled:opacity-30" style={{ borderColor: t.line }}>Voltar</button>
      {chosen.length > 0 && <span className="hidden text-sm sm:block" style={{ color: t.muted }}>{duration(totalMin)} · {brl(totalCents / 100)}</span>}
      {step < 4 ? <button onClick={next} disabled={!canNext} className="rounded-full px-6 py-2.5 text-sm font-medium disabled:opacity-40" style={btn}>Continuar</button>
        : <button onClick={submit} disabled={busy} className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium disabled:opacity-60" style={btn}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Confirmar agendamento</button>}
    </div>
  </>)
}
const Line = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => <div className="flex justify-between gap-4"><span className="opacity-60">{k}</span><span className={bold ? 'font-semibold' : 'text-right'}>{v}</span></div>
