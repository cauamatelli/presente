import { supabase } from './supabase'

export type Row = Record<string, any>
const db = () => { if (!supabase) throw new Error('supabase_nao_configurado'); return supabase }

export const ERRORS: Record<string, string> = {
  horario_indisponivel: 'Esse horário acabou de ser ocupado. Escolha outro horário.',
  nome_invalido: 'Informe seu nome completo.',
  telefone_invalido: 'Informe um telefone/WhatsApp válido com DDD.',
  servico_invalido: 'Um dos serviços escolhidos não está mais disponível.',
  cupom_invalido: 'Cupom inválido, expirado ou esgotado.',
  data_invalida: 'Escolha uma data válida.',
  atendimento_nao_concluido: 'Você só pode avaliar depois que o atendimento for concluído.',
  ja_avaliado: 'Este atendimento já foi avaliado.',
  agendamento_nao_encontrado: 'Agendamento não encontrado.',
  sem_permissao: 'Você não tem permissão para esta ação.',
  status_invalido: 'Este agendamento não pode mais ser alterado.',
  supabase_nao_configurado: 'O banco de dados ainda não foi configurado (veja o README).',
}
export const errMsg = (e: any) => {
  const m = String(e?.message ?? e)
  const k = Object.keys(ERRORS).find(k => m.includes(k))
  return k ? ERRORS[k] : 'Algo deu errado. Tente novamente.'
}

export async function fetchEstablishment(slug: string): Promise<Row | null> {
  if (!supabase) return null
  const { data } = await supabase.from('establishments').select('*').eq('slug', slug).maybeSingle()
  return data
}
export async function fetchServices(estId: string): Promise<Row[]> {
  const { data, error } = await db().from('services')
    .select('*, category:service_categories(name,sort_order)').eq('establishment_id', estId).eq('is_active', true).order('sort_order')
  if (error) throw error
  return data ?? []
}
export async function fetchProfessionals(estId: string): Promise<Row[]> {
  const { data, error } = await db().from('professionals')
    .select('*, services:professional_services(service_id)').eq('establishment_id', estId).eq('is_active', true)
  if (error) throw error
  return data ?? []
}
export async function fetchBusinessHours(estId: string): Promise<Row[]> {
  const { data } = await db().from('business_hours').select('*').eq('establishment_id', estId)
  return data ?? []
}
export async function fetchSlots(estId: string, serviceIds: string[], date: string, professionalId: string | null, ignoreBooking: string | null = null) {
  const { data, error } = await db().rpc('get_available_slots', { p_est: estId, p_service_ids: serviceIds, p_date: date, p_professional: professionalId, p_ignore_booking: ignoreBooking })
  if (error) throw error
  return (data ?? []) as { slot_start: string; professional_id: string }[]
}
export async function createBooking(a: { est: string; services: string[]; startsAt: string; name: string; phone: string; professional: string | null; notes?: string; coupon?: string }) {
  const { data, error } = await db().rpc('create_booking', {
    p_est: a.est, p_service_ids: a.services, p_starts_at: a.startsAt, p_name: a.name, p_phone: a.phone,
    p_professional: a.professional, p_notes: a.notes ?? null, p_coupon: a.coupon ?? null,
  })
  if (error) throw error
  return data as string
}
export async function lookupBooking(id: string, phone: string): Promise<Row | null> {
  const { data } = await db().rpc('lookup_booking', { p_id: id, p_phone: phone })
  return data ?? null
}

// Reservas feitas neste aparelho (código + telefone), para "Meus agendamentos"
const KEY = 'my_bookings'
export const savedBookings = (): { id: string; phone: string }[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] } }
export const saveBooking = (id: string, phone: string) => { try { localStorage.setItem(KEY, JSON.stringify([{ id, phone }, ...savedBookings()])) } catch { /* modo privado */ } }

export async function validateCoupon(est: string, code: string, totalCents: number): Promise<{ valid: boolean; discount_cents?: number; code?: string }> {
  const { data, error } = await db().rpc('validate_coupon', { p_est: est, p_code: code, p_total_cents: totalCents })
  if (error) throw error
  return data
}
export async function joinWaitlist(a: { est: string; services: string[]; date: string; name: string; phone: string }) {
  const { error } = await db().rpc('join_waitlist', { p_est: a.est, p_service_ids: a.services, p_date: a.date, p_name: a.name, p_phone: a.phone })
  if (error) throw error
}
export async function submitReview(id: string, phone: string, rating: number, comment: string) {
  const { error } = await db().rpc('submit_review', { p_booking: id, p_phone: phone, p_rating: rating, p_comment: comment })
  if (error) throw error
}
export async function fetchReviews(estId: string): Promise<Row[]> {
  const { data } = await db().from('reviews').select('rating,comment,customer_name,created_at').eq('establishment_id', estId).order('created_at', { ascending: false }).limit(20)
  return data ?? []
}
export async function fetchGallery(estId: string): Promise<Row[]> {
  const { data } = await db().from('gallery_items').select('*').eq('establishment_id', estId).order('sort_order')
  return data ?? []
}
