# HANDOFF — SIG-Manut v4.1.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Marca / Versão:** **SIG-Manut `v4.1.0`** (*Sistema Interno de Gestão - Manutenção*, logo Mamute em perfil).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`) — **migrations `001`–`014` aplicadas e validadas ao vivo** (`45` ambientes oficiais SAP ativos com `localizacao_sap` e `observacao`, login por `username`/nome/e-mail via `resolve_login_email`).
- **Vercel:** `https://sigmanut-senai.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v4.1.0`).
- **Edge Functions (`ACTIVE`, `verify_jwt: false`):** `send-web-push` (re-publicada com suporte `EQUIPAMENTO`/`TRANSPORTE` e sem excluir `caller.id` por padrão) e `send-os-email`.

## 2. Novidades da Release `v4.1.0`
- **45 Ambientes Oficiais SAP (`012_sap_official_environments.sql`):** coluna `localizacao_sap` criada com índice, O.S. e ambientes de teste zerados/removidos e carga dos 45 ambientes reais com códigos mnemônicos e nomes legíveis.
- **`localizacaoSap` ponta a ponta:** CRUD editável/pesquisável/ordenável (`EnvironmentsCrud`), exibição discreta nas placas QR (`QRCodeCenter` + `qrPdfExport`), formulário público (`PublicQRForm`), detalhes da O.S. (`TicketDetailModal`) e impressão A4 (`printOsAndArpt`).
- **Base `v4.0.0` preservada:** Governança Equipamentos/SAP, Supervisor Reserva, NRs/ARPT, Transporte, Unidade Móvel, Config. Coleta de Resíduos, Central de BI (4 abas), Calendário CRM e Push Mobile corrigido.

## 3. Validação (`v4.0.0`)
- **Typecheck (`tsc -p tsconfig.app.json --noEmit`):** `0` erros (`TSC_EXIT=0`).
- **Lint (`oxlint src`):** `0` erros (44 arquivos).
- **Build (`vite build`):** `0` erros (`2980` módulos, `8.12s`).
- **Auditoria npm (`--omit=dev`):** `0` vulnerabilidades no `frontend` e `backend`.
- **Supabase REST `anon`:** `environments`/`waste_types`/`waste_collection_settings`/`urgency_tags`/`tag_certifications` → `200`; `vw_*` → `401`; tabelas protegidas → `[]`; `send-web-push` `OPTIONS 200` / anon `POST 401`.

## 4. Próximos Passos
1. No celular do Supervisor/Admin/Oficial, abrir o sistema instalado (PWA), ir em **Notificações & E-mail** → **Ativar Alertas neste Celular** → **Enviar Push Real (Servidor)** para inscrever o dispositivo móvel em `push_subscriptions`.
2. Configurar ping semanal gratuito em `/auth/v1/health` (ou upgrade Pro) para evitar nova pausa automática por inatividade no plano gratuito do Supabase.
3. Antes do go-live definitivo, endurecer política mínima de senhas e trocar senhas temporárias iniciais.
*(E-mails operacionais, chaves e senhas não são armazenados neste arquivo por conformidade LGPD / PSI v.05.)*
