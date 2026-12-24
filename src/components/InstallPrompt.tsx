import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, X } from 'lucide-react'
import { useInstall } from '../hooks/useInstall'

const KEY = 'install_dismissed_at'
const recentlyDismissed = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 7 * 864e5 } catch { return false } }

export default function InstallPrompt() {
  const { canInstall, install, ios, standalone } = useInstall()
  const [hidden, setHidden] = useState(recentlyDismissed)
  if (standalone || hidden || (!canInstall && !ios)) return null
  const close = () => { setHidden(true); try { localStorage.setItem(KEY, String(Date.now())) } catch { /* ignore */ } }
  return (
    <div role="dialog" aria-label="Instalar aplicativo" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border bg-white p-4 shadow-xl">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: 'var(--gold)' }}><Download className="h-5 w-5" /></span>
      <p className="flex-1 text-sm"><b>Instale o app</b><br /><span className="text-neutral-500">{canInstall ? 'Agende mais rápido, direto da tela inicial.' : 'No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”.'}</span></p>
      {canInstall ? <button onClick={install} className="rounded-full bg-neutral-900 px-4 py-2 text-sm text-white">Instalar</button> : <Link to="/instalar" className="text-sm underline">Ver como</Link>}
      <button onClick={close} aria-label="Fechar" className="p-1 text-neutral-400"><X className="h-4 w-4" /></button>
    </div>)
}
