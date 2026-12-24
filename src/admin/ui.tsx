import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
export const inp = 'rounded-lg border bg-white px-3 py-2 text-sm'
export const btnDark = 'rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50'
export const btnLine = 'rounded-full border px-3 py-1.5 text-xs'
export const Card = ({ title, children }: { title?: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border bg-white p-5">{title && <h2 className="mb-3 font-medium">{title}</h2>}{children}</section>)
/** Recarrega a tela quando qualquer agendamento deste estabelecimento mudar (Supabase Realtime; respeita o RLS) */
export function useRealtime(estId: string, cb: () => void) {
  useEffect(() => {
    if (!supabase) return
    const ch = supabase.channel('bk-' + estId + Math.random()).on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: `establishment_id=eq.${estId}` }, cb).subscribe()
    return () => { supabase!.removeChannel(ch) }
  }, [estId])
}
export const db = supabase!
export const WEEK = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
