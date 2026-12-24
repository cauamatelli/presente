/**
 * Estrutura para pagamentos. Hoje só existe o provedor 'pix_manual':
 * o cliente paga por Pix e o ADMIN confirma o recebimento (nunca é marcado como pago automaticamente).
 *
 * Para integrar um gateway (Mercado Pago, Asaas, Stripe...):
 *  1. Crie uma Supabase Edge Function que gera a cobrança e grava payments.provider / provider_payload / gateway_ref.
 *  2. Crie uma Edge Function de webhook que VALIDA a assinatura do gateway e só então muda payments.status para 'confirmado'.
 *  3. Chaves privadas ficam nos Secrets da Edge Function, nunca no frontend.
 */
export type PaymentProviderId = 'pix_manual' | 'mercado_pago' | 'asaas' | 'stripe'
export interface PaymentInstructions { provider: PaymentProviderId; title: string; lines: string[] }

export function pixManualInstructions(amountBRL: string, pixKey: string | null): PaymentInstructions {
  return {
    provider: 'pix_manual', title: `Sinal de ${amountBRL} via Pix`,
    lines: [pixKey ? `Chave Pix: ${pixKey}` : 'A chave Pix será informada pelo estabelecimento no WhatsApp.', 'O horário só é garantido após o estabelecimento confirmar o recebimento.'],
  }
}
