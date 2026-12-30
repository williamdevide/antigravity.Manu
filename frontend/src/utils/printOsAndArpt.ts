import {
  ArptData,
  AssigneeRole,
  EquipmentAuthStatus,
  FinalidadeServico,
  OsCategory,
  Prioridade,
  StatusMaterial,
  Ticket,
  TicketStatus,
  UrgencyTag,
  WasteCollectionSettings,
} from '../types';

// =============================================================================
// SEGURANÇA: ESCAPE HTML & SANITIZAÇÃO DE URLs (PREVENÇÃO DE XSS NA IMPRESSÃO)
// =============================================================================

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImageUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  // Bloqueia data:image/svg+xml para evitar scripts embutidos em SVG
  if (/^data:image\/(png|jpe?g|webp|gif|avif|bmp)[;,]/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

// =============================================================================
// LABELS & FORMATAÇÃO PT-BR
// =============================================================================

const STATUS_LABELS: Record<TicketStatus, string> = {
  novo: 'Novo (Triagem)',
  aguardando_autorizacao: 'Aguardando Autorização',
  em_cotacao_terceiro: 'Em Cotação (Terceiro)',
  planejado: 'Planejado',
  em_execucao: 'Em Execução',
  aguardando_material: 'Aguardando Material',
  aguardando_aprovacao: 'Aguardando Aprovação',
  finalizado: 'Finalizado',
  reprovado: 'Devolvido / Pendência',
  cancelado: 'Cancelado',
};

const CATEGORY_LABELS: Record<OsCategory, string> = {
  PREDIAL: 'Manutenção Predial',
  EQUIPAMENTO: 'Equipamento / Máquina',
  UNIDADE_MOVEL: 'Unidade Móvel',
  TRANSPORTE: 'Transporte / Logística',
  COLETA_RESIDUOS: 'Coleta de Resíduos',
};

const FINALIDADE_LABELS: Record<FinalidadeServico, string> = {
  PREDITIVA: 'Preditiva',
  PREVENTIVA: 'Preventiva',
  CORRETIVA: 'Corretiva',
  MELHORIA: 'Melhoria',
  COLETA: 'Coleta',
  INSTALACAO: 'Instalação',
  DESINSTALACAO: 'Desinstalação',
  TRANSPORTE: 'Transporte',
};

const PRIORITY_LABELS: Record<Prioridade, string> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
  URGENTE: 'Urgente',
  EMERGENCIA: 'Emergência',
};

const AUTH_STATUS_LABELS: Record<EquipmentAuthStatus, string> = {
  NAO_APLICAVEL: 'Não aplicável',
  PENDENTE: 'Pendente da Gestão',
  EM_COTACAO: 'Em Cotação (Terceiro)',
  APROVADO_INTERNO: 'Aprovado — Execução Interna',
  APROVADO_TERCEIRO: 'Aprovado — Terceirizado',
  RECUSADO: 'Recusado pela Gestão',
};

const MATERIAL_STATUS_LABELS: Record<StatusMaterial, string> = {
  SOLICITADO: 'Solicitado',
  EM_COTACAO: 'Em Cotação',
  COMPRADO: 'Comprado',
  DISPONIVEL_ESTOQUE: 'Disponível em Estoque',
  UTILIZADO: 'Utilizado',
};

const WEEKDAY_LABELS: Record<string, string> = {
  SEG: 'Segunda',
  TER: 'Terça',
  QUA: 'Quarta',
  QUI: 'Quinta',
  SEX: 'Sexta',
  SAB: 'Sábado',
  DOM: 'Domingo',
};

function formatDateBR(value?: string | null): string {
  if (!value) return '—';
  const raw = String(value).trim();
  const dateOnlyMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    return `${dateOnlyMatch[3]}/${dateOnlyMatch[2]}/${dateOnlyMatch[1]}`;
  }
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleDateString('pt-BR');
}

function formatDateTimeBR(value?: string | null): string {
  if (!value) return '—';
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return formatDateBR(raw);
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatCurrencyBRL(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value));
}

function safeHexColor(hex?: string | null, fallback = '#475569'): string {
  if (!hex || typeof hex !== 'string') return fallback;
  const trimmed = hex.trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed) ? trimmed : fallback;
}

function getTodayYmd(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function openPrintWindow(title: string, html: string): void {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) {
    window.alert(
      'Não foi possível abrir a janela de impressão. Verifique se o navegador bloqueou pop-ups para este site.'
    );
    return;
  }

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.document.title = title;

  // Liga botões da barra flutuante sem depender de JS inline
  const bindToolbar = () => {
    const printBtn = win.document.getElementById('sig-print-btn');
    const closeBtn = win.document.getElementById('sig-close-btn');
    printBtn?.addEventListener('click', () => {
      try {
        win.focus();
        win.print();
      } catch {
        // ignora erro de impressão cancelada
      }
    });
    closeBtn?.addEventListener('click', () => {
      try {
        win.close();
      } catch {
        // ignora
      }
    });
  };

  bindToolbar();

  // Disparo seguro de impressão após renderização e carregamento das imagens
  let printed = false;
  const triggerPrint = () => {
    if (printed || win.closed) return;
    printed = true;
    try {
      win.focus();
      win.print();
    } catch {
      // ignora
    }
  };

  win.addEventListener('load', () => {
    win.setTimeout(triggerPrint, 250);
  });
  win.setTimeout(triggerPrint, 700);
}

// =============================================================================
// CSS BASE A4 INSTITUCIONAL SENAI OURINHOS (UNIDADE 7.94)
// =============================================================================

const BASE_PRINT_STYLES = `
  @page {
    size: A4 portrait;
    margin: 10mm 11mm;
  }
  * {
    box-sizing: border-box;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #e2e8f0;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 11px;
    line-height: 1.4;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 50;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 18px;
    background: #0f172a;
    color: #ffffff;
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.25);
  }
  .toolbar-info {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }
  .toolbar-actions {
    display: flex;
    gap: 8px;
  }
  .btn-print {
    appearance: none;
    border: none;
    border-radius: 8px;
    padding: 8px 16px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    background: #b01020;
    color: #ffffff;
  }
  .btn-print:hover {
    background: #8f0d1a;
  }
  .btn-close {
    appearance: none;
    border: 1px solid #475569;
    border-radius: 8px;
    padding: 8px 14px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    background: transparent;
    color: #e2e8f0;
  }
  .btn-close:hover {
    background: #1e293b;
  }
  .sheet {
    width: 190mm;
    min-height: 277mm;
    margin: 16px auto;
    padding: 8mm 9mm;
    background: #ffffff;
    border-radius: 6px;
    box-shadow: 0 10px 30px rgba(15, 23, 42, 0.14);
  }
  .doc-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 10px;
    border-bottom: 3px solid #b01020;
    margin-bottom: 12px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand-mark {
    width: 44px;
    height: 44px;
    border-radius: 8px;
    background: #b01020;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .brand-title {
    font-size: 15px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.01em;
    margin: 0;
  }
  .brand-subtitle {
    font-size: 10px;
    font-weight: 600;
    color: #475569;
    margin: 1px 0 0 0;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .doc-id-box {
    text-align: right;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-left: 4px solid #004B8D;
    border-radius: 6px;
    padding: 6px 10px;
    min-width: 170px;
  }
  .doc-id-label {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    color: #64748b;
    letter-spacing: 0.05em;
  }
  .doc-id-num {
    font-size: 13px;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
  .doc-id-meta {
    font-size: 9px;
    color: #475569;
    margin-top: 1px;
  }
  .section {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    margin-bottom: 9px;
    overflow: hidden;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #f1f5f9;
    border-bottom: 1px solid #cbd5e1;
    padding: 5px 10px;
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #1e293b;
  }
  .section-head.accent-red {
    background: #fef2f2;
    border-bottom-color: #fecaca;
    color: #991b1b;
  }
  .section-head.accent-blue {
    background: #eff6ff;
    border-bottom-color: #bfdbfe;
    color: #004B8D;
  }
  .section-head.accent-amber {
    background: #fffbeb;
    border-bottom-color: #fde68a;
    color: #92400e;
  }
  .section-head.accent-emerald {
    background: #ecfdf5;
    border-bottom-color: #a7f3d0;
    color: #065f46;
  }
  .section-body {
    padding: 8px 10px;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px 12px;
  }
  .grid-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px 12px;
  }
  .grid-4 {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 7px 10px;
  }
  .field-label {
    font-size: 8.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
    margin-bottom: 1px;
  }
  .field-value {
    font-size: 11px;
    font-weight: 600;
    color: #0f172a;
    word-break: break-word;
  }
  .field-value.pre {
    white-space: pre-wrap;
    font-weight: 400;
    line-height: 1.45;
  }
  .badge {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 700;
    line-height: 1.3;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #1e293b;
    margin: 1px 3px 1px 0;
  }
  .badge-executor {
    background: #004B8D;
    border-color: #004B8D;
    color: #ffffff;
  }
  .badge-auxiliar {
    background: #f1f5f9;
    border-color: #94a3b8;
    color: #334155;
  }
  .badge-nr {
    background: #b01020;
    border-color: #b01020;
    color: #ffffff;
    font-size: 9.5px;
    padding: 3px 8px;
  }
  .badge-selected {
    background: #059669;
    border-color: #059669;
    color: #ffffff;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10px;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 4px 7px;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: #f8fafc;
    font-size: 8.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #475569;
  }
  tr.row-highlight td {
    background: #ecfdf5;
    font-weight: 600;
  }
  .text-right {
    text-align: right;
  }
  .muted {
    color: #64748b;
    font-style: italic;
    font-size: 10px;
  }
  .photo-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .photo-card {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    overflow: hidden;
    background: #f8fafc;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .photo-card img {
    display: block;
    width: 100%;
    height: 92px;
    object-fit: cover;
  }
  .photo-caption {
    padding: 3px 6px;
    font-size: 8.5px;
    font-weight: 700;
    color: #475569;
    text-transform: uppercase;
    text-align: center;
    background: #ffffff;
    border-top: 1px solid #e2e8f0;
  }
  .checklist {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px 12px;
  }
  .check-item {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 10.5px;
    padding: 2px 0;
  }
  .check-box {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 13px;
    height: 13px;
    border: 1.5px solid #0f172a;
    border-radius: 2px;
    background: #b01020;
    color: #ffffff;
    font-size: 9px;
    font-weight: 900;
    flex-shrink: 0;
    margin-top: 1px;
  }
  .loto-box {
    border: 1.5px dashed #d97706;
    background: #fffbeb;
    border-radius: 5px;
    padding: 7px 10px;
    font-size: 10.5px;
    white-space: pre-wrap;
    color: #78350f;
    font-weight: 600;
  }
  .signatures {
    display: grid;
    gap: 14px;
    margin-top: 14px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .signatures.cols-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .signatures.cols-4 {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .sig-box {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 10px 8px 8px;
    min-height: 78px;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    text-align: center;
    background: #fcfcfd;
  }
  .sig-line {
    border-top: 1px solid #334155;
    padding-top: 4px;
    margin-top: 28px;
  }
  .sig-name {
    font-size: 10px;
    font-weight: 700;
    color: #0f172a;
  }
  .sig-role {
    font-size: 8.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
  }
  .doc-footer {
    margin-top: 12px;
    padding-top: 6px;
    border-top: 1px solid #cbd5e1;
    display: flex;
    justify-content: space-between;
    font-size: 8.5px;
    color: #64748b;
  }
  @media print {
    html, body {
      background: #ffffff;
    }
    .no-print {
      display: none !important;
    }
    .sheet {
      width: auto;
      min-height: 0;
      margin: 0;
      padding: 0;
      border-radius: 0;
      box-shadow: none;
    }
  }
`;

const BRAND_LOGO_SVG = `
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
  </svg>
`;

// =============================================================================
// 1. IMPRESSÃO A4 DA ORDEM DE SERVIÇO (O.S.)
// =============================================================================

export function printServiceOrderDocument(
  ticket: Ticket,
  opts?: { urgencyTags?: UrgencyTag[]; wasteConfig?: WasteCollectionSettings }
): void {
  const statusLabel = STATUS_LABELS[ticket.status] || ticket.status;
  const categoryLabel = CATEGORY_LABELS[ticket.categoria] || ticket.categoria;
  const finalidadeLabel = FINALIDADE_LABELS[ticket.finalidade] || ticket.finalidade;
  const priorityLabel = PRIORITY_LABELS[ticket.prioridade] || ticket.prioridade;
  const generatedAt = new Date().toLocaleString('pt-BR');

  const tagByNameOrId = new Map<string, UrgencyTag>();
  (opts?.urgencyTags || []).forEach((tag) => {
    tagByNameOrId.set(tag.id.toLowerCase(), tag);
    tagByNameOrId.set(tag.nome.toLowerCase(), tag);
    tagByNameOrId.set(tag.slug.toLowerCase(), tag);
  });

  const tagsHtml =
    ticket.etiquetas && ticket.etiquetas.length > 0
      ? ticket.etiquetas
          .map((tagName) => {
            const meta = tagByNameOrId.get(tagName.toLowerCase());
            const color = safeHexColor(meta?.corHex, '#334155');
            return `<span class="badge" style="border-color:${escapeHtml(color)};color:${escapeHtml(
              color
            )};background:${escapeHtml(color)}14;">${escapeHtml(tagName)}</span>`;
          })
          .join('')
      : '<span class="muted">Sem etiquetas</span>';

  // Bloco condicional: EQUIPAMENTO
  let equipmentSectionHtml = '';
  if (ticket.categoria === 'EQUIPAMENTO') {
    const auth = ticket.autorizacao;
    const authStatus = auth?.status || 'NAO_APLICAVEL';
    const authLabel = AUTH_STATUS_LABELS[authStatus] || authStatus;
    const isThirdParty =
      authStatus === 'APROVADO_TERCEIRO' ||
      authStatus === 'EM_COTACAO' ||
      Boolean(auth?.terceiroEmpresa || auth?.terceiroSapProcesso || auth?.terceiroValorFinal);

    const quotes = auth?.quotes || [];
    const quotesTableHtml =
      quotes.length > 0
        ? `
          <div style="margin-top:8px;">
            <div class="field-label" style="margin-bottom:3px;">Orçamentos / Cotações Registradas</div>
            <table>
              <thead>
                <tr>
                  <th>Fornecedor</th>
                  <th>CNPJ</th>
                  <th>Prazo</th>
                  <th class="text-right">Valor</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                ${quotes
                  .map(
                    (q) => `
                  <tr class="${q.selecionada ? 'row-highlight' : ''}">
                    <td>${escapeHtml(q.fornecedor)}${
                      q.observacoes
                        ? `<div style="font-size:8.5px;color:#475569;">${escapeHtml(q.observacoes)}</div>`
                        : ''
                    }</td>
                    <td>${escapeHtml(q.cnpj || '—')}</td>
                    <td>${escapeHtml(q.prazoExecucao || '—')}</td>
                    <td class="text-right">${escapeHtml(formatCurrencyBRL(q.valor))}</td>
                    <td>${
                      q.selecionada
                        ? '<span class="badge badge-selected">Vencedora</span>'
                        : '<span class="badge">Cotada</span>'
                    }</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        : '';

    const thirdPartyHtml = isThirdParty
      ? `
        <div class="grid-4" style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
          <div>
            <div class="field-label">Empresa Vencedora</div>
            <div class="field-value">${escapeHtml(auth?.terceiroEmpresa || '—')}</div>
          </div>
          <div>
            <div class="field-label">Nº Processo SAP</div>
            <div class="field-value">${escapeHtml(auth?.terceiroSapProcesso || '—')}</div>
          </div>
          <div>
            <div class="field-label">Valor Final</div>
            <div class="field-value">${escapeHtml(formatCurrencyBRL(auth?.terceiroValorFinal))}</div>
          </div>
          <div>
            <div class="field-label">Período Previsto</div>
            <div class="field-value">${
              auth?.terceiroPeriodoInicio || auth?.terceiroPeriodoFim
                ? `${escapeHtml(formatDateBR(auth?.terceiroPeriodoInicio))} a ${escapeHtml(
                    formatDateBR(auth?.terceiroPeriodoFim)
                  )}`
                : '—'
            }</div>
          </div>
        </div>
      `
      : '';

    equipmentSectionHtml = `
      <div class="section">
        <div class="section-head accent-blue">
          <span>Dados do Equipamento &amp; Autorização da Gestão</span>
          <span>${escapeHtml(authLabel)}</span>
        </div>
        <div class="section-body">
          <div class="grid-3">
            <div>
              <div class="field-label">Equipamento / Máquina</div>
              <div class="field-value">${escapeHtml(ticket.equipamento?.nome || '—')}</div>
            </div>
            <div>
              <div class="field-label">Patrimônio</div>
              <div class="field-value">${escapeHtml(ticket.equipamento?.patrimonio || '—')}</div>
            </div>
            <div>
              <div class="field-label">Nº de Série</div>
              <div class="field-value">${escapeHtml(ticket.equipamento?.serie || '—')}</div>
            </div>
          </div>
          ${
            auth?.autorizadoPorNome || auth?.autorizadoEm || auth?.observacoes
              ? `
            <div class="grid-3" style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
              <div>
                <div class="field-label">Deliberado por</div>
                <div class="field-value">${escapeHtml(auth?.autorizadoPorNome || '—')}</div>
              </div>
              <div>
                <div class="field-label">Data da Deliberação</div>
                <div class="field-value">${escapeHtml(formatDateTimeBR(auth?.autorizadoEm))}</div>
              </div>
              <div>
                <div class="field-label">Observações da Gestão</div>
                <div class="field-value">${escapeHtml(auth?.observacoes || '—')}</div>
              </div>
            </div>`
              : ''
          }
          ${thirdPartyHtml}
          ${quotesTableHtml}
        </div>
      </div>
    `;
  }

  // Bloco condicional: UNIDADE_MOVEL
  let mobileSectionHtml = '';
  if (ticket.categoria === 'UNIDADE_MOVEL') {
    const um = ticket.unidadeMovel;
    const isDesinstalacao = ticket.finalidade === 'DESINSTALACAO';
    mobileSectionHtml = `
      <div class="section">
        <div class="section-head accent-blue">
          <span>Cronograma de Unidade Móvel</span>
          <span>${escapeHtml(isDesinstalacao ? 'Desinstalação / Saída' : 'Chegada / Instalação')}</span>
        </div>
        <div class="section-body">
          <div class="grid-3">
            <div>
              <div class="field-label">Local / Cidade / Empresa</div>
              <div class="field-value">${escapeHtml(um?.local || ticket.ambiente.localNome || '—')}</div>
            </div>
            ${
              isDesinstalacao
                ? `
              <div>
                <div class="field-label">Data de Desinstalação</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataDesinstalacao))}</div>
              </div>
              <div>
                <div class="field-label">Data de Saída</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataSaida))}</div>
              </div>`
                : `
              <div>
                <div class="field-label">Data de Chegada</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataChegada))}</div>
              </div>
              <div>
                <div class="field-label">Data de Instalação</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataInstalacao))}</div>
              </div>`
            }
          </div>
          ${
            !isDesinstalacao && (um?.dataDesinstalacao || um?.dataSaida)
              ? `
            <div class="grid-2" style="margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;">
              <div>
                <div class="field-label">Previsão de Desinstalação</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataDesinstalacao))}</div>
              </div>
              <div>
                <div class="field-label">Previsão de Saída</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataSaida))}</div>
              </div>
            </div>`
              : isDesinstalacao && (um?.dataChegada || um?.dataInstalacao)
                ? `
            <div class="grid-2" style="margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;">
              <div>
                <div class="field-label">Data de Chegada Registrada</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataChegada))}</div>
              </div>
              <div>
                <div class="field-label">Data de Instalação Registrada</div>
                <div class="field-value">${escapeHtml(formatDateBR(um?.dataInstalacao))}</div>
              </div>
            </div>`
                : ''
          }
        </div>
      </div>
    `;
  }

  // Bloco condicional: TRANSPORTE
  let transportSectionHtml = '';
  if (ticket.categoria === 'TRANSPORTE') {
    const tr = ticket.transporte;
    transportSectionHtml = `
      <div class="section">
        <div class="section-head accent-amber">
          <span>Dados de Transporte / Movimentação de Carga</span>
          <span>${escapeHtml(
            tr?.tipoCarga === 'EQUIPAMENTO'
              ? 'Carga: Equipamento'
              : tr?.tipoCarga === 'MATERIAL'
                ? 'Carga: Material'
                : 'Logística'
          )}</span>
        </div>
        <div class="section-body">
          <div class="grid-3">
            <div>
              <div class="field-label">Tipo de Carga</div>
              <div class="field-value">${escapeHtml(
                tr?.tipoCarga === 'EQUIPAMENTO'
                  ? 'Equipamento'
                  : tr?.tipoCarga === 'MATERIAL'
                    ? 'Material'
                    : '—'
              )}</div>
            </div>
            <div>
              <div class="field-label">Patrimônio</div>
              <div class="field-value">${escapeHtml(tr?.patrimonio || '—')}</div>
            </div>
            <div>
              <div class="field-label">Data / Hora Prevista</div>
              <div class="field-value">${escapeHtml(formatDateTimeBR(tr?.dataHora))}</div>
            </div>
          </div>
          <div class="grid-2" style="margin-top:7px;">
            <div>
              <div class="field-label">Origem</div>
              <div class="field-value">${escapeHtml(tr?.origem || '—')}</div>
            </div>
            <div>
              <div class="field-label">Destino</div>
              <div class="field-value">${escapeHtml(tr?.destino || '—')}</div>
            </div>
          </div>
          <div style="margin-top:7px;">
            <div class="field-label">Descrição da Carga</div>
            <div class="field-value pre">${escapeHtml(tr?.descricao || '—')}</div>
          </div>
        </div>
      </div>
    `;
  }

  // Bloco condicional: COLETA_RESIDUOS
  let wasteSectionHtml = '';
  if (ticket.categoria === 'COLETA_RESIDUOS') {
    const wasteCfg = opts?.wasteConfig;
    const wasteChips =
      ticket.residuosTipos && ticket.residuosTipos.length > 0
        ? ticket.residuosTipos
            .map((w) => `<span class="badge" style="border-color:#059669;color:#065f46;background:#ecfdf5;">${escapeHtml(w)}</span>`)
            .join('')
        : '<span class="muted">Não especificado</span>';

    const diasFormatados =
      wasteCfg?.diasSemana && wasteCfg.diasSemana.length > 0
        ? wasteCfg.diasSemana.map((d) => WEEKDAY_LABELS[d] || d).join(', ')
        : '';

    wasteSectionHtml = `
      <div class="section">
        <div class="section-head accent-emerald">
          <span>Coleta de Resíduos</span>
          <span>Segregação Ambiental</span>
        </div>
        <div class="section-body">
          <div>
            <div class="field-label">Tipos de Resíduos Selecionados</div>
            <div style="margin-top:2px;">${wasteChips}</div>
          </div>
          ${
            wasteCfg
              ? `
            <div class="grid-2" style="margin-top:8px;padding-top:8px;border-top:1px dashed #a7f3d0;">
              <div>
                <div class="field-label">Dias e Horários Permitidos</div>
                <div class="field-value">${escapeHtml(diasFormatados || '—')} • ${escapeHtml(
                  wasteCfg.horarioInicio
                )} às ${escapeHtml(wasteCfg.horarioFim)}${
                  wasteCfg.janelasExtras ? ` (${escapeHtml(wasteCfg.janelasExtras)})` : ''
                }</div>
              </div>
              <div>
                <div class="field-label">Orientações de Coleta</div>
                <div class="field-value" style="font-weight:400;">${escapeHtml(
                  wasteCfg.observacoes || '—'
                )}</div>
              </div>
            </div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  // Equipe designada destacando EXECUTOR / AUXILIAR
  const teamHtml =
    ticket.tecnicosDesignados && ticket.tecnicosDesignados.length > 0
      ? `
        <table>
          <thead>
            <tr>
              <th>Profissional</th>
              <th>NIF</th>
              <th>Papel na O.S.</th>
            </tr>
          </thead>
          <tbody>
            ${ticket.tecnicosDesignados
              .map((t) => {
                const papel: AssigneeRole = t.papel === 'AUXILIAR' ? 'AUXILIAR' : 'EXECUTOR';
                return `
                  <tr>
                    <td style="font-weight:600;">${escapeHtml(t.nome)}</td>
                    <td>${escapeHtml(t.nif || '—')}</td>
                    <td><span class="badge ${
                      papel === 'EXECUTOR' ? 'badge-executor' : 'badge-auxiliar'
                    }">${papel}</span></td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>`
      : '<span class="muted">Nenhum profissional designado até o momento.</span>';

  // Materiais
  const materialsHtml =
    ticket.materiais && ticket.materiais.length > 0
      ? `
        <table>
          <thead>
            <tr>
              <th>Descrição</th>
              <th class="text-right" style="width:65px;">Qtd.</th>
              <th style="width:140px;">Status</th>
              <th>Observação</th>
            </tr>
          </thead>
          <tbody>
            ${ticket.materiais
              .map(
                (m) => `
              <tr>
                <td style="font-weight:600;">${escapeHtml(m.descricao)}</td>
                <td class="text-right">${escapeHtml(m.quantidade)}</td>
                <td>${escapeHtml(MATERIAL_STATUS_LABELS[m.statusCompra] || m.statusCompra)}</td>
                <td>${escapeHtml(m.observacao || '—')}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '<span class="muted">Nenhum material ou insumo registrado.</span>';

  // Apontamentos HHT
  const workLogsHtml =
    ticket.workLogs && ticket.workLogs.length > 0
      ? `
        <table>
          <thead>
            <tr>
              <th style="width:82px;">Data</th>
              <th>Profissional</th>
              <th style="width:92px;">Horário</th>
              <th class="text-right" style="width:68px;">HHT (h)</th>
              <th>Observação</th>
            </tr>
          </thead>
          <tbody>
            ${ticket.workLogs
              .map(
                (wl) => `
              <tr>
                <td>${escapeHtml(formatDateBR(wl.dataExecucao))}</td>
                <td style="font-weight:600;">${escapeHtml(wl.auxiliarNome)}</td>
                <td>${escapeHtml(String(wl.horaInicio || '').slice(0, 5))} – ${escapeHtml(
                  String(wl.horaTermino || '').slice(0, 5)
                )}</td>
                <td class="text-right">${escapeHtml(Number(wl.horasTrabalhadas || 0).toFixed(2))}</td>
                <td>${escapeHtml(wl.observacao || '—')}</td>
              </tr>`
              )
              .join('')}
            <tr>
              <td colspan="3" class="text-right" style="font-weight:800;background:#f8fafc;">TOTAL HHT</td>
              <td class="text-right" style="font-weight:800;background:#f8fafc;">${escapeHtml(
                Number(ticket.totalHHT || 0).toFixed(2)
              )} h</td>
              <td style="background:#f8fafc;"></td>
            </tr>
          </tbody>
        </table>`
      : `<span class="muted">Nenhum apontamento de horas registrado. Total HHT: ${escapeHtml(
          Number(ticket.totalHHT || 0).toFixed(2)
        )} h</span>`;

  // Fotos antes / depois (somente https:// ou data:image/ seguro)
  const beforePhotos = (ticket.fotosAvaria || [])
    .map((u) => safeImageUrl(u))
    .filter((u): u is string => Boolean(u));
  const afterPhotos = (ticket.execucao?.fotosConclusao || [])
    .map((u) => safeImageUrl(u))
    .filter((u): u is string => Boolean(u));

  const photosSectionHtml =
    beforePhotos.length > 0 || afterPhotos.length > 0
      ? `
        <div class="section">
          <div class="section-head">
            <span>Registro Fotográfico (Antes / Depois)</span>
            <span>${beforePhotos.length + afterPhotos.length} foto(s)</span>
          </div>
          <div class="section-body">
            <div class="photo-grid">
              ${beforePhotos
                .map(
                  (url, i) => `
                <div class="photo-card">
                  <img src="${escapeHtml(url)}" alt="Foto de abertura ${i + 1}" />
                  <div class="photo-caption">Antes #${i + 1}</div>
                </div>`
                )
                .join('')}
              ${afterPhotos
                .map(
                  (url, i) => `
                <div class="photo-card">
                  <img src="${escapeHtml(url)}" alt="Foto de conclusão ${i + 1}" />
                  <div class="photo-caption">Depois #${i + 1}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>`
      : '';

  const firstExecutor =
    ticket.tecnicosDesignados.find((t) => t.papel !== 'AUXILIAR')?.nome ||
    ticket.autorizacao?.terceiroEmpresa ||
    '';

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>O.S. ${escapeHtml(ticket.numeroOS)} — SIG-Manut SENAI Ourinhos</title>
  <style>${BASE_PRINT_STYLES}</style>
</head>
<body>
  <div class="toolbar no-print">
    <div class="toolbar-info">Ordem de Serviço • ${escapeHtml(ticket.numeroOS)} — Pré-visualização A4</div>
    <div class="toolbar-actions">
      <button id="sig-print-btn" class="btn-print" type="button">Imprimir / Salvar PDF</button>
      <button id="sig-close-btn" class="btn-close" type="button">Fechar</button>
    </div>
  </div>

  <main class="sheet">
    <header class="doc-header">
      <div class="brand-row">
        <div class="brand-mark">${BRAND_LOGO_SVG}</div>
        <div>
          <p class="brand-title">SIG-Manut — Ordem de Serviço</p>
          <p class="brand-subtitle">SENAI Ourinhos • Unidade 7.94 • Formulário FR.7.94-36</p>
        </div>
      </div>
      <div class="doc-id-box">
        <div class="doc-id-label">Nº da O.S.</div>
        <div class="doc-id-num">${escapeHtml(ticket.numeroOS)}</div>
        <div class="doc-id-meta">Emitido em ${escapeHtml(generatedAt)}</div>
      </div>
    </header>

    <div class="section">
      <div class="section-head">
        <span>Identificação e Classificação</span>
        <span>${ticket.exigeArpt ? 'EXIGE ARPT (SST)' : escapeHtml(statusLabel)}</span>
      </div>
      <div class="section-body">
        <div class="grid-4">
          <div>
            <div class="field-label">Status</div>
            <div class="field-value">${escapeHtml(statusLabel)}</div>
          </div>
          <div>
            <div class="field-label">Categoria</div>
            <div class="field-value">${escapeHtml(categoryLabel)}</div>
          </div>
          <div>
            <div class="field-label">Finalidade</div>
            <div class="field-value">${escapeHtml(finalidadeLabel)}</div>
          </div>
          <div>
            <div class="field-label">Prioridade</div>
            <div class="field-value">${escapeHtml(priorityLabel)}</div>
          </div>
        </div>
        <div class="grid-3" style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
          <div>
            <div class="field-label">Abertura</div>
            <div class="field-value">${escapeHtml(formatDateTimeBR(ticket.criadoEm))}</div>
          </div>
          <div>
            <div class="field-label">Planejamento</div>
            <div class="field-value">${
              ticket.planejamento?.dataPlanejada
                ? `${escapeHtml(formatDateBR(ticket.planejamento.dataPlanejada))}${
                    ticket.planejamento.planejadoHoraInicio
                      ? ` • ${escapeHtml(ticket.planejamento.planejadoHoraInicio)}${
                          ticket.planejamento.planejadoHoraFim
                            ? `–${escapeHtml(ticket.planejamento.planejadoHoraFim)}`
                            : ''
                        }`
                      : ''
                  }`
                : '—'
            }</div>
          </div>
          <div>
            <div class="field-label">Etiquetas</div>
            <div style="margin-top:1px;">${tagsHtml}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-head">
        <span>Localização e Solicitante</span>
        <span>${escapeHtml(ticket.ambiente.codigo || '')}</span>
      </div>
      <div class="section-body">
        <div class="grid-3">
          <div>
            <div class="field-label">Ambiente / Local</div>
            <div class="field-value">${escapeHtml(ticket.ambiente.localNome)}</div>
          </div>
          <div>
            <div class="field-label">Bloco</div>
            <div class="field-value">${escapeHtml(ticket.ambiente.bloco || '—')}</div>
          </div>
          <div>
            <div class="field-label">Setor</div>
            <div class="field-value">${escapeHtml(ticket.ambiente.setor || '—')}</div>
          </div>
        </div>
        ${
          ticket.ambiente.localizacaoSap
            ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;">
                <div class="field-label">Localização SAP</div>
                <div class="field-value" style="font-family:Consolas,monospace;font-size:10px;">${escapeHtml(ticket.ambiente.localizacaoSap)}</div>
              </div>`
            : ''
        }
        <div class="grid-3" style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
          <div>
            <div class="field-label">Solicitante</div>
            <div class="field-value">${escapeHtml(ticket.solicitante.nome)}</div>
          </div>
          <div>
            <div class="field-label">NIF</div>
            <div class="field-value">${escapeHtml(ticket.solicitante.nif || '—')}</div>
          </div>
          <div>
            <div class="field-label">E-mail</div>
            <div class="field-value">${escapeHtml(ticket.solicitante.email || '—')}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-head">
        <span>Descrição da Solicitação</span>
        <span>${escapeHtml(ticket.tipoAtendimento === 'EXTERNO' ? 'Atendimento Externo' : 'Atendimento Interno')}</span>
      </div>
      <div class="section-body">
        <div class="field-value pre">${escapeHtml(ticket.descricao || 'Sem descrição adicional.')}</div>
        ${
          ticket.necessidadeAvaliada
            ? `
          <div style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
            <div class="field-label">Necessidade Avaliada (Triagem)</div>
            <div class="field-value pre">${escapeHtml(ticket.necessidadeAvaliada)}</div>
          </div>`
            : ''
        }
      </div>
    </div>

    ${equipmentSectionHtml}
    ${mobileSectionHtml}
    ${transportSectionHtml}
    ${wasteSectionHtml}

    <div class="section">
      <div class="section-head">
        <span>Equipe Designada</span>
        <span>${ticket.tecnicosDesignados.length} profissional(is)</span>
      </div>
      <div class="section-body">${teamHtml}</div>
    </div>

    <div class="section">
      <div class="section-head">
        <span>Materiais e Insumos</span>
        <span>${ticket.materiais.length} item(ns)</span>
      </div>
      <div class="section-body">${materialsHtml}</div>
    </div>

    <div class="section">
      <div class="section-head">
        <span>Apontamentos de Horas (HHT)</span>
        <span>Total: ${escapeHtml(Number(ticket.totalHHT || 0).toFixed(2))} h</span>
      </div>
      <div class="section-body">${workLogsHtml}</div>
    </div>

    <div class="section">
      <div class="section-head">
        <span>Relato Técnico de Execução</span>
        <span>${
          ticket.execucao?.dataConclusao
            ? `Concluído em ${escapeHtml(formatDateTimeBR(ticket.execucao.dataConclusao))}`
            : ticket.execucao?.dataInicio
              ? `Iniciado em ${escapeHtml(formatDateTimeBR(ticket.execucao.dataInicio))}`
              : 'Pendente'
        }</span>
      </div>
      <div class="section-body">
        <div class="field-value pre">${escapeHtml(
          ticket.execucao?.relatoTecnico || 'Nenhum relato técnico registrado até o momento.'
        )}</div>
        ${
          ticket.avaliacao
            ? `
          <div style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
            <div class="field-label">Avaliação / Conferência (${escapeHtml(ticket.avaliacao.status)})</div>
            <div class="field-value pre">${escapeHtml(
              ticket.avaliacao.observacoes || 'Sem observações.'
            )}</div>
            <div style="font-size:9px;color:#64748b;margin-top:2px;">
              Validado por ${escapeHtml(ticket.avaliacao.validadoPor.nome)} (${escapeHtml(
                ticket.avaliacao.validadoPor.nif
              )}) em ${escapeHtml(formatDateTimeBR(ticket.avaliacao.validadoPor.validadoEm))}
            </div>
          </div>`
            : ''
        }
      </div>
    </div>

    ${photosSectionHtml}

    <section class="signatures cols-3">
      <div class="sig-box">
        <div class="sig-line">
          <div class="sig-name">${escapeHtml(ticket.solicitante.nome)}</div>
          <div class="sig-role">Solicitante</div>
        </div>
      </div>
      <div class="sig-box">
        <div class="sig-line">
          <div class="sig-name">${escapeHtml(firstExecutor || '_____________________')}</div>
          <div class="sig-role">Executor / Terceiro</div>
        </div>
      </div>
      <div class="sig-box">
        <div class="sig-line">
          <div class="sig-name">${escapeHtml(
            ticket.avaliacao?.validadoPor.nome ||
              ticket.autorizacao?.autorizadoPorNome ||
              '_____________________'
          )}</div>
          <div class="sig-role">Supervisor / Gestão</div>
        </div>
      </div>
    </section>

    <footer class="doc-footer">
      <span>SIG-Manut • Sistema Interno de Gestão de Manutenção — SENAI Ourinhos (Unidade 7.94)</span>
      <span>FR.7.94-36 • Documento gerado em ${escapeHtml(generatedAt)}</span>
    </footer>
  </main>
</body>
</html>`;

  openPrintWindow(`O.S. ${ticket.numeroOS} — SIG-Manut`, html);
}

// =============================================================================
// 2. PRESETS & CONSTRUTOR DE ARPT (SST)
// =============================================================================

export const ARPT_NR_OPTIONS = [
  'NR-10',
  'NR-10 SEP',
  'NR-12',
  'NR-18',
  'NR-33',
  'NR-35',
  'TQ',
  'NR-11',
];

interface NrPreset {
  riscos: string[];
  epis: string[];
  medidas: string[];
  bloqueios: string;
}

const NR_PRESETS: Record<string, NrPreset> = {
  'NR-10': {
    riscos: [
      'Choque elétrico / contato direto ou indireto',
      'Arco elétrico e queimadura',
      'Curto-circuito / falha de isolação',
    ],
    epis: [
      'Capacete classe B com jugular',
      'Óculos de segurança',
      'Luvas isolantes BT + luva de cobertura',
      'Vestimenta antichama (ATP)',
      'Botina isolante sem biqueira metálica',
    ],
    medidas: [
      'Desenergizar o circuito e confirmar ausência de tensão com detector',
      'Sinalizar painel/quadro com etiqueta de advertência',
      'Isolar partes energizadas adjacentes e usar ferramentas isoladas 1000V',
    ],
    bloqueios: 'Desligamento do disjuntor/seccionadora + bloqueio com cadeado individual e etiqueta LOTO no quadro elétrico.',
  },
  'NR-10 SEP': {
    riscos: [
      'Choque elétrico de alta tensão (SEP)',
      'Arco elétrico severo / explosão',
      'Indução elétrica / tensão de passo e toque',
    ],
    epis: [
      'Capacete classe B com protetor facial anti-arco',
      'Vestimenta antichama classe 2 ou superior',
      'Luvas isolantes AT + cobertura',
      'Botina isolante elétrica',
      'Tapete isolante / bastão de salvamento',
    ],
    medidas: [
      'Executar trabalho somente em dupla autorizada SEP com ordem de serviço específica',
      'Realizar aterramento temporário e equipotencialização',
      'Testar ausência de tensão com detector compatível com a classe de tensão',
      'Delimitar e isolar a zona controlada e de risco',
    ],
    bloqueios: 'Seccionamento visível na cabine/subestação, impedimento de reenergização (LOTO), aterramento temporário e sinalização.',
  },
  'NR-35': {
    riscos: [
      'Queda de pessoa em diferença de nível (> 2,0 m)',
      'Queda de ferramentas ou materiais',
      'Instabilidade de escada / andaime / plataforma',
    ],
    epis: [
      'Cinto de segurança tipo paraquedista',
      'Talabarte duplo com absorvedor de energia / trava-quedas',
      'Capacete com jugular',
      'Óculos de segurança',
      'Botina de segurança antiderrapante',
    ],
    medidas: [
      'Inspecionar cinto, talabarte e ponto de ancoragem antes do acesso',
      'Isolar e sinalizar a área inferior contra queda de objetos',
      'Utilizar bolsa porta-ferramentas / amarração de equipamentos',
      'Suspender a atividade em caso de chuva, vento forte ou má condição física',
    ],
    bloqueios: 'Isolamento físico da área abaixo do trabalho em altura e interdição de acessos não autorizados.',
  },
  'NR-33': {
    riscos: [
      'Atmosfera perigosa (deficiência de O₂ / gases tóxicos)',
      'Asfixia, intoxicação ou explosão',
      'Engolfamento ou dificuldade de resgate',
    ],
    epis: [
      'Detector multigás calibrado',
      'Respirador / proteção respiratória adequada',
      'Cinto tipo paraquedista com ponto dorsal de resgate',
      'Capacete com jugular',
      'Lanterna intrinsecamente segura',
    ],
    medidas: [
      'Emitir PET (Permissão de Entrada e Trabalho) e manter vigia permanente no exterior',
      'Realizar monitoramento contínuo da atmosfera e ventilação/exaustão forçada',
      'Manter meio de comunicação ativo e plano de resgate pronto',
    ],
    bloqueios: 'Raqueteamento / fechamento e bloqueio LOTO de tubulações, válvulas e alimentações ligadas ao espaço confinado.',
  },
  TQ: {
    riscos: [
      'Incêndio / explosão por fagulhas ou calor',
      'Queimaduras térmicas e projeção de partículas',
      'Radiação não ionizante (UV/IV) e fumos metálicos',
    ],
    epis: [
      'Máscara de solda / protetor facial',
      'Avental, mangote e luvas de raspa',
      'Óculos de segurança com proteção lateral',
      'Respirador PFF2 para fumos metálicos',
      'Botina de segurança',
    ],
    medidas: [
      'Remover ou proteger materiais combustíveis/inflamáveis em raio mínimo de 10 m',
      'Manter extintor de incêndio adequado próximo à frente de serviço',
      'Instalar biombo/lona antichama e manter observação de incêndio por 30 min após término',
    ],
    bloqueios: 'Fechamento de válvulas de gás, bloqueio de fontes de ignição e isolamento da área com sinalização.',
  },
  'NR-12': {
    riscos: [
      'Prensamento, corte ou aprisionamento em partes móveis',
      'Partida inesperada do equipamento',
      'Projeção de cavacos / peças / fluidos sob pressão',
    ],
    epis: [
      'Óculos de segurança',
      'Luvas de proteção mecânica (quando aplicável)',
      'Protetor auricular',
      'Botina de segurança com biqueira',
    ],
    medidas: [
      'Desligar máquina, aguardar parada total e despressurizar linhas',
      'Não neutralizar dispositivos de intertravamento ou proteções fixas',
      'Realizar teste seguro antes de liberar a máquina para operação',
    ],
    bloqueios: 'Bloqueio e etiquetagem (LOTO) de energia elétrica, pneumática e hidráulica da máquina antes da intervenção.',
  },
  'NR-11': {
    riscos: [
      'Tombamento ou queda de carga suspensa',
      'Atropelamento / colisão em área de circulação',
      'Esforço físico excessivo / esmagamento',
    ],
    epis: [
      'Capacete com jugular',
      'Luvas de vaqueta ou proteção mecânica',
      'Botina com biqueira de aço/composite',
      'Colete refletivo de alta visibilidade',
    ],
    medidas: [
      'Inspecionar cintas, cabos, ganchos e equipamentos de içamento antes da movimentação',
      'Isolar rota de transporte e proibir permanência sob carga suspensa',
      'Utilizar sinalizador/apoio em manobras e áreas com visibilidade restrita',
    ],
    bloqueios: 'Demarcação de faixa de tráfego e bloqueio temporário de corredores durante a movimentação.',
  },
  'NR-18': {
    riscos: [
      'Queda de materiais ou ferramentas',
      'Poeira, ruído e projeção de partículas',
      'Tropeços e quedas no mesmo nível',
    ],
    epis: [
      'Capacete de segurança',
      'Óculos de segurança',
      'Protetor auricular',
      'Luvas de proteção mecânica',
      'Botina de segurança',
    ],
    medidas: [
      'Manter local organizado, sinalizado e com isolamento de área',
      'Utilizar proteção respiratória em atividades com poeira ou corte civil',
      'Descartar entulhos e sobras em local apropriado ao término da etapa',
    ],
    bloqueios: 'Isolamento com cones, fita zebrada e placas de aviso na área de intervenção predial.',
  },
};

function normalizeNrKey(raw: string): string {
  const upper = raw.trim().toUpperCase();
  if (upper.includes('SEP')) return 'NR-10 SEP';
  if (upper.includes('NR-10') || upper.includes('NR10')) return 'NR-10';
  if (upper.includes('NR-35') || upper.includes('NR35')) return 'NR-35';
  if (upper.includes('NR-33') || upper.includes('NR33')) return 'NR-33';
  if (upper.includes('NR-12') || upper.includes('NR12')) return 'NR-12';
  if (upper.includes('NR-11') || upper.includes('NR11')) return 'NR-11';
  if (upper.includes('NR-18') || upper.includes('NR18')) return 'NR-18';
  if (upper === 'TQ' || upper.includes('QUENTE') || upper.includes('SOLDA')) return 'TQ';
  return upper;
}

function uniqueList(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  items.forEach((item) => {
    const clean = item.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  });
  return result;
}

export const ARPT_RISK_SUGGESTIONS = uniqueList([
  ...Object.values(NR_PRESETS).flatMap((p) => p.riscos),
  'Exposição a produtos químicos / óleo / solventes',
  'Ruído elevado',
  'Superfície quente',
  'Escorregamento / piso molhado',
]);

export const ARPT_EPI_SUGGESTIONS = uniqueList([
  ...Object.values(NR_PRESETS).flatMap((p) => p.epis),
  'Luvas nitrílicas / impermeáveis',
  'Avental impermeável',
  'Protetor facial incolor',
]);

export const ARPT_MEASURE_SUGGESTIONS = uniqueList([
  ...Object.values(NR_PRESETS).flatMap((p) => p.medidas),
  'Realizar DDS (Diálogo Diário de Segurança) antes do início',
  'Conferir integridade de ferramentas e extensões elétricas',
  'Manter ficha FISPQ disponível em caso de uso de químicos',
]);

export function getPresetsForNrs(nrs: string[]): {
  riscos: string[];
  epis: string[];
  medidas: string[];
  bloqueios: string;
} {
  const normalized = uniqueList(nrs.map(normalizeNrKey));
  const riscos: string[] = [];
  const epis: string[] = [];
  const medidas: string[] = [];
  const bloqueios: string[] = [];

  normalized.forEach((nr) => {
    const preset = NR_PRESETS[nr];
    if (preset) {
      riscos.push(...preset.riscos);
      epis.push(...preset.epis);
      medidas.push(...preset.medidas);
      bloqueios.push(`[${nr}] ${preset.bloqueios}`);
    }
  });

  if (riscos.length === 0) {
    riscos.push('Tropeços e quedas no mesmo nível', 'Projeção de partículas');
  }
  if (epis.length === 0) {
    epis.push('Óculos de segurança', 'Luvas de proteção mecânica', 'Botina de segurança');
  }
  if (medidas.length === 0) {
    medidas.push(
      'Isolar e sinalizar a área de trabalho antes do início',
      'Inspecionar ferramentas e condições do ambiente'
    );
  }

  return {
    riscos: uniqueList(riscos),
    epis: uniqueList(epis),
    medidas: uniqueList(medidas),
    bloqueios:
      bloqueios.length > 0
        ? bloqueios.join('\n')
        : 'Avaliar necessidade de bloqueio LOTO (elétrico, hidráulico, pneumático ou mecânico) antes de iniciar.',
  };
}

export function buildDefaultArptData(
  ticket: Ticket,
  requiredNrs: string[],
  actorNome?: string
): ArptData {
  const nrs = uniqueList(
    (requiredNrs || []).map((nr) => nr.trim()).filter(Boolean)
  );
  const presets = getPresetsForNrs(nrs);

  const taskParts: string[] = [];
  taskParts.push(
    `1. Isolamento, sinalização e inspeção prévia da área (${ticket.ambiente.localNome}).`
  );
  if (ticket.equipamento?.nome) {
    taskParts.push(
      `2. Bloqueio seguro e intervenção no equipamento: ${ticket.equipamento.nome}${
        ticket.equipamento.patrimonio ? ` (${ticket.equipamento.patrimonio})` : ''
      }.`
    );
  } else {
    taskParts.push(
      `2. Execução do serviço conforme O.S.: ${ticket.descricao || 'Atividade de manutenção'}.`
    );
  }
  taskParts.push('3. Testes de segurança, desbloqueio, limpeza e liberação da área.');

  const firstExecutor =
    ticket.tecnicosDesignados.find((t) => t.papel !== 'AUXILIAR')?.nome || '';

  return {
    responsavelNome: actorNome || firstExecutor || '',
    dataEmissao: getTodayYmd(),
    nrsAplicaveis: nrs,
    etapasTarefa: taskParts.join('\n'),
    riscosIdentificados: presets.riscos,
    episObrigatorios: presets.epis,
    medidasPreventivas: presets.medidas,
    bloqueiosEnergia: presets.bloqueios,
    observacoes:
      'Em caso de emergência, interromper imediatamente a atividade, isolar a área e acionar o Supervisor / SST / Brigada de Incêndio (SENAI Ourinhos).',
    assinaturas: {
      executor: firstExecutor,
      supervisor: actorNome || '',
      sst: '',
    },
  };
}

// =============================================================================
// 3. IMPRESSÃO A4 DA ARPT — ANÁLISE DE RISCO E PERMISSÃO DE TRABALHO
// =============================================================================

export function printArptDocument(ticket: Ticket, arpt: ArptData): void {
  const generatedAt = new Date().toLocaleString('pt-BR');
  const nrs = arpt.nrsAplicaveis || [];
  const riscos = arpt.riscosIdentificados || [];
  const epis = arpt.episObrigatorios || [];
  const medidas = arpt.medidasPreventivas || [];

  const nrsHtml =
    nrs.length > 0
      ? nrs.map((nr) => `<span class="badge badge-nr">${escapeHtml(nr)}</span>`).join('')
      : '<span class="muted">Nenhuma NR específica selecionada</span>';

  const renderChecklist = (items: string[], emptyMsg: string) =>
    items.length > 0
      ? `<div class="checklist">${items
          .map(
            (item) => `
          <div class="check-item">
            <span class="check-box">✓</span>
            <span>${escapeHtml(item)}</span>
          </div>`
          )
          .join('')}</div>`
      : `<span class="muted">${escapeHtml(emptyMsg)}</span>`;

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>ARPT — O.S. ${escapeHtml(ticket.numeroOS)} — SIG-Manut</title>
  <style>${BASE_PRINT_STYLES}</style>
</head>
<body>
  <div class="toolbar no-print">
    <div class="toolbar-info">ARPT — Análise de Risco e Permissão de Trabalho • O.S. ${escapeHtml(
      ticket.numeroOS
    )}</div>
    <div class="toolbar-actions">
      <button id="sig-print-btn" class="btn-print" type="button">Imprimir / Salvar PDF</button>
      <button id="sig-close-btn" class="btn-close" type="button">Fechar</button>
    </div>
  </div>

  <main class="sheet">
    <header class="doc-header">
      <div class="brand-row">
        <div class="brand-mark">${BRAND_LOGO_SVG}</div>
        <div>
          <p class="brand-title">ARPT — Análise de Risco e Permissão de Trabalho</p>
          <p class="brand-subtitle">SENAI Ourinhos • Unidade 7.94 • SIG-Manut / SST</p>
        </div>
      </div>
      <div class="doc-id-box">
        <div class="doc-id-label">Vínculo O.S.</div>
        <div class="doc-id-num">${escapeHtml(ticket.numeroOS)}</div>
        <div class="doc-id-meta">Data: ${escapeHtml(formatDateBR(arpt.dataEmissao || getTodayYmd()))}</div>
      </div>
    </header>

    <div class="section">
      <div class="section-head accent-red">
        <span>Identificação da Atividade Autorizada</span>
        <span>Uso Obrigatório em Campo</span>
      </div>
      <div class="section-body">
        <div class="grid-3">
          <div>
            <div class="field-label">Ambiente / Bloco / Setor</div>
            <div class="field-value">${escapeHtml(ticket.ambiente.localNome)} (${escapeHtml(
              ticket.ambiente.bloco
            )} — ${escapeHtml(ticket.ambiente.setor)})</div>
          </div>
          <div>
            <div class="field-label">Equipamento / Patrimônio</div>
            <div class="field-value">${
              ticket.equipamento?.nome
                ? `${escapeHtml(ticket.equipamento.nome)}${
                    ticket.equipamento.patrimonio
                      ? ` • ${escapeHtml(ticket.equipamento.patrimonio)}`
                      : ''
                  }`
                : escapeHtml(CATEGORY_LABELS[ticket.categoria] || ticket.categoria)
            }</div>
          </div>
          <div>
            <div class="field-label">Responsável pela Emissão</div>
            <div class="field-value">${escapeHtml(arpt.responsavelNome || '—')}</div>
          </div>
        </div>
        <div style="margin-top:8px;padding-top:8px;border-top:1px dashed #fecaca;">
          <div class="field-label" style="margin-bottom:3px;">Normas Regulamentadoras (NRs) Aplicáveis</div>
          <div>${nrsHtml}</div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-head">
        <span>Etapas da Tarefa</span>
        <span>Escopo Planejado</span>
      </div>
      <div class="section-body">
        <div class="field-value pre">${escapeHtml(
          arpt.etapasTarefa || ticket.descricao || 'Não detalhado.'
        )}</div>
      </div>
    </div>

    <div class="section">
      <div class="section-head accent-amber">
        <span>Riscos Identificados</span>
        <span>${riscos.length} item(ns)</span>
      </div>
      <div class="section-body">
        ${renderChecklist(riscos, 'Nenhum risco específico listado.')}
      </div>
    </div>

    <div class="section">
      <div class="section-head accent-blue">
        <span>EPIs Obrigatórios</span>
        <span>${epis.length} item(ns)</span>
      </div>
      <div class="section-body">
        ${renderChecklist(epis, 'Nenhum EPI específico listado.')}
      </div>
    </div>

    <div class="section">
      <div class="section-head accent-emerald">
        <span>Medidas Preventivas e de Controle</span>
        <span>${medidas.length} item(ns)</span>
      </div>
      <div class="section-body">
        ${renderChecklist(medidas, 'Nenhuma medida preventiva listada.')}
      </div>
    </div>

    <div class="section">
      <div class="section-head accent-amber">
        <span>Bloqueios de Energia / LOTO</span>
        <span>Lockout / Tagout</span>
      </div>
      <div class="section-body">
        <div class="loto-box">${escapeHtml(
          arpt.bloqueiosEnergia || 'Não informado — verificar fontes de energia antes do início.'
        )}</div>
      </div>
    </div>

    ${
      arpt.observacoes
        ? `
      <div class="section">
        <div class="section-head">
          <span>Observações &amp; Condições Especiais</span>
          <span>Atenção</span>
        </div>
        <div class="section-body">
          <div class="field-value pre">${escapeHtml(arpt.observacoes)}</div>
        </div>
      </div>`
        : ''
    }

    <div class="section">
      <div class="section-head">
        <span>Declaração de Ciência e Liberação</span>
        <span>Assinaturas Obrigatórias</span>
      </div>
      <div class="section-body">
        <p style="margin:0 0 8px 0;font-size:9.5px;color:#334155;">
          Declaramos que os riscos acima foram analisados em campo, os bloqueios de energia (LOTO) foram conferidos e todos os envolvidos estão cientes e equipados com os EPIs obrigatórios para execução segura da tarefa.
        </p>
        <section class="signatures cols-4" style="margin-top:4px;">
          <div class="sig-box">
            <div class="sig-line">
              <div class="sig-name">${escapeHtml(
                arpt.assinaturas?.executor || '_________________'
              )}</div>
              <div class="sig-role">Executante</div>
            </div>
          </div>
          <div class="sig-box">
            <div class="sig-line">
              <div class="sig-name">${escapeHtml(
                arpt.assinaturas?.supervisor || '_________________'
              )}</div>
              <div class="sig-role">Supervisor / Reserva</div>
            </div>
          </div>
          <div class="sig-box">
            <div class="sig-line">
              <div class="sig-name">${escapeHtml(arpt.assinaturas?.sst || '_________________')}</div>
              <div class="sig-role">Técnico de Segurança / SST</div>
            </div>
          </div>
          <div class="sig-box">
            <div class="sig-line">
              <div class="sig-name">_________________</div>
              <div class="sig-role">Liberação da Área</div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <footer class="doc-footer">
      <span>SIG-Manut • ARPT — SENAI Ourinhos (Unidade 7.94)</span>
      <span>Vínculo O.S. ${escapeHtml(ticket.numeroOS)} • Impresso em ${escapeHtml(generatedAt)}</span>
    </footer>
  </main>
</body>
</html>`;

  openPrintWindow(`ARPT ${ticket.numeroOS} — SIG-Manut`, html);
}
