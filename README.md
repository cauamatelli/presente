# Plataforma de Beleza — Fases 1, 2 e 3 (completo)

## Rodar o site
```bash
npm install
cp .env.example .env     # opcional na Fase 1
npm run dev
```
Sem Supabase configurado, o site usa o catálogo local (`src/config/catalog.json`). Com Supabase, lê os serviços do banco.

## Configurar o Supabase
1. Crie um projeto em supabase.com.
2. No SQL Editor, rode **na ordem**: `migrations/001` → `002` → `003` → `004` → `005` → `006` → `seed.sql` → `seed_services.sql` → `seed_phase2.sql`.
   (Já rodou as fases anteriores? Rode só o que faltar: `005`/`seed_phase2.sql` (Fase 2) e `006` (Fase 3).)
3. Copie *Project URL* e a chave **anon** para `.env`. **Nunca** use a `service_role` no frontend.
4. Crie os admins: em Authentication > Users crie o usuário e vincule:
   ```sql
   insert into admin_members (user_id, establishment_id)
   select '<UUID_DO_USUARIO>', id from establishments where slug = 'vcruz';
   ```
   Cada admin só enxerga o estabelecimento vinculado (RLS).

## Agendamento (cliente)
`/<slug>/agendar` (vcruz, franciane, clara): serviços → profissional → data/horário → dados → confirmação.
Os horários e a reserva são calculados e validados no servidor (`get_available_slots`, `create_booking`).
Clientes consultam reservas em `/meus-agendamentos` (neste aparelho, por código + telefone). Não existe botão de cancelar para o cliente.

## Painel admin
`/admin` (login com e-mail e senha do Supabase Auth). Abas: Painel, Agenda (dia/semana/mês), Serviços, Profissionais, Horários (funcionamento, pausas, folgas, bloqueios), Clientes, Ajustes (WhatsApp, endereço, Pix, sinal).
Atenção: Authentication > Providers > Email: desative "Allow new users to sign up" para ninguém criar conta sozinho.

## Testes do banco (requer Postgres local)
`bash supabase/tests/run_tests.sh` e `bash supabase/tests/concurrency.sh`
Cobrem: duração real, bloqueio de intervalo, horário ocupado/fora do expediente, isolamento entre empresas, anônimo sem acesso, cancelamento só por admin com auditoria, sinal Pix "aguardando", reserva simultânea.

## Fase 3 — o que tem
- **Cupons** (% ou R$, limite de usos, validade): o desconto é calculado e validado no servidor.
- **Lista de espera**: o cliente entra quando o dia está lotado; o admin avisa pelo WhatsApp.
- **Avaliações**: só depois de "Concluído", uma por atendimento, com código + telefone. Aparecem na página pública (admin pode ocultar).
- **Favoritos** (neste aparelho), **busca rápida**, **galeria** (upload pelo painel), **relatório** de serviços mais procurados.
- **Reagendar** e **agendamento manual** pelo admin (mesmas regras de horário e proteção contra conflito).
- **Lembretes**: criados ao confirmar (24 h antes). O envio é MANUAL pelo WhatsApp; não há envio automático.
- **Pagamentos**: Pix manual com confirmação pelo admin. Estrutura de gateway em `src/services/payments.ts` e colunas `payments.provider/provider_payload/gateway_ref`.
- **PWA**: `manifest.webmanifest`, `sw.js`, ícones (inclui maskable), banner de instalação (Android/desktop) e orientação para iPhone em `/instalar`. O service worker nunca faz cache do Supabase nem de `/admin`.

## Publicar (Vercel ou Netlify)
1. Suba o projeto (GitHub) e conecte na Vercel/Netlify. Build: `npm run build`, saída: `dist`.
2. Variáveis de ambiente: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (somente a chave anon).
3. Supabase > Authentication > URL Configuration: coloque o domínio publicado em Site URL.
4. `vercel.json` e `public/_redirects` já tratam as rotas do site e os cabeçalhos de segurança. PWA exige HTTPS (já vem na Vercel/Netlify).
5. Antes de publicar: `npm run build && npm run check:secrets`.

## Checklist de segurança
- Só a chave **anon** no frontend; `check:secrets` confere o código e o build.
- RLS ativo em todas as tabelas; o público só lê catálogo, profissionais ativos, galeria e avaliações visíveis.
- Desative o cadastro livre de usuários no Supabase (só admins criados por você).
- Cliente não tem UPDATE/DELETE em agendamentos; cancelar é só pelo admin e fica no histórico.
- Considere ativar CAPTCHA/limite de requisições no Supabase Auth e acompanhar abusos na lista de espera e nos cupons (o código do cupom pode ser testado por tentativa e erro).
- Faça backup periódico do banco (Supabase > Database > Backups).

## Alterou preços em src/config/catalog.json?
`npm run seed:gen` regenera `supabase/seed_services.sql`.

## Pendências a preencher
- VCRUZ: WhatsApp, endereço, horários, redes sociais, profissionais.
- Franciane/Clara: endereço, horários, profissionais.
- Clara: chave Pix (cadastrada pelo admin) e conferir o Instagram `@clarabeutyy`.
- Fotos reais (hoje há fundos em degradê no lugar das imagens).

## Fases
1: visual + banco · 2: agendamentos + painel admin · 3: extras, PWA, pagamentos/lembretes (estrutura), segurança e publicação
