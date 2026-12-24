export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const duration = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}
export const waLink = (phone: string, text?: string) =>
  `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`
export const brFone = (p: string) => { const d = p.replace(/\D/g, ''); return d.length <= 11 ? '55' + d : d }
export const STATUS: Record<string, string> = {
  pendente: 'Pendente', confirmado: 'Confirmado', em_atendimento: 'Em atendimento',
  concluido: 'Concluído', cancelado: 'Cancelado', nao_compareceu: 'Não compareceu',
}
