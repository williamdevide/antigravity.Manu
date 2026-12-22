# HANDOFF — SIG-Manut v3.1.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Marca / Versão:** **SIG-Manut `v3.1.0`** — *Sistema Interno de Gestão - Manutenção* (logo Mamute em perfil).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`).
- **Vercel:** `https://sig-manu-senai-ourinhos.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v3.1.0`).
- **Edge Functions ativas:** `send-web-push` e `send-os-email` (re-implantar versões endurecidas da `v3.1.0` via CLI quando desejar).

## 2. Novidades v3.1.0
- **Hardening P0/P1 (`007_security_hardening.sql`):**
  - Triggers `guard_profile_update`, `guard_service_order_update` e `sync_push_subscription_role`.
  - Views `vw_*` convertidas para `security_invoker = true` e revogadas de `anon`.
  - Overloads legados removidos; `INSERT` anônimo fechado em `audit_logs` e `in_app_notifications`; `work_logs` e `service_order_materials` escopados ao oficial designado; 10 índices de FKs adicionados.
- **BI Completo (`Recharts` + cross-filtering):** `AnalyticsDashboard.tsx` (insight automático, 5 KPIs com delta, 5 gráficos clicáveis, drill-down ordenável, PDF Executivo) e `CleaningDashboard.tsx` (semáforo de ambientes sem limpeza, KPIs com delta, 3 gráficos clicáveis, PDF Executivo).
- **Kanban Visual (`KanbanBoard.tsx`):** 7 colunas (incluindo `Devolvido`), mini-mapa de pílulas, setas `◀/▶`, `Compacto/Detalhado`, `Ocultar vazias` e modo `1 Coluna` no mobile.
- **Resiliência:** `saveSettings` corrigido com `await`, `ErrorBoundary`, `React.lazy` + `Suspense`, `AuthContext` bloqueando inativos, `nodemailer` sem CVEs e headers HTTP de segurança em `vercel.json`.

## 3. Próximos Passos
1. Re-implantar as versões endurecidas das Edge Functions (`supabase/functions/send-web-push` e `supabase/functions/send-os-email`) no Supabase.
2. Configurar Secrets de e-mail (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` ou `RESEND_API_KEY`) no painel do Supabase.
3. Antes do go-live definitivo, endurecer a política mínima de senhas (≥ 8 caracteres) e trocar senhas temporárias iniciais.
*(Dados pessoais, e-mails e senhas não são armazenados neste arquivo por conformidade LGPD / PSI v.05.)*
