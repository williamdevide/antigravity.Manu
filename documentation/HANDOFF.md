# HANDOFF — SIG-Manut v3.2.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Marca / Versão:** **SIG-Manut `v3.2.0`** (*Sistema Interno de Gestão - Manutenção*, logo Mamute em perfil).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`) — **migrations `009` e `010` aplicadas e validadas ao vivo**.
- **Vercel:** `https://sig-manu-senai-ourinhos.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v3.2.0`).
- **Edge Functions (`ACTIVE`, `version: 5`, `verify_jwt: false`):** `send-os-email` e `send-web-push` re-implantadas com hardening e suporte a `COLETA_RESIDUOS`.
- **Secrets na nuvem:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` e chave VAPID (`get_vapid_public_key`) confirmados no Supabase.

## 2. Novidades da Release `v3.2.0`
- **Coleta de Resíduos (`009_waste_collection.sql`):**
  - Tabela `public.waste_types` (10 tipos seed, `perigoso`, cor, ordem, Realtime), RLS segregado (`anon` sem `current_user_role()`).
  - `service_orders.residuos_tipos text[]` + GIN, CHECKs (`COLETA_RESIDUOS` / `COLETA`), `descricao DEFAULT ''`, RPC `create_public_service_order` (drop 17 params → 18 params) e view `vw_residuos_por_tipo` (`security_invoker = true`).
  - Frontend: `WasteDashboard.tsx` (`residuos_dash`), `WasteTypesCrud.tsx` (`residuos_tipos`), fluxo QR/Execução (`relatoOpcional`, foto obrigatória), Kanban/Analytics/Relatórios/Shell e Edge Functions `send-os-email` (`escapeHtml`) / `send-web-push`.
- **Modo Apresentação (`010_demo_presentation_controls.sql`):**
  - RPCs `admin_reset_demo_data()` e `admin_seed_demo_data()` (20 O.S. em 45 dias + 16 limpezas + 3 notificações, idempotentes, sem PII real) com trava dupla estrita (`admin`, `ativo = true`, `profiles.email` e JWT email = administrador autorizado).
  - UI `DemoDataModal.tsx` (confirmação `ZERAR`), `SettingsModal.tsx` e `Sidebar.tsx` renderizados apenas quando `canManageDemoData === true`.
- **Correções:** regex POSIX `\y` na migration `009`, listeners `sigmanu:refresh:*` na mesma aba e saneamento de `.env` (raiz corrompida recriada) e `frontend/.env` (UTF-8 BOM removido).

## 3. Validação Ao Vivo & Qualidade (`v3.2.0`)
- **REST / RLS Supabase:** `environments` (7), `waste_types` (10), `urgency_tags` (9) e `get_vapid_public_key` → `200 OK`; `service_orders`/`profiles` (`anon`) → `[]`; views `vw_*`, `system_push_config`, `admin_reset_demo_data` e `admin_seed_demo_data` (`anon`) → `401 / 42501`.
- **Edge Functions:** `OPTIONS` CORS `200 OK` e `POST` anônimo bloqueado com `401` em `send-os-email` e `send-web-push`.
- **Frontend (`http://localhost:5173/` conectado ao Supabase real):** login institucional exibido, `/?localId=SL-01` carregou os 7 ambientes e 10 tipos reais, mobile `390x844` sem overflow, **0 erros no console e 0 HTTP 4xx/5xx**.
- **Build & Checks:** `npm run typecheck` (`0`), `oxlint src` (`0` erros), `npm run build` (`0`).

## 4. Próximos Passos
1. Testar em produção logado como administrador autorizado os botões **Inserir Exemplo** e **Zerar Dados** (digitando `ZERAR`) e o envio em **Notificações & E-mail → Enviar E-mail de Teste**.
2. (Opcional) Ajustar `"lint": "oxlint src"` em `frontend/package.json` ou `ignorePatterns` em `frontend/.oxlintrc.json`.
3. Antes do go-live definitivo, endurecer política mínima de senhas e trocar senhas temporárias iniciais.
*(E-mails operacionais, chaves e senhas não são armazenados neste arquivo por conformidade LGPD / PSI v.05.)*
