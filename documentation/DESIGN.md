# DESIGN.md — SIG-Manu v2.1 (SENAI Ourinhos 7.94)

## Conceito Visual
**Painel de Instrumentos de Precisão Industrial**: layout técnico limpo, hierarquia forte por barra lateral (Sidebar retrátil / Drawer mobile), bordas nítidas e contraste elevado para leitura rápida em oficinas, laboratórios e desktop da gestão.

## Paleta Oficial (`wdk-senai`)
- **Primária (Vermelho SENAI):** `#b01020` (hover `#8f0d19`) / Dark `#EF4444`
- **Secundária (Azul Institucional):** `#004B8D` / Dark `#38BDF8`
- **Tema Claro:** fundo `#edeef2`, superfície `#ffffff`, borda `#d8d9e0`, texto principal `#0f172a`, texto secundário `#374151` / `#4b5563`.
- **Tema Escuro:** fundo `#0B0F19`, superfície `#111827`, borda `#1e293b`, texto principal `#F1F5F9`, texto secundário `#94A3B8`.

## Tipografia
- **Interface / Títulos:** `Inter`, system-ui, -apple-system, sans-serif
- **Códigos / Protocolos / NIFs / HHT:** `JetBrains Mono`, monospace

## Arquitetura de Navegação
- **Topbar minimalista:** botão hambúrguer (toggle sidebar desktop / drawer mobile), título da seção atual, botão **Abrir O.S. (QR)**, sino de notificações, alternador de tema Claro/Escuro e badge do usuário.
- **Sidebar agrupada:**
  - *Operação:* Quadro Kanban, Visão Tabela
  - *Análise:* Indicadores & HHT
  - *QR Codes:* Central de QR Codes & PDF
  - *Cadastros:* Ambientes & Salas, Grau de Necessidade, Usuários
  - *Sistema:* Config. Notificações, Sair

## Motion & Acessibilidade
- Transições suaves baseadas em `transform`/`opacity` (`200ms cubic-bezier(0.22, 1, 0.36, 1)`) com respeito a `prefers-reduced-motion: reduce`.
- Tap targets mínimos `>= 40px` em mobile, `aria-label` em todos os botões de ícone e suporte a tecla `Esc` para fechar o drawer.
