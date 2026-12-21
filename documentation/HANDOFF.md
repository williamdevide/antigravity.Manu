# HANDOFF — SIG-Manu v2.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Versão:** `2.0.0` (migração estrutural Firebase → Supabase concluída no código; fallback local ativo enquanto `.env` não possuir credenciais Supabase).
- **Frontend:** React 19 + Vite 8 + Tailwind CSS 3.4 + `@supabase/supabase-js` (`npx vite build` e `tsc --noEmit` passando com código 0).
- **Backend:** Express + Nodemailer (`npm run build` passando com código 0) com rotas `/api/health`, `/api/notify/ticket-opened` e `/api/notify/ticket-completed`.
- **Conformidade SENAI:** `documentation/senai/PSI.pdf` e `IAG.pdf` presentes; zero e-mails pessoais ou segredos hardcoded no código; `.env` ignorado no Git.

## 2. O Que Foi Concluído Nesta Sessão
- Schema relacional completo em `supabase/migrations/001_initial_schema.sql` (tabelas, triggers de numeração `FR.7.94-36/YYYY-NNNN`, `work_logs` com coluna gerada `horas_trabalhadas`, views de BI/HHT, bucket `os-photos`, RLS, RPC pública `get_public_os_status` e Realtime) + `supabase/seed.sql`.
- Página pública mobile-first de abertura via QR Code (`PublicQRForm.tsx`), sem login, exigindo Nome/NIF/E-mail, categoria (`PREDIAL` | `EQUIPAMENTO` com patrimônio opcional | `UNIDADE_MOVEL`) e 1+ fotos obrigatórias comprimidas no browser (`imageCompress.ts`).
- Fluxo dos 4 perfis (`supervisor`, `auxiliar`, `gestao`, `solicitante`): triagem com etiquetas de urgência, designação múltipla, apontamento manual de HHT (Data, Início e Término), fotos de conclusão e aprovação final disparando avisos in-app e e-mail.
- Painel Analítico (`AnalyticsDashboard.tsx`): KPIs, HHT total, MTTR, estado das OS, categorias, ranking de HHT por auxiliar, ranking por ambiente/unidade móvel e exportação CSV.
- Notificações in-app no `Navbar.tsx` e gestão de Unidades Móveis no `RoomQRManager.tsx`.

## 3. Decisões Técnicas & Arquivos Principais
- `frontend/src/services/maintenanceService.ts` unifica modo Supabase real e modo demonstração local (`localStorage` + `BroadcastChannel`).
- `frontend/src/services/supabaseClient.ts` ativa o cliente apenas quando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` são válidas.
- Legados removidos: `firebase.ts`, `ticketService.ts`, `NewTicketModal.tsx` e pacote `firebase`.
- Nota de ambiente: `frontend/node_modules/@typescript/typescript-win32-x64/lib/tsc.exe` retornou `EPERM` no drive removível; typecheck validado via `node ..\backend\node_modules\typescript\bin\tsc -p tsconfig.app.json --noEmit`.

## 4. Próximos Passos Imediatos
1. Criar o projeto no Supabase, executar `supabase/migrations/001_initial_schema.sql` e `supabase/seed.sql`.
2. Preencher `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e variáveis `SMTP_*` no `.env` (baseado em `.env.example`).
3. Cadastrar usuários reais da Supervisão, Auxiliares e Gestão no Supabase Auth e vincular em `public.profiles`.
4. Testar em produção com etiquetas físicas QR Code impressas nos ambientes e Unidades Móveis.
