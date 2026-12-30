# Changelog — SIG-Manut (SENAI Ourinhos 7.94)

Todas as mudanças relevantes deste projeto são documentadas neste arquivo, seguindo **Semantic Versioning** e **Conventional Commits**.

## [4.2.0] - 2026-12-30

### Added
- **Auditoria Operacional 360° (`018_operational_audit_360.sql`):**
  - Evolução imutável (WORM) de `public.audit_logs` com `seq_num`, `modulo`, `entidade`, `entidade_id`, `entidade_label`, `operacao`, `severidade`, `dados_anteriores`, `dados_novos`, `campos_alterados`, `origem`, `prev_hash` e `event_hash` (cadeia `SHA-256` gerada e verificada pela mesma função auxiliar `public.compute_audit_event_hash`).
  - Sanitização recursiva `public.sanitize_audit_payload` mascarando `password`/`senha`/`token`/`secret`/`p256dh`/`auth_key`/`jwt`/`api_key` e omitindo imagens `data:image/` > 200 caracteres (LGPD / PSI v.05).
  - Triggers automáticos `AFTER INSERT OR UPDATE OR DELETE` nas **17 tabelas** operacionais e de cadastros (`service_orders`, `service_order_assignees`, `work_logs`, `service_order_photos`, `service_order_materials`, `service_order_quotes`, `cleaning_logs`, `profiles`, `user_certifications`, `environments`, `urgency_tags`, `tag_certifications`, `certifications`, `waste_types`, `waste_collection_settings`, `role_definitions`, `notification_settings`).
  - Exceção controlada via `public.is_inside_demo_rpc()` (`PG_CONTEXT`) permitindo wipe/reseed exclusivamente dentro de `admin_reset_demo_data()` e `admin_seed_demo_data()` (sem permitir `UPDATE`/`DELETE` diretos).
  - Realtime em `public.audit_logs` + 4 RPCs `SECURITY DEFINER`: `log_operational_event`, `list_audit_logs` (até `2000` registros), `verify_audit_chain` e `get_service_order_audit_trail`.
- **Painel de Auditoria Operacional (`AuditLogsView.tsx` & `auditExport.ts`):**
  - Menu **Relatórios & BI → Auditoria Operacional** restrito a `admin` e `gestao` (`canViewAudit`).
  - KPIs (`Total no Período`, `Eventos Críticos`, `Alertas / Avisos`, `Atores Únicos`), barra clicável de distribuição por módulo, filtros combinados, atualização Realtime, paginação (`50`/página), drawer de Diff **Antes × Depois**, Verificador de Integridade SHA-256, exportação CSV (UTF-8 BOM + anti-formula injection) e relatório A4 paisagem (`escapeHtml`).
- **Aba Auditoria por O.S. & Instrumentação de Eventos:**
  - Nova 4ª aba **Auditoria** em `TicketDetailModal.tsx` (Admin, Gestão e Supervisor efetivo) com timeline cronológica e diff expansível.
  - Eventos explícitos: `LOGIN_SUCESSO`, `LOGOUT`, `IMPRESSAO_OS`, `IMPRESSAO_ARPT`, `IMPRESSAO_RELATORIO_CONFERENCIA`, `EXPORTACAO_QR_PDF`, `EXPORTACAO_AUDITORIA_CSV` e `IMPRESSAO_RELATORIO_AUDITORIA`.
- **Troca da Própria Senha (`017_change_own_password_rpc.sql`, `ChangePasswordModal.tsx`):**
  - Acesso rápido no rodapé do `Sidebar` e ícone de chave na `Navbar`, validando senha atual via `extensions.crypt` (mín. 3 chars) com log `SENHA_ALTERADA_PROPRIA`.
- **Login por Nome de Usuário (`014` & `015`):**
  - Autenticação por `username` ou `email` via `resolve_login_email` com trava definitiva de `username` e `email` na edição.

### Fixed
- **Ambientes (`016_clear_duplicate_env_observacao.sql`):** removida duplicação de `localizacao_sap` no campo `observacao` (`45` ambientes mantêm `localizacao_sap`, `0` duplicações).
- **Exportação CSV de Auditoria (`maintenanceService.ts`):** limite `pLimit` ajustado de `500` para `2000` (alinhado com `AuditLogsView.tsx` e `list_audit_logs`).

### Security
- RLS em `public.audit_logs`: `audit_select_admin_gestao`, `audit_select_supervisor_os` e `audit_insert_auth` reforçada (`actor_id IS NULL OR actor_id = auth.uid()`).
- Todas as 4 RPCs de auditoria com `REVOKE ALL FROM PUBLIC, anon` e `GRANT EXECUTE TO authenticated` + checagem de role interna; `is_inside_demo_rpc()` revogada de `PUBLIC, anon, authenticated`.

### Changed
- Versão atualizada para **`4.2.0`** em `package.json`, `frontend/package.json`, `SplashScreen.tsx`, `Sidebar.tsx` e `App.tsx`.

## [4.1.0] - 2026-12-30

### Added
- **Carga Oficial dos 45 Ambientes SAP (`012_sap_official_environments.sql`):**
  - Nova coluna `public.environments.localizacao_sap text` (com índice) preservando o código/texto original exato fornecido pela direção (`Localiz. 20920001 2092_A00_ADM_SL17_SECRETARIA`, etc.).
  - Reset operacional de teste (`service_orders`, `cleaning_logs`, `in_app_notifications`, `email_dispatch_logs`, `audit_logs` + `service_order_seq` reiniciada em `1`), remoção dos 7 ambientes iniciais de demonstração e carga dos **45 ambientes oficiais** com códigos mnemônicos curtos e nomes legíveis (incluindo `ADM-CLASS`, `EXT-USL`, `EXT-PIRAJU` e `EXT-SESI-SC`).
- **Exibição e Gestão de `localizacaoSap` no Frontend:**
  - `EnvironmentsCrud.tsx`: campo editável `Localização SAP (opcional)`, coluna ordenável (desktop) / sub-linha (mobile) e busca por código/texto SAP.
  - `QRCodeCenter.tsx` & `qrPdfExport.ts`: busca por `localizacaoSap`, rodapé discreto nas placas em tela e no PDF A4, e fallback de origem atualizado para `https://sigmanut-senai.vercel.app`.
  - `PublicQRForm.tsx`, `TicketDetailModal.tsx` e `printOsAndArpt.ts`: exibição discreta da `Localização SAP` (escapada via `escapeHtml` na impressão A4).

### Changed
- Versão atualizada para **`4.1.0`** em `package.json`, `frontend/package.json`, `SplashScreen.tsx`, `Sidebar.tsx` e `App.tsx`.

## [4.0.0] - 2026-12-30

### Added
- **Governança de Equipamentos & Orçamentos de Terceiros:**
  - O.S. `EQUIPAMENTO` nasce bloqueada em `aguardando_autorizacao` (`autorizacao_status = 'PENDENTE'`), visível como bloqueada para o Supervisor até decisão de um usuário `gestao` com flag `pode_aprovar_equipamento = true` (ou `admin`).
  - Fluxo completo: **Manutenção Interna** (destrava imediatamente), **Contratação de Empresa Terceira** (`em_cotacao_terceiro` com múltiplos orçamentos em `public.service_order_quotes`, só liberando ao definir empresa vencedora, nº processo de compra SAP, valor final e período previsto) ou **Recusa/Cancelamento** com justificativa.
- **Supervisor Reserva (Gestão):**
  - Flag `supervisor_reserva` no cadastro de usuários `gestao`, sempre pronta no banco via `public.is_effective_supervisor()` e no frontend via `AuthContext.isEffectiveSupervisor`, registrando `actor_role: 'gestao (supervisor reserva)'` em `audit_logs`.
- **NRs / Certificados, Etiquetas de Classificação & Trava Executor × Auxiliar:**
  - Novo CRUD `NRs & Certificados` (`public.certifications`, seed com 8 NRs SENAI e flag `exige_arpt`), subcadastro por profissional com validade opcional (`public.user_certifications`) e upload de foto/avatar (`os-photos/avatars/`).
  - Evolução de *Grau de Necessidade* para **Etiquetas de Classificação** (`UrgencyTagsCrud.tsx`) com vínculo de NRs obrigatórias (`public.tag_certifications`) e flag `exige_arpt`.
  - Na atribuição da O.S. (`INTERNO`), cada profissional recebe papel `EXECUTOR` ou `AUXILIAR` com **bloqueio rígido** via `validateExecutorCertifications` impedindo `EXECUTOR` sem NR válida/em dia.
- **Novo Tipo `TRANSPORTE` & Evolução de `UNIDADE_MOVEL`:**
  - `TRANSPORTE` com tipo de carga (`MATERIAL` ou `EQUIPAMENTO` + patrimônio), local de origem, local de destino e data/hora prevista de carga.
  - `UNIDADE_MOVEL` com finalidades exclusivas `CORRETIVA`, `INSTALACAO` (local, chegada, instalação) e `DESINSTALACAO` (local, desinstalação, saída).
- **Configuração de Coleta de Resíduos (`WasteCollectionConfigCrud.tsx`):**
  - Singleton `public.waste_collection_settings` (dias da semana, horário início/fim, janelas extras e observações) exibido em banner informativo destacado na abertura QR e detalhes da O.S. sem bloquear abertura fora do horário.
- **Impressão A4 de O.S. & ARPT Editável (`printOsAndArpt.ts`, `ArptModal.tsx`):**
  - Impressão A4 institucional SENAI Ourinhos (7.94) para qualquer O.S. (todos os blocos condicionais + 3 assinaturas) e ARPT editável/salva (`arpt_dados`), pré-preenchida pelas NRs aplicáveis, riscos, EPIs, medidas preventivas, LOTO e 4 assinaturas.
- **Agenda / Calendário CRM (`CalendarCrmView.tsx`):**
  - 4 visualizações (**Mês**, **Semana**, **Dia**, **Grade Horária 07h–21h**) com filtros, fotos/avatares dos atribuídos e abertura direta da O.S.
- **Central de BI Unificada (`BiHubView.tsx`):**
  - Todos os BIs reunidos em um único item de menu com 4 abas: **Manutenção & HHT | Limpeza | Coleta de Resíduos | Terceiros & Transporte** (novo painel Recharts de custos SAP, status de autorização e transporte/unidade móvel).

### Fixed
- **Alertas e Push no Celular (`send-web-push`, `usePushNotifications.ts`, `notificationAlert.ts`, `sw.js`, `Navbar.tsx`, `SettingsModal.tsx`):**
  - `send-web-push` não exclui mais `caller.id` quando `excludeProfileId` não é informado explicitamente (permitindo testar do PC para o celular do mesmo usuário) e formata `EQUIPAMENTO` e `TRANSPORTE`.
  - Corrigido bug que silenciava a 1ª notificação quando a lista inicial vinha vazia; adicionado alerta visual piscante global + vibração reforçada + indicador `deviceRegisteredInDb` + botão **Enviar Push Real (Servidor)**.
- **AnalyticsDashboard.tsx:** adicionada categoria `TRANSPORTE` em `CAT_META`, `porCategoria` e filtro de categoria.

### Security
- Migration `supabase/migrations/011_v4_governance_nr_transport_calendar.sql` aplicada no Supabase com `is_effective_supervisor()` / `can_approve_equipment()` (`SECURITY DEFINER SET search_path = public`, revogadas de `PUBLIC`/`anon`), triggers `guard_profile_update()` / `guard_service_order_update()` atualizados, overloads antigos removidos, RLS `anon` sem `current_user_role()` e `avatars/` protegido contra upload anônimo.
- `printOsAndArpt.ts` com `escapeHtml()`, `safeImageUrl()` (bloqueando SVG/XSS) e sem JS inline.
- `npm audit --omit=dev`: `0` vulnerabilidades no frontend e backend.

## [3.2.0] - 2026-12-29

### Added
- **Módulo de Coleta de Resíduos (`COLETA_RESIDUOS` / `COLETA`):**
  - Migration `supabase/migrations/009_waste_collection.sql` (idempotente): catálogo `public.waste_types` (seed com 10 tipos de resíduo e indicador de periculosidade), RLS segregado (`anon` sem `current_user_role()`), Realtime habilitado, coluna `service_orders.residuos_tipos text[]` com índice GIN, constraints CHECK atualizadas, RPC `create_public_service_order` (drop da assinatura antiga de 17 params e recriação com 18 params) e view `public.vw_residuos_por_tipo` (`security_invoker = true`).
  - **Abertura Pública via QR Code (`PublicQRForm.tsx`):** 4ª categoria `Coleta Resíduos` ocultando `Finalidade`/equipamento, exigindo `>= 1` tipo de resíduo e `>= 1` foto com descrição opcional.
  - **Execução do Oficial (`OfficialExecutionView.tsx`, `AuxiliarMobileView.tsx`, `TicketDetailModal.tsx`):** exibição de chips coloridos e alerta para perigosos, presets rápidos de coleta e `completeExecution` com `{ relatoOpcional: isWaste }` (mantendo foto obrigatória).
  - **BI & Gestão:** `WasteDashboard.tsx` (`residuos_dash`, 5 KPIs com delta, 4 gráficos Recharts com cross-filter clicável, PDF/CSV) e `WasteTypesCrud.tsx` (`residuos_tipos`, CRUD Realtime), integrados a `KanbanBoard.tsx`, `AnalyticsDashboard.tsx`, `ExecutedServicesReport.tsx`, `Navbar.tsx`, `Sidebar.tsx` e `App.tsx`.
  - Edge Function `supabase/functions/send-os-email/index.ts` atualizada para exibir categoria `Coleta de Resíduos` e `Tipos de Resíduo` com `escapeHtml` preservado.
- **Modo Apresentação (Exclusivo Administrador Autorizado):**
  - Migration `supabase/migrations/010_demo_presentation_controls.sql`: RPCs `admin_reset_demo_data()` (zera tabelas operacionais preservando cadastros estruturais e reinicia `service_order_seq` em `1`) e `admin_seed_demo_data()` (Pacote Executivo idempotente: 20 O.S. em 45 dias cobrindo os 4 tipos, 7 status e 10 tipos de resíduo + 16 `cleaning_logs` + 3 notificações, sem PII real).
  - `DemoDataModal.tsx` (confirmação obrigatória digitando `ZERAR` para reset), seção dedicada em `SettingsModal.tsx` e bloco compacto em `Sidebar.tsx`, conectados em `App.tsx` com toast de feedback (`role="status"`).
  - `DEMO_OWNER_EMAIL` e flag `canManageDemoData` adicionados em `AuthContext.tsx`.

### Changed
- Versão atualizada para **`3.2.0`** em `package.json`, `frontend/package.json`, `SplashScreen.tsx`, `Sidebar.tsx` e `App.tsx`.
- `maintenanceService.ts` ampliado com `DEFAULT_WASTE_TYPES`, 3 tickets demo `COLETA_RESIDUOS` sem PII, CRUD/Realtime de `waste_types`, `resetOperationalData()` e `seedDemoPresentationData()` (Supabase + fallback local).

### Security
- Trava dupla estrita em `admin_reset_demo_data()` e `admin_seed_demo_data()` (`auth.uid() IS NOT NULL`, `profiles.role = 'admin'`, `profiles.ativo = true`, `profiles.email` e `auth.jwt() ->> 'email'` iguais ao administrador autorizado `williamdevide@gmail.com`), com `SECURITY DEFINER SET search_path = public` e `REVOKE ALL ... FROM PUBLIC, anon`.
- Botões e modal do Modo Apresentação fora do DOM para qualquer usuário sem `canManageDemoData === true`.
- `009_waste_collection.sql` sem `current_user_role()` em policies `anon`, view `vw_residuos_por_tipo` com `security_invoker = true` e `REVOKE ALL FROM PUBLIC, anon`.
- Zero novas cores roxo/violeta, zero segredos hardcoded e zero PII real em seeds/fixtures.

### Fixed
- Atualização instantânea na mesma aba no modo Demonstração Local (`localStorage` + `BroadcastChannel` não dispara na própria aba): listeners `sigmanu:refresh:tickets`, `sigmanu:refresh:cleanings` e `sigmanu:refresh:notifications` adicionados em `subscribeTickets`, `subscribeCleaningLogs` e `subscribeNotifications`.

## [3.1.0] - 2026-12-22

### Added
- **BI Completo de Atendimentos (`AnalyticsDashboard.tsx` com `Recharts`):** Faixa de Insight Executivo automático, 5 KPIs com comparativo de período anterior, filtros avançados (`De/Até`, Categoria, Bloco, Profissional, Status, Prioridade, Finalidade), **cross-filtering clicável** em todos os gráficos (`AreaChart`, Donut `PieChart`, `BarChart` horizontal de Status, `ComposedChart` HHT×O.S. por profissional, Top Ambientes), chips de filtro ativo, tabela drill-down ordenável, exportação CSV e **PDF Executivo**.
- **BI Completo de Limpezas (`CleaningDashboard.tsx` com `Recharts`):** Semáforo de ambientes por dias desde a última limpeza (🟢 `< 2d`, 🟡 `2–5d`, 🔴 `> 5d ou nunca limpo`), KPIs com delta comparativo, 3 gráficos interativos clicáveis (`BarChart` diário, `ComposedChart` por profissional, `BarChart` por ambiente), exportação CSV e **PDF Executivo**.
- **Kanban com Navegação Visual Facilitada (`KanbanBoard.tsx`):** 7ª coluna `Devolvido / Pendência`, mini-mapa superior de pílulas com contadores, setas laterais flutuantes (`◀`/`▶`), modos `Compacto`/`Detalhado`, `Ocultar vazias` e modo `1 Coluna` padrão no mobile.
- **`ErrorBoundary`** institucional envolvendo `<App />` e `React.lazy` + `Suspense` para code-splitting dos módulos pesados.
- Migration `supabase/migrations/007_security_hardening.sql` (triggers anti-escalação em `profiles`, trava de colunas em `service_orders`, `sync_push_subscription_role`, views `security_invoker`, remoção de overloads legados e 10 índices de FKs).

### Security
- Views `vw_os_indicadores_gerais`, `vw_hht_por_auxiliar` e `vw_os_por_ambiente` bloqueadas para `anon` e alteradas para `security_invoker = true`.
- `INSERT` anônimo removido de `audit_logs` e `in_app_notifications`; `work_logs`/`service_order_materials` escopados ao oficial designado; `email_logs_staff_read` exige `ativo = true`.
- Edge Functions (`send-web-push`, `send-os-email`) endurecidas com allowlist CORS, derivação server-side para abertura QR, `profiles.ativo = true`, idempotência, ocultação de `recipients`, validação `https://` e `nodemailer@11`.
- `sw.js` valida URL same-origin; `vercel.json` adiciona headers HTTP de segurança (`HSTS`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`); `nodemailer` atualizado no `backend/` (0 CVEs).
- `imageCompress.ts` valida allowlist MIME e limite de 15 MB; `.gitignore` ampliado; PII/senhas removidas de `HANDOFF.md`. *(Política temporária de senha mín. 3 chars mantida conforme solicitação durante a fase de validação.)*

### Fixed
- **`saveSettings`** agora é `async` com `await` e feedback real de erro/sucesso (antes o `upsert` não disparava no Supabase).
- Checagem explícita de `{ error }` em `triageAndAssignTicket`, `pauseExecutionSession`, `completeExecution` e `validateTicket`; `email_aprovacao_enviado` passa a ser atualizado somente pela Edge Function.
- `AuthContext` bloqueia perfis inativos (`ativo === false`) e remove fallback inseguro para `auxiliar`.
- Touch targets mobile ampliados em `PublicQRForm.tsx` e `aria-label` adicionado no botão `Voltar`.

## [3.0.0] - 2026-12-22

### Added
- **Rebranding completo para `SIG-Manut`** (*Sistema Interno de Gestão - Manutenção*) com **logo oficial de Mamute em perfil** (trocadilho *Manut ↔ Mamute*) gerado em estilo emblema industrial SENAI (`#b01020` / branco / `#0f172a`), ícone SVG vetorial e pacote completo de ícones PWA (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `badge-72.png`).
- **Splash Screen na abertura** (`SplashScreen.tsx`): logo Mamute, nome e versão `v3.0.0`, linha de tradução, marca **SENAI** + Escola SENAI de Ourinhos (Unidade `7.94`), barra de carregamento e usuário logado.
- **Tela de Login institucional vendável** (princípios éticos `wdk-psicologia-marketing`: proposta clara, benefícios diretos, 1 CTA principal).
- **Fluxo direto e visual do Oficial (`OfficialExecutionView.tsx` + `AuxiliarMobileView.tsx`):** abrir serviço com 1 toque, **Iniciar Serviço Agora** com cronômetro real (`execucao_iniciada_em`), pausar para peça contabilizando HHT, **Finalizar Serviço** (exigindo foto(s) + descrição do realizado) voltando automaticamente para a tela principal, e **Reabrir** se necessário.
- **Fluxo reestruturado do Supervisor (`TicketDetailModal.tsx`):** stepper visual de 3 etapas (**Triagem → Execução → Aprovação Antes × Depois**) abrindo automaticamente na etapa correspondente ao status da O.S.
- **Menu hambúrguer com áreas e sub-menus expansíveis** (`Sidebar.tsx`): **Manutenção**, **Limpeza**, **Relatórios & BI**, **QR Codes** e **Cadastros & Sistema**, com persistência de estado e ação `Abrir Nova O.S.` disponível para todos os perfis.
- **Limpeza com escolha direta:** profissionais de limpeza podem alternar entre **Atendimento de Limpeza** e **Abrir O.S. Manutenção** (já pré-preenchida com nome, NIF e e-mail).
- **PWA Instalável + Alertas Push em segundo plano:** `manifest.webmanifest`, Service Worker (`sw.js`), convite automático de instalação no celular (`PwaInstallPrompt.tsx`), som duplo + vibração + piscar título (`notificationAlert.ts`), Web Push VAPID (`usePushNotifications.ts` + Edge Function `send-web-push`) e envio de e-mail via Supabase Edge Function (`send-os-email`).
- Migration `supabase/migrations/006_execution_timer_push_email.sql` (`execucao_iniciada_em`, `push_subscriptions`, `system_push_config`, `email_dispatch_logs` e RPC `get_vapid_public_key`).

### Changed
- `SettingsModal.tsx` migrado de `localhost:3001` para o motor **Supabase Edge Function (`send-os-email`)** + status/teste de **Web Push** + histórico recente de disparos de e-mail.
- `vercel.json` atualizado com headers `no-cache` para `/sw.js`, MIME `application/manifest+json` e rewrite excluindo arquivos estáticos do PWA.
- Versão atualizada para `3.0.0` em `frontend/package.json` e na interface.

## [2.2.0] - 2026-12-21

### Added
- **Sincronização Realtime Completa (sem F5):** todas as 11 tabelas publicadas no `supabase_realtime` (`profiles`, `environments`, `urgency_tags`, `service_orders`, `service_order_assignees`, `service_order_photos`, `service_order_materials`, `work_logs`, `in_app_notifications`, `role_definitions`, `cleaning_logs`), event bus interno de 0ms na mesma aba e re-inscrição automática após login/troca de perfil em `App.tsx` e `AuthContext.tsx`.
- **Visão Mobile-First do Auxiliar de Manutenção** (`AuxiliarMobileView.tsx`): fila touch-friendly (`A Iniciar`, `Executando`, `Aguard. Peça`, `Concluídas`) com botões grandes de 1-clique para iniciar execução, sinalizar falta de peça e abrir apontamento de HHT/fotos.
- **Hierarquia Estrita de Cargos + CRUD de Cargos (`RolesCrud.tsx`):**
  - `admin` gerencia todos e é o único que cria/edita outros `admin` e edita nomes/cores de cargos (`role_definitions`).
  - `gestao` gerencia `gestao`, `supervisor`, `auxiliar` e `limpeza` (nunca `admin`).
  - `supervisor` gerencia `supervisor`, `auxiliar` e `limpeza` (nunca `admin` nem `gestao`).
  - `auxiliar` e `limpeza` editam apenas o próprio perfil (sem criar usuários nem mudar cargo).
- **Módulo de Limpeza via QR Code (`CleaningMobileView.tsx` + `CleaningDashboard.tsx`):**
  - Profissionais de `limpeza` escaneiam o QR Code do ambiente para **Iniciar Limpeza**, acompanham cronômetro ao vivo, **Finalizam** ao concluir ou **Cancelam** limpezas abertas por engano (enquanto `em_andamento`).
  - Dashboard de Limpezas com filtros por período/ambiente/profissional, KPIs (concluídas, em andamento, tempo médio em min, canceladas), rankings por ambiente/profissional, histórico detalhado e exportação CSV.
- Migration SQL `supabase/migrations/004_roles_hierarchy_realtime_cleaning.sql`.

### Fixed
- Alteração de usuários e criação de O.S. agora refletem instantaneamente na tela sem necessidade de recarregar (`F5`).

## [2.1.0] - 2026-12-21

### Added
- Menu hambúrguer com **barra lateral (Sidebar)** retrátil no desktop e Drawer no mobile (`Sidebar.tsx`), organizando Operação, Análise, QR Codes, Cadastros e Sistema.
- **CRUD completo de Ambientes & Salas** (`EnvironmentsCrud.tsx`): criar, editar, ativar/desativar, excluir e testar QR Code de salas, oficinas, laboratórios e Unidades Móveis.
- **Central de QR Codes com Exportação PDF** (`QRCodeCenter.tsx` + `qrPdfExport.ts` via `jspdf`/`qrcode`): visualização de todas as placas, seleção individual/total e geração de PDF A4 (grade 2×3 com marca SENAI e borda de recorte).
- **CRUD de Grau de Necessidade & Etiquetas** (`UrgencyTagsCrud.tsx`): cadastro de nome, cor personalizada (color picker + presets), nível (1–5), SLA opcional e pré-visualização ao vivo.
- **CRUD de Usuários da Equipe** (`UsersCrud.tsx`): gestão de perfis `supervisor`, `auxiliar` e `gestao` com troca de senha opcional e ativação/desativação, apoiado pelas RPCs seguras `admin_create_user` e `admin_update_user` (`supabase/migrations/003_admin_cruds_rpc.sql`).
- Documentação visual `documentation/DESIGN.md` alinhada a `wdk-design` e `wdk-senai`.

### Changed
- `Navbar.tsx` simplificada com botão hambúrguer, título dinâmico da seção atual, botão rápido de abertura QR, sino de notificações e alternância de tema.

### Removed
- Componente legado `RoomQRManager.tsx` (substituído por `QRCodeCenter.tsx` e `EnvironmentsCrud.tsx`).

## [2.0.0] - 2026-12-21

### Added
- Schema relacional completo para **Supabase / PostgreSQL** (`supabase/migrations/001_initial_schema.sql`) com tabelas, triggers de numeração automática (`FR.7.94-36/YYYY-NNNN`), `work_logs` (coluna gerada `horas_trabalhadas`), views de BI/HHT, bucket `os-photos`, políticas RLS, Realtime e função RPC pública `get_public_os_status`.
- Seed inicial institucional (`supabase/seed.sql`) com ambientes do SENAI Ourinhos (incluindo Unidade Móvel `UM-01`), etiquetas de urgência e configuração padrão de notificações.
- Página pública mobile-first de abertura via QR Code (`PublicQRForm.tsx`), sem login, exigindo Nome, NIF, E-mail institucional, categoria (**Predial / Equipamento / Unidade Móvel**) e 1 ou mais fotos obrigatórias com compressão no navegador (`imageCompress.ts`).
- Fluxo operacional completo em 4 perfis (`supervisor`, `auxiliar`, `gestao`, `solicitante`): triagem com etiquetas de urgência, designação de múltiplos auxiliares, apontamento manual de HHT (Data, Hora Início e Hora Término), fotos de conclusão e aprovação final do Supervisor.
- **Painel de Análise & Indicadores (HHT)** (`AnalyticsDashboard.tsx`) com KPIs, MTTR, distribuição por status/categoria/finalidade, ranking de HHT por auxiliar, ranking por ambiente/Unidade Móvel e exportação CSV.
- Central de notificações in-app em tempo real no cabeçalho (`Navbar.tsx`) e rota backend `/api/notify/ticket-opened` para aviso imediato de abertura.
- Documentos obrigatórios de conformidade SENAI em `documentation/senai/` (`PSI.pdf` e `IAG.pdf`), `documentation/HANDOFF.md`, `.env.example` e `frontend/vercel.json`.

### Changed
- Migração do frontend de **Firebase** para **Supabase** (`@supabase/supabase-js`) com fallback automático em modo demonstração local caso o `.env` ainda não esteja configurado.
- Atualização visual para a paleta oficial SENAI (`#b01020` / `#004B8D`) com contraste elevado nos temas Claro e Escuro.
- `README.md` bilíngue (PT-BR / EN) atualizado para v2.0.
- `package.json` raiz e `frontend/package.json` atualizados para `2.0.0`, com `build` do frontend desacoplado de `typecheck` para compatibilidade na Vercel.

### Removed
- Dependência `firebase` e arquivos legados (`firebase.ts`, `ticketService.ts`, `NewTicketModal.tsx`).
- Exposição de `allowedAdmin` no `/api/health` e e-mails pessoais hardcoded no código-fonte.

## [1.0.0] - 2026-11-09

### Added
- Versão inicial do SIG-Manu (React + Firebase + Express/Nodemailer) baseada na ficha FR.7.94-36.
