# HANDOFF — SIG-Manu v2.2.0 (SENAI Ourinhos 7.94)

## 1. Estado Atual e Versão
- **Versão:** `2.2.0` (produção ativa em Supabase + Vercel).
- **Supabase:** `sig-manu-senai-ourinhos` (`hrwsgtvsscovlaqeouee`, `sa-east-1`, `ACTIVE_HEALTHY`) com **11 tabelas** no `supabase_realtime`.
- **Vercel:** `https://sig-manu-senai-ourinhos.vercel.app` (`prj_vzl4GdltwSw9qUbExNAMYaPQlYRm`).
- **GitHub:** `https://github.com/williamdevide/antigravity.Manu` (`main`, tag `v2.2.0`).

## 2. Novidades v2.2.0
- **Realtime completo sem F5:** `profiles`, `environments`, `urgency_tags`, `service_orders`, `service_order_assignees`, `service_order_photos`, `service_order_materials`, `work_logs`, `in_app_notifications`, `role_definitions` e `cleaning_logs` + event bus local e re-subscription pós-login.
- **Mobile-first Auxiliar (`AuxiliarMobileView.tsx`):** fila touch-friendly em tempo real com botões de 1-clique (`Iniciar`, `Falta Peça`, `HHT / Fotos / Concluir`).
- **Hierarquia estrita + CRUD de Cargos (`RolesCrud.tsx`):**
  - `admin` gerencia todos, cria/edita `admin` e personaliza nomes/cores dos cargos (`role_definitions`).
  - `gestao` gerencia `gestao`, `supervisor`, `auxiliar`, `limpeza` (sem ver/editar `admin`).
  - `supervisor` gerencia `supervisor`, `auxiliar`, `limpeza`.
  - `auxiliar` e `limpeza` editam apenas o próprio perfil.
- **Módulo Limpeza (`CleaningMobileView.tsx` + `CleaningDashboard.tsx`):** iniciar, cronometrar, finalizar ou cancelar (enquanto aberta) via QR Code + dashboard por ambiente, profissional, data, tempo médio e exportação CSV.

## 3. Usuários Iniciais Ativos (Supabase Auth)
- `admin`: `williamdevide@gmail.com` (NIF `10001`)
- `gestao`: `gestao.ourinhos@sp.senai.br` (NIF `30001`)
- `supervisor`: `supervisor.ourinhos@sp.senai.br` (NIF `10002`)
- `auxiliar`: `auxiliar.ourinhos@sp.senai.br` (NIF `20001`)
- `limpeza`: `limpeza.ourinhos@sp.senai.br` (NIF `40001`)

## 4. Próximos Passos
1. Trocar as senhas temporárias iniciais no primeiro acesso.
2. Cadastrar equipe real de manutenção e limpeza pela tela **Cadastros → Usuários**.
3. Imprimir os QR Codes pela **Central de QR Codes** (usados tanto para abertura de O.S. quanto para início/fim de limpeza).
