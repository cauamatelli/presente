import catalog from './catalog.json'

export type Service = { name: string; min: number; price: number; from?: boolean; combo?: boolean; sum?: boolean; desc?: string; note?: string }
export type Category = { name: string; services: Service[] }
export type Theme = { bg: string; surface: string; ink: string; muted: string; accent: string; accentInk: string; line: string }

export type Establishment = {
  slug: 'vcruz' | 'franciane' | 'clara'
  name: string; short: string; tagline: string; about: string; cta: string
  theme: Theme
  whatsapp: string | null      // dígitos com DDI. null = pendente de preenchimento
  instagram: string | null
  address: string | null       // PENDENTE: preencher no painel (Fase 2)
  hours: string | null
  gradient: string
  promo?: string
  policies?: string[]
  categories: Category[]
}

const cat = catalog as Record<string, { categories: Category[] }>

export const ESTABLISHMENTS: Establishment[] = [
  {
    slug: 'vcruz', name: 'Barbearia VCRUZ', short: 'VCRUZ', cta: 'Conhecer barbearia',
    tagline: 'Estilo e precisão em cada detalhe.',
    about: 'Cortes, barba e tratamentos capilares com acabamento impecável, do clássico ao moderno.',
    theme: { bg: '#F2F2F2', surface: '#FFFFFF', ink: '#121212', muted: '#6B6B6B', accent: '#1A1A1A', accentInk: '#FFFFFF', line: '#D9D9D9' },
    whatsapp: null, instagram: null, address: null, hours: null,
    gradient: 'linear-gradient(135deg,#2B2B2B 0%,#6B6B6B 55%,#D9D9D9 100%)',
    categories: cat.vcruz.categories,
  },
  {
    slug: 'franciane', name: 'Centro de Beleza Franciane Andrade', short: 'Franciane Andrade', cta: 'Conhecer salão',
    tagline: 'Cuidado delicado para realçar sua beleza.',
    about: 'Cabelo e maquiagem em um espaço aconchegante, com atenção a cada cliente.',
    theme: { bg: '#F6EFE3', surface: '#FFFBF4', ink: '#3E2C1C', muted: '#8A735C', accent: '#7A5232', accentInk: '#FFFBF4', line: '#E3D3BC' },
    whatsapp: '5519981178104', instagram: null, address: null, hours: null,
    gradient: 'linear-gradient(135deg,#C9A57B 0%,#E6D2B0 55%,#F6EFE3 100%)',
    promo: 'FIM DE ANO — GARANTA JÁ O SEU HORÁRIO!',
    categories: cat.franciane.categories,
  },
  {
    slug: 'clara', name: 'Clara Cruz Makeup', short: 'Clara Cruz', cta: 'Conhecer estúdio',
    tagline: 'Maquiagem profissional para cada momento.',
    about: 'Maquiagem social, blindada e natural beauty, com acabamento feito para durar e para fotografar bem.',
    theme: { bg: '#FFF5F8', surface: '#FFFFFF', ink: '#4A2634', muted: '#A06B7D', accent: '#D9708F', accentInk: '#FFFFFF', line: '#F6D5DF' },
    whatsapp: '5519983420949', instagram: 'clarabeutyy', address: null, hours: null,
    gradient: 'linear-gradient(135deg,#F7B6C8 0%,#FBDDE6 55%,#FFFFFF 100%)',
    policies: [
      'Reserva do horário: R$ 50,00 antecipados via Pix ou transferência. O restante é pago no dia do atendimento.',
      'Tolerância de até 20 minutos para atrasos não avisados.',
      'Atrasos acima de 25 minutos podem resultar na perda do horário, sem reembolso.',
      'Cancelamentos e alterações: avisar com no mínimo 72 horas de antecedência.',
      'Cancelamentos com menos de 72 horas não são reembolsáveis e podem exigir novo pagamento para reagendar.',
    ],
    categories: cat.clara.categories,
  },
]

export const getEstablishment = (slug?: string) => ESTABLISHMENTS.find(e => e.slug === slug)
