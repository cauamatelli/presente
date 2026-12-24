import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clock, Instagram, MapPin, MessageCircle, Search, Phone, ShieldAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { fetchEstablishment, fetchGallery, fetchProfessionals, fetchReviews, Row } from '../lib/api'
import { getEstablishment } from '../config/establishments'
import { useCatalog } from '../hooks/useCatalog'
import { brl, duration, waLink } from '../lib/format'

export default function EstablishmentPage() {
  const { slug } = useParams()
  const est = getEstablishment(slug)
  if (!est) return <main className="grid min-h-screen place-items-center"><Link to="/" className="underline">Página não encontrada. Voltar ao início</Link></main>
  return <Inner est={est} />
}

function Inner({ est }: { est: NonNullable<ReturnType<typeof getEstablishment>> }) {
  const t = est.theme
  const { categories } = useCatalog(est)
  const [q, setQ] = useState('')
  const [db, setDb] = useState<Row | null>(null)
  const [pros, setPros] = useState<Row[]>([])
  const [gallery, setGallery] = useState<Row[]>([])
  const [reviews, setReviews] = useState<Row[]>([])
  useEffect(() => { fetchEstablishment(est.slug).then(e => { setDb(e); if (e) { fetchProfessionals(e.id).then(setPros); fetchGallery(e.id).then(setGallery); fetchReviews(e.id).then(setReviews) } }).catch(() => {}) }, [est.slug])
  const whatsapp: string | null = db?.phone_whatsapp ?? est.whatsapp
  const address: string | null = db?.address ?? est.address
  const instagram: string | null = db?.instagram ?? est.instagram
  const filtered = useMemo(() => categories
    .map(c => ({ ...c, services: c.services.filter(s => s.name.toLowerCase().includes(q.toLowerCase())) }))
    .filter(c => c.services.length), [categories, q])
  const btn = { background: t.accent, color: t.accentInk }

  return (
    <div style={{ background: t.bg, color: t.ink }} className="min-h-screen">
      <header className="sticky top-0 z-20 border-b backdrop-blur" style={{ borderColor: t.line, background: t.bg + 'EE' }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 text-sm" style={{ color: t.muted }}><ArrowLeft className="h-4 w-4" /> Início</Link>
          <span className="font-display text-xl font-semibold">{est.short}</span>
          <Link to={`/${est.slug}/agendar`} className="rounded-full px-4 py-2 text-sm font-medium" style={btn}>Agendar</Link>
        </div>
      </header>

      <section className="relative" style={{ background: est.gradient }}>
        <div className="mx-auto max-w-5xl px-6 py-20 sm:py-28">
          <h1 className="font-display text-5xl font-semibold leading-tight sm:text-6xl" style={{ color: est.slug === 'vcruz' ? '#fff' : t.ink }}>{est.name}</h1>
          <p className="mt-4 max-w-lg text-lg" style={{ color: est.slug === 'vcruz' ? '#eee' : t.ink }}>{est.tagline}</p>
          <Link to={`/${est.slug}/agendar`} className="mt-8 inline-block rounded-full px-7 py-3 font-medium shadow" style={btn}>Agendar horário</Link>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-6 py-14">
        <p className="max-w-2xl text-lg" style={{ color: t.muted }}>{est.about}</p>

        {est.promo && (
          <div className="mt-10 rounded-3xl p-8 text-center" style={btn}>
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">{est.promo}</h2>
            <p className="mt-2 opacity-90">Confira os combos de fim de ano abaixo.</p>
          </div>
        )}

        <div className="mt-14 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-4xl font-semibold">Serviços e preços</h2>
          <label className="flex items-center gap-2 rounded-full border px-4 py-2" style={{ borderColor: t.line, background: t.surface }}>
            <Search className="h-4 w-4" style={{ color: t.muted }} />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar serviço" aria-label="Buscar serviço" className="bg-transparent text-sm outline-none" />
          </label>
        </div>

        {filtered.length === 0 && <p className="mt-8" style={{ color: t.muted }}>Nenhum serviço encontrado para “{q}”.</p>}
        {filtered.map(c => (
          <section key={c.name} className="mt-10">
            <h3 className="font-display text-2xl font-semibold" style={{ color: t.accent }}>{c.name}</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {c.services.map(s => (
                <li key={s.name} className="rounded-2xl border p-5" style={{ background: t.surface, borderColor: t.line }}>
                  <div className="flex items-start justify-between gap-4">
                    <h4 className="font-medium">{s.name}</h4>
                    <span className="whitespace-nowrap font-semibold">{s.from && <span className="mr-1 text-xs font-normal" style={{ color: t.muted }}>a partir de</span>}{brl(s.price)}</span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-sm" style={{ color: t.muted }}>
                    <Clock className="h-3.5 w-3.5" /> {s.sum ? 'Soma dos procedimentos: ' : s.combo ? 'Inicialmente ' : ''}{duration(s.min)}
                  </p>
                  {(s.desc || s.note) && <p className="mt-2 text-sm" style={{ color: t.muted }}>{s.desc ?? s.note}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}

        {gallery.length > 0 && (
          <section className="mt-14"><h2 className="font-display text-3xl font-semibold">Galeria</h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{gallery.map(g => <li key={g.id} className="overflow-hidden rounded-2xl"><img src={g.image_url} alt={g.caption ?? 'Foto de trabalho realizado'} loading="lazy" className="aspect-square w-full object-cover" /></li>)}</ul></section>)}

        {pros.length > 0 && (
          <section className="mt-14"><h2 className="font-display text-3xl font-semibold">Profissionais</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-3">{pros.map(p => <li key={p.id} className="rounded-2xl border p-5" style={{ background: t.surface, borderColor: t.line }}><b>{p.name}</b>{p.bio && <p className="mt-1 text-sm" style={{ color: t.muted }}>{p.bio}</p>}</li>)}</ul></section>)}

        {reviews.length > 0 && (
          <section className="mt-14"><h2 className="font-display text-3xl font-semibold">Avaliações <span className="text-lg" style={{ color: t.muted }}>★ {(reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1)} ({reviews.length})</span></h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">{reviews.slice(0, 6).map((r, i) => <li key={i} className="rounded-2xl border p-5 text-sm" style={{ background: t.surface, borderColor: t.line }}><div style={{ color: t.accent }} aria-label={`${r.rating} de 5`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>{r.comment && <p className="mt-1">{r.comment}</p>}<p className="mt-2" style={{ color: t.muted }}>{r.customer_name}</p></li>)}</ul></section>)}

        {est.policies && (
          <section className="mt-14 rounded-3xl border p-7" style={{ background: t.surface, borderColor: t.line }}>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><ShieldAlert className="h-5 w-5" style={{ color: t.accent }} /> Informações de agendamento</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm" style={{ color: t.muted }}>{est.policies.map(p => <li key={p}>{p}</li>)}</ul>
          </section>
        )}

        <section className="mt-14 rounded-3xl border p-7" style={{ background: t.surface, borderColor: t.line }}>
          <h2 className="font-display text-2xl font-semibold">Contato e localização</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {whatsapp
              ? <li className="flex items-center gap-2"><Phone className="h-4 w-4" style={{ color: t.accent }} />{whatsapp.replace(/^55(\d{2})(\d{5})(\d{4})$/, '+55 ($1) $2-$3')}</li>
              : <li style={{ color: t.muted }}>WhatsApp: a ser informado pelo estabelecimento.</li>}
            <li className="flex items-center gap-2" style={address ? undefined : { color: t.muted }}><MapPin className="h-4 w-4" style={{ color: t.accent }} />{address ?? 'Endereço a ser informado pelo estabelecimento.'}</li>
            {instagram && <li><a className="flex items-center gap-2 underline" href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer"><Instagram className="h-4 w-4" style={{ color: t.accent }} />@{instagram}</a></li>}
          </ul>
        </section>
      </main>

      {whatsapp && (
        <a href={waLink(whatsapp, `Olá! Gostaria de falar com a ${est.name}.`)} target="_blank" rel="noreferrer" aria-label="Falar pelo WhatsApp"
          className="fixed bottom-5 right-5 grid h-14 w-14 place-items-center rounded-full shadow-lg" style={btn}>
          <MessageCircle className="h-6 w-6" />
        </a>
      )}
    </div>
  )
}
