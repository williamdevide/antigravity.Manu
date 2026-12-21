# Changelog — SIG-Manu (SENAI Ourinhos 7.94)

Todas as mudanças relevantes deste projeto são documentadas neste arquivo, seguindo **Semantic Versioning** e **Conventional Commits**.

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
