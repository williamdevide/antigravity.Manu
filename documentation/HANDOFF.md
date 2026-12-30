# HANDOFF — SIG-Manut v4.2.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Marca / Versão:** **SIG-Manut `v4.2.0`** (*Sistema Interno de Gestão - Manutenção*, logo Mamute em perfil).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`) — **migrations `001`–`018` aplicadas e validadas ao vivo** (`45` ambientes oficiais SAP com `localizacao_sap` limpa sem duplicar em `observacao`, login por `username`/`email`, troca da própria senha via RPC `change_own_password`, Auditoria Operacional 360° WORM + SHA-256).
- **Vercel:** `https://sigmanut-senai.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v4.2.0`).
- **Edge Functions (`ACTIVE`, `verify_jwt: false`):** `send-web-push` e `send-os-email`.

## 2. Novidades da Release `v4.2.0`
- **Auditoria Operacional 360° (`018_operational_audit_360.sql`):**
  - `public.audit_logs` evoluída com WORM (`BEFORE UPDATE OR DELETE`), cadeia `SHA-256` via helper único `compute_audit_event_hash`, sanitização LGPD `sanitize_audit_payload`, exceção `PG_CONTEXT` via `is_inside_demo_rpc()` para Reset/Seed de demonstração, Realtime e 17 triggers automáticos.
  - 4 RPCs `SECURITY DEFINER`: `log_operational_event`, `list_audit_logs` (até `2000`), `verify_audit_chain` e `get_service_order_audit_trail`.
  - UI completa: `AuditLogsView.tsx` (Admin/Gestão), `auditExport.ts` (CSV anti-injection + PDF A4 `escapeHtml`), aba **Auditoria** em `TicketDetailModal.tsx` (Admin/Gestão/Supervisor efetivo) e logs de login, logout, impressões e exportações.
- **Alterar Própria Senha (`017`):** `ChangePasswordModal.tsx` no rodapé do `Sidebar` e ícone de chave na `Navbar`, validando senha atual.
- **Login por Usuário (`014`–`015`) & Ambientes SAP (`016`):** `username`/`email` definitivos na edição; `observacao` duplicada limpa nos 45 ambientes.

## 3. Validação (`v4.2.0`)
- **Typecheck (`tsc -p tsconfig.app.json --noEmit`):** `0` erros (`TSC_EXIT=0`).
- **Lint (`oxlint src`):** `0` erros (`74` warnings pré-existentes em `47` arquivos).
- **Build (`vite build`):** `0` erros (`2983` módulos, `7.85s`).
- **Banco:** `17` triggers ativos, Realtime `true`, 4 RPCs `anon=false / auth=true`, `is_inside_demo_rpc` revogada de `PUBLIC/anon/authenticated`, WORM bloqueando `UPDATE` e `DELETE` diretos, hash SHA-256 verificado em subtransação revertida (`0` linhas lixo).

## 4. Próximos Passos
1. No celular da equipe, abrir o PWA e ativar alertas em **Notificações & E-mail → Ativar Alertas → Enviar Push Real (Servidor)**.
2. Configurar ping semanal em `/auth/v1/health` (ou plano Pro) para evitar pausa automática no Supabase Free.
3. Antes do go-live definitivo, endurecer política mínima de senhas e trocar senhas temporárias iniciais.
*(E-mails operacionais, chaves e senhas não são armazenados neste arquivo por conformidade LGPD / PSI v.05.)*
