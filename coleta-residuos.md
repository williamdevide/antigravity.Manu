# Plano de Implementação — Módulo de Coleta de Resíduos

## Overview

Adiciona o fluxo completo de **Coleta de Resíduos** ao **SIG-Manut** (Escola SENAI de Ourinhos — Unidade 7.94), reaproveitando a infraestrutura existente de Ordens de Serviço (`service_orders`), abertura pública via QR Code, execução com cronômetro e evidência fotográfica, aprovação da Supervisão, notificações (in-app, Web Push e e-mail) e indicadores gerenciais.

Principais capacidades:
- Nova categoria de O.S. `COLETA_RESIDUOS` com finalidade automática `COLETA`.
- Catálogo configurável de tipos de resíduo (`public.waste_types`) com 10 tipos iniciais, indicador de periculosidade, cor e ordenação, gerenciado em tempo real por Supervisor/Admin.
- Abertura pública via QR Code exigindo ao menos 1 tipo de resíduo e 1 foto obrigatória; descrição passa a ser opcional para coletas.
- Execução pelo Oficial mantendo obrigatoriedade estrita de foto de conclusão, com relato técnico opcional quando sinalizado (`options.relatoOpcional`).
- Painel/BI de resíduos (`residuos_dash`) via view segura `public.vw_residuos_por_tipo` e CRUD de tipos (`residuos_tipos`).
- Compatibilidade total com modo Supabase e fallback local (`localStorage` + `BroadcastChannel` + `sigmanu:refresh:*` na mesma aba).

## Project Type

**WEB** (React + TypeScript + Vite no frontend, Supabase Postgres/RLS/Realtime/Edge Functions no backend).

## Success Criteria

- [x] Migration `009_waste_collection.sql` idempotente, aplicável sem erros sobre o schema `001`–`008`, sem expor `current_user_role()` em políticas `anon`.
- [x] Abertura pública de `COLETA_RESIDUOS` valida `>= 1` tipo de resíduo e `>= 1` foto, aceita descrição vazia e notifica Supervisão e Gestão com a lista dos resíduos.
- [x] Edge Function `send-os-email` exibe categoria `Coleta de Resíduos` e inclui o campo `Tipos de Resíduo` nos eventos `ABERTURA`, `EXECUCAO_CONCLUIDA` e `APROVADA` (com `escapeHtml`).
- [x] Tipos TypeScript (`AppSection`, `OsCategory`, `FinalidadeServico`, `WasteType`, `Ticket`) compilam sem erros.
- [x] `MaintenanceService` expõe `DEFAULT_WASTE_TYPES`, tickets demo de coleta (sem PII real), suporte a `residuosTipos`, `relatoOpcional` em `completeExecution`, refresh local na mesma aba (`sigmanu:refresh:tickets` / `wasteTypes`) e CRUD + Realtime de tipos de resíduo.
- [x] Fluxo de UI (QR Code, execução, BI, CRUD de tipos, Kanban/Tabela/Shell) integrado sem cores roxo/violeta novas.
- [x] Build completo `npm run typecheck`, `oxlint src` e `npm run build` limpos com exit 0.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 3, Recharts 3
- **Backend / Banco:** Supabase (PostgreSQL, Row Level Security, Realtime, Storage)
- **Serverless / E-mail:** Supabase Edge Functions (Deno, `send-os-email`)
- **Offline / Demo:** `localStorage` + `BroadcastChannel` + Event Bus interno (`sigmanu:refresh:*`)

## File Structure

### Etapa 1 — Foundation (`foundation`)
- `coleta-residuos.md` — Documentação de escopo, arquitetura, tarefas e auditoria final.
- `supabase/migrations/009_waste_collection.sql` — Tabela `waste_types`, seed, RLS segregado (`anon` vs `authenticated`), alterações em `service_orders`, RPC `create_public_service_order` (18 parâmetros) e view `vw_residuos_por_tipo`.
- `supabase/functions/send-os-email/index.ts` — Formatação de `COLETA_RESIDUOS` e exibição de `Tipos de Resíduo` nos e-mails.
- `frontend/src/types/index.ts` — Extensão de tipos e interface `WasteType`.
- `frontend/src/services/maintenanceService.ts` — `DEFAULT_WASTE_TYPES`, tickets demo (`os-demo-0006/0007/0008`), mapeamento, abertura/execução atualizadas, listener `sigmanu:refresh:tickets` no fallback local (#21) e CRUD + Realtime de tipos de resíduo.
- 4 arquivos utilitários restaurados em disco via `git show HEAD:<arquivo>`: `supabaseClient.ts`, `imageCompress.ts`, `notificationAlert.ts`, `qrPdfExport.ts`.

### Etapa 2 — Interface & Fluxos (`qr-and-exec`, `bi-and-crud`, `board-and-shell`)
- `qr-and-exec`: `PublicQRForm.tsx`, `OfficialExecutionView.tsx`, `AuxiliarMobileView.tsx`, `TicketDetailModal.tsx`.
- `bi-and-crud`: `WasteDashboard.tsx` (novo), `WasteTypesCrud.tsx` (novo).
- `board-and-shell`: `KanbanBoard.tsx`, `AnalyticsDashboard.tsx`, `ExecutedServicesReport.tsx`, `Navbar.tsx`, `Sidebar.tsx`, `App.tsx`.

### Etapa 3 — Verificação (`verifier` + QA no navegador pelo `coordinator`)
- Reinstalação limpa de `frontend/node_modules/`, auditoria de segurança/LGPD, contratos ponta a ponta, `typecheck`, `oxlint src`, `build` e QA visual/funcional desktop + mobile.

## Task Breakdown

| Etapa | Worker | Escopo | Status |
| --- | --- | --- | --- |
| Etapa 1 | `foundation` | Plano, migration 009, Edge Function de e-mail, tipos, `maintenanceService.ts`, restauração dos 4 arquivos e patch `sigmanu:refresh:tickets` (#21) | Concluída |
| Etapa 2A | `qr-and-exec` | Fluxo QR Code de abertura e execução mobile-first de coletas | Concluída |
| Etapa 2B | `bi-and-crud` | Dashboard `residuos_dash` e CRUD `residuos_tipos` | Concluída |
| Etapa 2C | `board-and-shell` | Kanban, Tabela, Conferência e navegação do Shell | Concluída |
| Etapa 3 | `verifier` + `coordinator` | Segurança/LGPD, contratos, `typecheck`, `oxlint src`, `build` pós-patch e QA visual no navegador | Concluída |

## ✅ PHASE X COMPLETE

### 1. Checks Estáticos & Build (`frontend/`)
- **`npm run typecheck` (`tsc -b`) → `TYPECHECK_EXIT=0`** (0 erros; validado pós-reinstalação de `node_modules/` e pós-patch #21).
- **`.\\node_modules\\.bin\\oxlint.cmd src` → `OXLINT_SRC_EXIT=0`** (`Found 71 warnings and 0 errors. Finished in 48ms on 37 files with 116 rules using 20 threads.`; `maintenanceService.ts` pós-patch #21: `Found 0 warnings and 0 errors.`).
  - *Nota:* `package.json` mantém `"lint": "oxlint"` sem escopo `src` e `.oxlintrc.json` não tem `ignorePatterns` — não alterado por escopo.
- **`npm run build` (`vite build`) pós-patch #21 → `BUILD_EXIT=0`** (`✓ 2973 modules transformed.`, `✓ built in 2.28s`):
  - `dist/assets/WasteTypesCrud-BbpsuU1I.js` — `10.49 kB │ gzip: 2.99 kB`
  - `dist/assets/WasteDashboard-D4fK5cSg.js` — `28.80 kB │ gzip: 7.42 kB`
  - `dist/assets/index-BfdKgcHT.js` — `449.72 kB │ gzip: 124.55 kB`
  - `dist/assets/index--HTzrI1C.css` — `56.27 kB │ gzip: 9.65 kB`
- **Scan roxo/violeta (`#7c3aed`, `#9333ea`, `#8b5cf6`, `violet-`, `purple-`)**: 0 ocorrências novas em `git diff` e nos componentes novos `WasteDashboard.tsx` / `WasteTypesCrud.tsx`.

### 2. Auditoria de Segurança & LGPD (`wdk-seguranca-lgpd`)
- `supabase/migrations/009_waste_collection.sql`:
  - Policies `TO anon` (`waste_types_select_public_active`, `os_insert_qr_public`) sem `public.current_user_role()`.
  - `DROP FUNCTION IF EXISTS public.create_public_service_order(...)` (17 params) coincide exatamente com `002_public_os_rpc.sql`.
  - RPC recriada (18 params) com `SECURITY DEFINER SET search_path = public`, sanitização de strings vazias, validação de `>= 1` tipo e `p_fotos_count >= 1`, `REVOKE ALL FROM PUBLIC` / `GRANT EXECUTE TO anon, authenticated`.
  - View `public.vw_residuos_por_tipo` com `WITH (security_invoker = true)` e `REVOKE ALL FROM PUBLIC, anon`.
  - Constraints CHECK de `categoria` e `finalidade` recriadas com `COLETA_RESIDUOS` e `COLETA`.
- `supabase/functions/send-os-email/index.ts`: `Tipos de Resíduo` passa por `escapeHtml(d.label)` / `escapeHtml(d.value)`; `highlightBody` vazio é omitido automaticamente.
- Segredos/PII: 0 segredos hardcoded; tickets demo (`os-demo-0006/0007/0008`) usam apenas dados fictícios.

### 3. Contratos Ponta a Ponta & QA Visual no Navegador (`http://localhost:5173/`, `1280x800` e `390x844`)
- `PublicQRForm` (`?localId=SL-01`): 4 categorias, `Coleta Resíduos` oculta `Finalidade` e campos de equipamento, exibe os 10 tipos (destaque vermelho para `Resíduos contaminados e perigosos`), descrição opcional sem `required`, foto 1/6 obrigatória, botão `"Solicitar Coleta de Resíduos"`, tema Claro↔Escuro OK, Mobile `390x844` em grid `2x2` e chips `40px` sem overflow horizontal.
- `KanbanBoard`: exibe 3 O.S. `Coleta Resíduos` (`2026-0006/0007/0008`) com badge teal e chips coloridos.
- `WasteDashboard` (`Painel de Resíduos`): 5 KPIs (`Total 3`, `Abertas 2`, `Ocorrências p/ Tipo 5`, `MTTR 24h`, `HHT 1.3h`), 4 gráficos Recharts, cross-filter clicável (`Cobre` 3→1; `Limpar tudo` 1→3), tema escuro OK.
- `WasteTypesCrud` (`Tipos de Resíduos`): 10 tipos listados com ordem, cor, ações e badge `Perigoso`; modal abre e fecha via `Escape`.
- `OfficialExecutionView` (`Minhas O.S.`): patch #21 corrigiu refresh na mesma aba no modo demo (`FR.7.94-36/2026-0002` transitou instantaneamente para `EM EXECUCAO` com cronômetro); coletas `2026-0006/0007` exibem `0/1 obrigatório` (foto) e `2. Observações da coleta (opcional)` com presets rápidos.
- Console/Rede: **0 erros no console** e **0 requisições HTTP 4xx/5xx**.

### Checklist Final
- [x] Todos os checks de código, build, segurança/LGPD e QA no navegador aprovados.
- [x] Nenhum push/deploy realizado.
- [ ] Passos operacionais pós-entrega (fora do sandbox): criar branch `feat/coleta-residuos` (ainda em `main`), aplicar `009_waste_collection.sql` no Supabase e re-implantar `send-os-email`.
