# HANDOFF — SIG-Manu v2.1.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Versão:** `2.1.0` (produção ativa em Supabase + Vercel).
- **Frontend:** React 19 + Vite 8 + Tailwind CSS 3.4 + `@supabase/supabase-js` + `jspdf` + `qrcode`.
- **Backend:** Express + Nodemailer (`/api/health`, `/api/notify/ticket-opened`, `/api/notify/ticket-completed`).
- **Conformidade SENAI:** `documentation/senai/PSI.pdf`, `IAG.pdf` e `documentation/DESIGN.md` presentes; zero segredos ou `.env` rastreados.

## 2. O Que Foi Concluído Nesta Sessão
- **Navegação:** Menu hambúrguer com **Sidebar retrátil (desktop) / Drawer (mobile)** (`Sidebar.tsx`) organizando Operação, Análise, QR Codes, Cadastros e Sistema.
- **CRUDs Completos:**
  - `EnvironmentsCrud.tsx` — salas, oficinas, laboratórios e Unidades Móveis (criar, editar, ativar/desativar, excluir, testar QR).
  - `UrgencyTagsCrud.tsx` — etiquetas de grau de necessidade com cor personalizada, nível (1–5), SLA e preview ao vivo.
  - `UsersCrud.tsx` — gestão de usuários (`supervisor`, `auxiliar`, `gestao`) usando RPCs `admin_create_user` e `admin_update_user` (`003_admin_cruds_rpc.sql`).
- **Central de QR Codes & PDF:** `QRCodeCenter.tsx` + `qrPdfExport.ts` gerando PDF A4 em grade 2×3 com marca SENAI e borda de recorte.
- **Correção anterior integrada:** `002_public_os_rpc.sql` (`create_public_service_order` `SECURITY DEFINER`) resolvendo erro RLS na abertura pública via QR Code.

## 3. Infraestrutura Publicada
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`).
- **Vercel:** `https://sig-manu-senai-ourinhos.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v2.1.0`).

## 4. Próximos Passos
1. Trocar a senha temporária inicial dos 3 usuários no primeiro acesso.
2. Cadastrar os demais usuários e ambientes reais diretamente pelas telas **Cadastros → Usuários / Ambientes & Salas**.
3. Exportar o PDF pela **Central de QR Codes**, imprimir e fixar nas salas e Unidades Móveis.
4. Configurar variáveis `SMTP_*` caso queira envio real de e-mail em produção pelo `/backend`.
