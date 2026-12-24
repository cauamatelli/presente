import { Link } from 'react-router-dom'
import { ArrowLeft, Download, Share, MoreVertical } from 'lucide-react'
import { useInstall } from '../hooks/useInstall'

export default function InstallPage() {
  const { canInstall, install, ios, standalone } = useInstall()
  return (
    <main className="mx-auto min-h-screen max-w-xl px-6 py-10">
      <Link to="/" className="flex items-center gap-2 text-sm text-neutral-500"><ArrowLeft className="h-4 w-4" /> Início</Link>
      <h1 className="mt-6 font-display text-4xl font-semibold">Instalar o aplicativo</h1>
      <p className="mt-2 text-neutral-500">Abra em tela cheia, com ícone na tela inicial e acesso rápido aos seus agendamentos.</p>
      {standalone && <p className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">O aplicativo já está instalado neste aparelho.</p>}
      {canInstall && <button onClick={install} className="mt-6 inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-3 text-white"><Download className="h-4 w-4" /> Instalar agora</button>}
      <ol className="mt-8 space-y-4 text-sm">
        <li className="rounded-2xl border p-5"><b>iPhone / iPad (Safari)</b><p className="mt-1 text-neutral-600">Toque em <Share className="inline h-4 w-4" /> Compartilhar → “Adicionar à Tela de Início” → Adicionar.{ios ? '' : ' Precisa ser o Safari.'}</p></li>
        <li className="rounded-2xl border p-5"><b>Android (Chrome)</b><p className="mt-1 text-neutral-600">Toque no botão “Instalar” acima ou em <MoreVertical className="inline h-4 w-4" /> Menu → “Instalar app” / “Adicionar à tela inicial”.</p></li>
        <li className="rounded-2xl border p-5"><b>Computador (Chrome ou Edge)</b><p className="mt-1 text-neutral-600">Clique no ícone de instalação na barra de endereço.</p></li>
      </ol>
      {!canInstall && !standalone && <p className="mt-6 text-xs text-neutral-400">Se o botão não aparece, seu navegador não oferece instalação neste momento; use as instruções acima.</p>}
    </main>)
}
