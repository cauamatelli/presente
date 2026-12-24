export const TZ = 'America/Sao_Paulo'
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, ...o })
export const fmtTime = (iso: string) => f({ hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
export const fmtDate = (iso: string) => f({ weekday: 'long', day: '2-digit', month: 'long' }).format(new Date(iso))
export const fmtShort = (iso: string) => f({ weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(iso))
/** "YYYY-MM-DD" no fuso de Brasília */
export const dateKey = (d: Date | string) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(typeof d === 'string' ? new Date(d) : d)
export const todayKey = () => dateKey(new Date())
/** Brasília não tem horário de verão desde 2019: UTC-3 fixo */
export const dayStart = (key: string) => new Date(`${key}T00:00:00-03:00`)
export const addDays = (key: string, n: number) => dateKey(new Date(dayStart(key).getTime() + n * 86400000 + 12 * 3600000))
export const inputToIso = (v: string) => new Date(`${v}:00-03:00`).toISOString()
