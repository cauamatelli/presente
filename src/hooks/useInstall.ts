import { useEffect, useState } from 'react'

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
export function useInstall() {
  const [evt, setEvt] = useState<BIPEvent | null>(null)
  const standalone = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true)
  const ios = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)
  const [installed, setInstalled] = useState(false)
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent) }
    const done = () => { setInstalled(true); setEvt(null) }
    window.addEventListener('beforeinstallprompt', on); window.addEventListener('appinstalled', done)
    return () => { window.removeEventListener('beforeinstallprompt', on); window.removeEventListener('appinstalled', done) }
  }, [])
  const install = async () => { if (!evt) return; await evt.prompt(); await evt.userChoice; setEvt(null) }
  return { canInstall: !!evt, install, ios, standalone: standalone || installed }
}
