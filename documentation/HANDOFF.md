# HANDOFF — SIG-Manut v3.2.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Marca / Versão:** **SIG-Manut `v3.2.0`** (*Sistema Interno de Gestão - Manutenção*, logo Mamute em perfil).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`).
- **Vercel:** `https://sig-manu-senai-ourinhos.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (branch atual: `main`; pronto para commit da `v3.2.0`, excluindo `media/`).
- **Edge Functions:** `send-web-push` e `send-os-email` (re-implantar versões atualizadas).

## 2. Novidades da Release `v3.2.0`
- **Coleta de Resíduos (`009_waste_collection.sql`):**
  - Tabela `public.waste_types` (10 tipos seed, `perigoso`, cor, ordem, Realtime), RLS segregado (`anon` sem `current_user_role()`).
  - `service_orders.residuos_tipos text[]` + GIN, CHECKs (`COLETA_RESIDUOS` / `COLETA`), `descricao DEFAULT ''`, RPC `create_public_service_order` (drop 17 params → 18 params) e view `vw_residuos_por_tipo` (`security_invoker = true`).
  - Frontend: `WasteDashboard.tsx` (`residuos_dash`), `WasteTypesCrud.tsx` (`residuos_tipos`), fluxo QR/Execução (`relatoOpcional`, foto obrigatória), Kanban/Analytics/Relatórios/Shell e `send-os-email/index.ts` (`escapeHtml`).
- **Modo Apresentação (`010_demo_presentation_controls.sql`):**
  - RPCs `admin_reset_demo_data()` e `admin_seed_demo_data()` (20 O.S. em 45 dias + 16 limpezas + 3 notificações, idempotentes, sem PII real) com trava dupla estrita (`admin`, `ativo = true`, `profiles.email` e JWT email = administrador autorizado).
  - UI `DemoDataModal.tsx` (confirmação `ZERAR`), `SettingsModal.tsx` e `Sidebar.tsx` renderizados apenas quando `canManageDemoData === true`.
- **Correção Realtime Local:** listeners `sigmanu:refresh:tickets`, `cleanings` e `notifications` na mesma aba no modo demonstração.

## 3. Validação Final (`v3.2.0`)
- **`frontend/`:** `npm run typecheck` (`TYPECHECK_EXIT=0`), `oxlint src` (`OXLINT_SRC_EXIT=0`, 0 erros / 72 warnings), `npm run build` (`BUILD_EXIT=0`, 2974 módulos, 1.63s).
- **Segurança & LGPD:** migrations `009` e `010`, `send-os-email` e guards `canManageDemoData` aprovados; `.env` ignorado; `PSI.pdf` e `IAG.pdf` presentes; zero novas cores roxo/violeta.
- **QA Navegador (`1280x800` e `390x844`):** fluxos de Coleta de Resíduos e refresh local aprovados (0 erros no console e 0 HTTP 4xx/5xx).

## 4. Base Anterior (`v3.1.0`)
- Hardening `007_security_hardening.sql` (triggers guard, views `security_invoker`, índices FK), BI `AnalyticsDashboard`/`CleaningDashboard`, Kanban 7 colunas, `ErrorBoundary`, `React.lazy` e headers em `vercel.json`.

## 5. Próximos Passos
1. Aplicar `supabase/migrations/009_waste_collection.sql` e `supabase/migrations/010_demo_presentation_controls.sql` no **Supabase SQL Editor**.
2. Re-implantar Edge Functions `supabase/functions/send-os-email` e `supabase/functions/send-web-push` e configurar secrets SMTP/`RESEND_API_KEY`.
3. Commitar os arquivos da `v3.2.0` (excluindo `media/`), preferencialmente em branch dedicada.
4. (Opcional) Ajustar `"lint": "oxlint src"` em `frontend/package.json` ou `ignorePatterns` em `frontend/.oxlintrc.json`.
5. Antes do go-live definitivo, endurecer política mínima de senhas e trocar senhas temporárias iniciais.
*(E-mails operacionais de seed e senhas não são armazenados neste arquivo por conformidade LGPD / PSI v.05.)*
