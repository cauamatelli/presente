import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Brush, Lock, Scissors, Sparkles } from 'lucide-react'
import { ESTABLISHMENTS } from '../config/establishments'

const icons = { vcruz: Scissors, franciane: Sparkles, clara: Brush }
const labels = { vcruz: 'Barbearia', franciane: 'Salão', clara: 'Maquiagem' }

export default function StaffArea() {
  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto max-w-5xl px-6 pt-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-neutral-500"><ArrowLeft className="h-4 w-4" /> Voltar ao início</Link>
      </div>
      <header className="mx-auto max-w-3xl px-6 pb-10 pt-10 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full" style={{ background: 'var(--gold)' }}><Lock className="h-5 w-5 text-white" /></span>
        <h1 className="mt-5 font-display text-5xl font-semibold">Área de funcionários</h1>
        <p className="mt-3 text-neutral-500">Escolha o seu estabelecimento para entrar no painel.</p>
      </header>

      <section className="mx-auto grid max-w-5xl gap-5 px-6 pb-16 md:grid-cols-3" aria-label="Escolha o estabelecimento">
        {ESTABLISHMENTS.map((e, i) => {
          const Icon = icons[e.slug]
          return (
            <motion.div key={e.slug} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i, duration: 0.4 }}>
              <Link to={`/admin?est=${e.slug}`} className="group block rounded-3xl border p-6 transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                style={{ background: e.theme.surface, borderColor: e.theme.line, color: e.theme.ink }}>
                <span className="grid h-12 w-12 place-items-center rounded-full" style={{ background: e.theme.accent }}><Icon className="h-5 w-5" style={{ color: e.theme.accentInk }} /></span>
                <p className="mt-5 text-xs uppercase tracking-widest" style={{ color: e.theme.muted }}>{labels[e.slug]}</p>
                <h2 className="mt-1 font-display text-2xl font-semibold leading-tight">{e.name}</h2>
                <span className="mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition group-hover:gap-3" style={{ background: e.theme.accent, color: e.theme.accentInk }}>
                  Entrar <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </motion.div>)
        })}
      </section>
      <p className="px-6 pb-10 text-center text-xs text-neutral-400">Acesso restrito à equipe. Para agendar um horário, volte ao início.</p>
    </main>)
}
