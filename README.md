<div align="center">

# SIG-Manu v2.0 | Sistema de Gestão de Manutenção — SENAI Ourinhos
### Plataforma Inteligente de Ordens de Serviço (FR.7.94-36) • Supabase • HHT & Indicadores

[![Developed with Google Antigravity](https://img.shields.io/badge/Developed%20with-Google%20Antigravity-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://deepmind.google)
[![SENAI Ourinhos](https://img.shields.io/badge/SENAI-Ourinhos%207.94-b01020?style=for-the-badge)](https://ourinhos.sp.senai.br/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%7C%20RLS%20%7C%20Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express%20SMTP-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)

[Português](#-sobre-o-projeto) | [English](#-about-the-project)

---
</div>

## Sobre o Projeto

O **SIG-Manu v2.0** é a plataforma de manutenção predial, de equipamentos e de unidades móveis da **Escola SENAI de Ourinhos (7.94)**, modelada a partir da ficha oficial **FR.7.94-36** e em conformidade com a **PSI v.05** e a **Política de IAG do SENAI-SP** (`documentation/senai/`).

### Principais Funcionalidades
- **Abertura Pública via QR Code (Mobile-First):** Cada sala, laboratório, oficina ou **Unidade Móvel** possui uma placa QR Code apontando para `/?localId=<CODIGO>`. Professores e usuários abrem a O.S. sem precisar de login (informando Nome, NIF e E-mail institucional), selecionam **Predial / Equipamento (com patrimônio opcional) / Unidade Móvel** e anexam **1 ou mais fotos obrigatórias** (comprimidas automaticamente).
- **Fluxo Operacional em 4 Perfis:**
  - **Solicitante:** abre a O.S. pelo QR Code e recebe confirmação/aviso por e-mail quando aprovada.
  - **Supervisor de Manutenção:** realiza triagem, avalia a necessidade, aplica **etiquetas de urgência**, designa um ou mais Auxiliares, vistoria as fotos (Antes × Depois) e aprova ou devolve com pendências.
  - **Auxiliar de Manutenção:** executa a demanda, registra **apontamentos manuais de Data, Hora Início e Hora Término** (base da **HHT**), lista materiais/peças, anexa fotos de conclusão e devolve ao Supervisor.
  - **Gestão:** acompanha tudo em tempo real, recebe avisos na abertura e na aprovação final e analisa os indicadores.
- **Painel de Indicadores & HHT:** KPIs de atendimentos, **Hora-Homem Trabalhada (HHT)** total e por auxiliar, MTTR, urgentes, distribuição por status/categoria/finalidade, ranking de ambientes e exportação CSV.
- **Notificações E-mail + In-App:** API Node.js/Express com Nodemailer (`/api/notify/ticket-opened` e `/api/notify/ticket-completed`) + central de notificações em tempo real no cabeçalho.
- **Supabase + Modo Demonstração Local:** Migrations SQL completas em `supabase/migrations/001_initial_schema.sql` (PostgreSQL, RLS, Storage `os-photos`, Views de BI, RPC pública `get_public_os_status` e Realtime) com fallback automático em `localStorage` enquanto `.env` não estiver preenchido.
- **Temas Claro e Escuro:** Paleta institucional SENAI (`#b01020` / `#004B8D`) com alto contraste nos dois temas.

---

## About the Project

**SIG-Manu v2.0** is the building, equipment, and mobile unit maintenance platform for **SENAI Ourinhos (7.94)**, based on official form **FR.7.94-36** and aligned with SENAI-SP **PSI v.05** and **LGPD** compliance.

### Key Features
- **Public QR Code Intake (Mobile-First):** Room and Mobile Unit QR Codes link directly to `/?localId=<CODE>`. Users submit tickets without login (Name, NIF, institutional email), pick **Building / Equipment (optional asset tag) / Mobile Unit**, and attach **1+ required photos** (client-side compressed).
- **4-Role Workflow:** Requester, Maintenance Supervisor (triage, urgency tags, multi-assignee dispatch, final approval), Maintenance Technician (manual **date/start/end** time logs for **HHT**, materials, completion photos), and Management (real-time visibility, alerts, and analytics).
- **Analytics & Man-Hour Dashboard (HHT):** Total orders, HHT totals, MTTR, urgency counters, breakdowns by status/category/purpose, technician HHT ranking, room demand ranking, and CSV export.
- **Supabase Architecture:** Full PostgreSQL schema, RLS policies, Storage bucket (`os-photos`), BI views, and Realtime subscriptions, with automatic local demo fallback until `.env` credentials are provided.

---

## Processo com IA & Skills Utilizadas
Desenvolvido com **Google Antigravity** utilizando o ecossistema **WDK Pack**:
- **Skills:** `wdk-agente`, `wdk-senai`, `wdk-total`, `wdk-seguranca-lgpd`
- **Subagentes:** `browser` (QA visual/funcional em Desktop e Mobile)

---

## Estrutura do Projeto

```text
├── documentation/
│   ├── HANDOFF.md                      # Continuidade rápida entre sessões/máquinas
│   └── senai/                          # PSI.pdf e IAG.pdf oficiais SENAI-SP
├── supabase/
│   ├── migrations/001_initial_schema.sql
│   └── seed.sql
├── frontend/                           # React 19 + Vite + Tailwind + Supabase JS
│   └── src/
│       ├── components/                 # PublicQRForm, KanbanBoard, AnalyticsDashboard, TicketDetailModal, RoomQRManager, Navbar, SettingsModal
│       ├── contexts/                   # AuthContext, ThemeContext
│       ├── services/                   # supabaseClient, maintenanceService
│       ├── types/                      # Contratos TypeScript
│       └── utils/                      # imageCompress
├── backend/                            # Express + Nodemailer (notificações SMTP)
│   └── src/
│       ├── server.ts
│       └── services/mailService.ts
├── .env.example
└── package.json
```

---

## Como Executar / Getting Started

```bash
# 1. Configure variáveis de ambiente (opcional para modo demo local)
cp .env.example .env
cp frontend/.env.example frontend/.env

# 2. (Opcional) No Supabase, execute:
#    - supabase/migrations/001_initial_schema.sql
#    - supabase/seed.sql

# 3. Frontend
cd frontend
npm install
npm run dev

# 4. Backend (notificações SMTP)
cd ../backend
npm install
npm run dev
```

<div align="center">
  <sub>Desenvolvido com <b>Google Antigravity</b> para a <b>Escola SENAI de Ourinhos (7.94)</b>.</sub>
</div>
