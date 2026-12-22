# HANDOFF — SIG-Manut v3.0.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Marca / Versão:** **SIG-Manut `v3.0.0`** — *Sistema Interno de Gestão - Manutenção* (logo Mamute em perfil).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`), 11 tabelas Realtime + novas `push_subscriptions`, `system_push_config` (chaves VAPID privadas com RLS fechado) e `email_dispatch_logs`.
- **Vercel:** `https://sig-manu-senai-ourinhos.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v3.0.0`).

## 2. Novidades v3.0.0
- **Identidade & Splash:** Logo Mamute (`MamutLogo.tsx` + ícones PWA em `frontend/public/icons/`), `SplashScreen.tsx` (logo, nome/versão, SENAI Ourinhos `7.94`, barra de carregamento e usuário logado) e Login em 2 colunas (`wdk-psicologia-marketing`).
- **Fluxo Direto Oficial (`OfficialExecutionView.tsx`):** cronômetro real ao iniciar (`execucao_iniciada_em`), pausar contabilizando HHT, finalizar exigindo foto + descrição voltando à lista principal, e reabrir para continuar.
- **Fluxo Supervisor (`TicketDetailModal.tsx`):** stepper visual de 3 etapas (**Triagem → Execução → Aprovação Antes × Depois**).
- **Sidebar com Sub-menus (`Sidebar.tsx`):** 5 áreas expansíveis (**Manutenção**, **Limpeza**, **Relatórios & BI**, **QR Codes**, **Cadastros & Sistema**).
- **Limpeza:** escolha direta entre **Atendimento de Limpeza** e **Abrir O.S. Manutenção** (dados pré-preenchidos).
- **PWA + Web Push + E-mail:** `manifest.webmanifest`, `sw.js`, prompt de instalação no celular, som/vibração/piscar título, `usePushNotifications.ts` + código-fonte das Edge Functions em `supabase/functions/` (`send-web-push` e `send-os-email`).

## 3. Usuários Ativos (senha temporária `123`)
- `admin`: William (`williamdevide@gmail.com`, NIF `10001`)
- `gestao`: Wilson, Rodrigo, Aristóteles, Samuel, Thiago Rosa (`NIF 30001–30005`)
- `supervisor`: Luis André (`luis.andre@sp.senai.br`, NIF `10002`)
- `auxiliar` (Oficial): Bryan, Igor (`NIF 20001–20002`)
- `limpeza`: Rosi, Ana (`NIF 40001–40002`)

## 4. Próximos Passos / Pendências Externas
1. Publicar as Edge Functions `supabase/functions/send-web-push` e `supabase/functions/send-os-email` no Supabase (`supabase login && supabase functions deploy ... --no-verify-jwt --project-ref hrwsgtvsscovlaqeouee`) — o deploy via MCP retornou erro Zod local no adaptador de array de arquivos.
2. Configurar `RESEND_API_KEY` (ou `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) e `EMAIL_FROM` nos Secrets da Edge Function `send-os-email` no painel do Supabase para disparo real de e-mails.
3. Trocar as senhas temporárias (`123`) no primeiro uso.
