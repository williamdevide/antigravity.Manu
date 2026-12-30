# HANDOFF — SIG-Manut v4.0.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Marca / Versão:** **SIG-Manut `v4.0.0`** (*Sistema Interno de Gestão - Manutenção*, logo Mamute em perfil).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`) — **migrations `001`–`011` aplicadas e validadas ao vivo** (projeto restaurado de pausa automática `INACTIVE` em `2026-12-28`).
- **Vercel:** `https://sig-manu-senai-ourinhos.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v4.0.0`).
- **Edge Functions (`ACTIVE`, `verify_jwt: false`):** `send-web-push` (re-publicada com suporte `EQUIPAMENTO`/`TRANSPORTE` e sem excluir `caller.id` por padrão) e `send-os-email`.

## 2. Novidades da Release `v4.0.0`
- **Governança de Equipamentos & Orçamentos (`011`):** `EQUIPAMENTO` nasce em `aguardando_autorizacao` até usuário `gestao` com `pode_aprovar_equipamento` (ou `admin`) liberar Interna, cotar Terceiros (`service_order_quotes` → vencedora + SAP + valor + período) ou recusar.
- **Supervisor Reserva:** flag `supervisor_reserva` (`is_effective_supervisor()` no DB + `AuthContext.isEffectiveSupervisor`), sempre pronto com auditoria `'gestao (supervisor reserva)'`.
- **NRs / Certificados, Avatar & Etiquetas:** CRUD `certifications` (8 NRs SENAI, `exige_arpt`), `user_certifications` (validade opcional), upload `os-photos/avatars/`, `UrgencyTagsCrud` evoluído para *Etiquetas de Classificação* (`tag_certifications`) e trava rígida `EXECUTOR` × `AUXILIAR` (`validateExecutorCertifications`).
- **Unidade Móvel, Transporte & Config. Resíduos:** `UNIDADE_MOVEL` (`CORRETIVA | INSTALACAO | DESINSTALACAO` com datas/local), nova categoria `TRANSPORTE` (`MATERIAL | EQUIPAMENTO` + patrimônio + origem/destino/data-hora) e `waste_collection_settings` (banner informativo não bloqueante).
- **Impressão A4 & ARPT Editável:** `printOsAndArpt.ts` (XSS-safe) + `ArptModal.tsx` (pré-preenchida pelas NRs, salva em `arpt_dados`).
- **Central de BI & Calendário CRM:** `BiHubView.tsx` único menu com 4 abas (Manutenção & HHT | Limpeza | Resíduos | Terceiros & Transporte) e `CalendarCrmView.tsx` (Mês/Semana/Dia/Horas com fotos/avatares).
- **Correção de Push/Alerta Mobile:** `usePushNotifications.ts` corrigido para 1ª notificação + `isFlashingAlert` global (borda vermelha pulsante + vibração `[300,120,300,120,450]`) + `deviceRegisteredInDb` + botão *Enviar Push Real (Servidor)* em `SettingsModal.tsx`.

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
