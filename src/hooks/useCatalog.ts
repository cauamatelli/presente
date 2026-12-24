import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Category, Establishment } from '../config/establishments'

type Row = { name: string; description: string | null; duration_minutes: number; price_cents: number; price_is_from: boolean; is_combo: boolean; duration_is_sum: boolean; category: { name: string; sort_order: number } | null; sort_order: number }

/** Lê o catálogo do Supabase (editável pelo admin). Sem Supabase configurado, usa o catálogo local. */
export function useCatalog(est: Establishment) {
  const [categories, setCategories] = useState<Category[]>(est.categories)
  const [source, setSource] = useState<'local' | 'supabase'>('local')

  useEffect(() => {
    if (!supabase) return
    let cancelled = false
    ;(async () => {
      const { data: e } = await supabase.from('establishments').select('id').eq('slug', est.slug).maybeSingle()
      if (!e) return
      const { data } = await supabase.from('services')
        .select('name,description,duration_minutes,price_cents,price_is_from,is_combo,duration_is_sum,sort_order,category:service_categories(name,sort_order)')
        .eq('establishment_id', e.id).eq('is_active', true)
      if (cancelled || !data || data.length === 0) return
      const map = new Map<string, { order: number; items: Row[] }>()
      for (const r of data as unknown as Row[]) {
        const n = r.category?.name ?? 'Serviços'
        if (!map.has(n)) map.set(n, { order: r.category?.sort_order ?? 99, items: [] })
        map.get(n)!.items.push(r)
      }
      setCategories([...map.entries()].sort((a, b) => a[1].order - b[1].order).map(([name, v]) => ({
        name,
        services: v.items.sort((a, b) => a.sort_order - b.sort_order).map(r => ({
          name: r.name, min: r.duration_minutes, price: r.price_cents / 100,
          from: r.price_is_from, combo: r.is_combo, sum: r.duration_is_sum, desc: r.description ?? undefined,
        })),
      })))
      setSource('supabase')
    })()
    return () => { cancelled = true }
  }, [est.slug])

  return { categories, source }
}
