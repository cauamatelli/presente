import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Scissors, Sparkles, Brush, ArrowRight, Lock } from 'lucide-react'
import { ESTABLISHMENTS } from '../config/establishments'

const icons = { vcruz: Scissors, franciane: Sparkles, clara: Brush }

export default function Home() {
  return (
    <main className="min-h-screen bg-white">
      <nav className="mx-auto flex max-w-6xl justify-end px-6 pt-5" aria-label="Acesso da equipe">
        <Link to="/funcionarios" className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-4 py-2 text-sm text-neutral-600 transition hover:border-[#B8963E] hover:text-neutral-900"><Lock className="h-3.5 w-3.5" /> Área de funcionários</Link>
      </nav>
      <header className="mx-auto max-w-6xl px-6 pt-14 pb-10 text-center sm:pt-20">
        <div className="mx-auto mb-6 h-px w-16" style={{ background: 'var(--gold)' }} />
        <h1 className="font-display text-5xl font-semibold leading-tight sm:text-7xl">Seu momento de cuidado começa aqui.</h1>
        <p className="mx-auto mt-5 max-w-xl text-neutral-500">Escolha onde quer ser atendido, veja os serviços e reserve seu horário.</p>
      </header>

      <section className="mx-auto grid max-w-6xl gap-6 px-6 pb-20 md:grid-cols-3" aria-label="Estabelecimentos">
        {ESTABLISHMENTS.map((e, i) => {
          const Icon = icons[e.slug]
          return (
            <motion.div key={e.slug} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i, duration: 0.5 }}>
              <Link to={`/${e.slug}`} className="group block overflow-hidden rounded-3xl border transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                style={{ background: e.theme.surface, borderColor: e.theme.line, color: e.theme.ink }}>
                <div className="relative h-64 overflow-hidden" style={{ background: e.gradient }}>
                  {/* TROCAR: foto real do estabelecimento (upload pelo painel, Fase 2) */}
                  <Icon className="absolute -bottom-6 -right-4 h-44 w-44 opacity-20 transition duration-500 group-hover:scale-110" style={{ color: e.theme.accentInk === '#FFFFFF' && e.slug === 'vcruz' ? '#fff' : e.theme.accent }} />
                  <span className="absolute left-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-white/85"><Icon className="h-5 w-5" style={{ color: e.theme.accent }} /></span>
                </div>
                <div className="p-6">
                  <h2 className="font-display text-3xl font-semibold leading-tight">{e.name}</h2>
                  <p className="mt-2 text-sm" style={{ color: e.theme.muted }}>{e.tagline}</p>
                  <span className="mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition group-hover:gap-3"
                    style={{ background: e.theme.accent, color: e.theme.accentInk }}>
                    {e.cta} <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            </motion.div>
          )
        })}
      </section>
      <footer className="pb-12 text-center text-sm text-neutral-500"><Link className="underline" to="/meus-agendamentos">Meus agendamentos</Link> · <Link className="underline" to="/instalar">Instalar aplicativo</Link> · <Link className="underline" to="/funcionarios">Área de funcionários</Link></footer>
    </main>
  )
}
