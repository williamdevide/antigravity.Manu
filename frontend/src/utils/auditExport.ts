import { AuditChainVerification, AuditLogEntry, AuditLogStats } from '../types';
import { escapeHtml } from './printOsAndArpt';

// =============================================================================
// FORMATADORES PT-BR & RÓTULOS COMPARTILHADOS
// =============================================================================

const MODULE_LABELS: Record<string, string> = {
  OS: 'Ordens de Serviço',
  LIMPEZA: 'Limpeza',
  RESIDUOS: 'Resíduos',
  USUARIOS: 'Usuários',
  AMBIENTES: 'Ambientes',
  CADASTROS: 'Cadastros',
  SEGURANCA: 'Segurança',
  DOCUMENTOS: 'Documentos',
  SISTEMA: 'Sistema',
};

const OPERATION_LABELS: Record<string, string> = {
  INSERT: 'Criação',
  UPDATE: 'Alteração',
  DELETE: 'Exclusão',
  ACTION: 'Ação',
};

const SEVERITY_LABELS: Record<string, string> = {
  INFO: 'Informativo',
  WARN: 'Alerta',
  CRITICAL: 'Crítico',
};

const ORIGIN_LABELS: Record<string, string> = {
  db_trigger: 'Gatilho BD',
  rpc: 'RPC',
  app: 'Aplicação',
  auth: 'Autenticação',
};

function formatDateTimeBR(value?: string | null): string {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function buildExportTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(
    now.getHours()
  )}-${pad(now.getMinutes())}`;
}

function neutralizeFormulaInjection(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const normalized = raw.replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  const safe = neutralizeFormulaInjection(normalized);
  return `"${safe.replace(/"/g, '""')}"`;
}

// =============================================================================
// EXPORTAÇÃO CSV (UTF-8 BOM, PONTO-E-VÍRGULA, PROTEÇÃO CONTRA FORMULA INJECTION)
// =============================================================================

export function exportAuditLogsCsv(items: AuditLogEntry[], filtersSummary?: string): void {
  const headers = [
    'Seq',
    'Data/Hora',
    'Usuário',
    'Perfil',
    'Módulo',
    'Entidade',
    'Identificador',
    'Operação',
    'Ação',
    'Severidade',
    'Campos Alterados',
    'Origem',
    'Hash SHA-256',
  ];

  const rows = items.map((item) => [
    csvCell(item.seqNum ?? ''),
    csvCell(formatDateTimeBR(item.criadoEm)),
    csvCell(item.actorNome || 'Sistema'),
    csvCell(item.actorRole || '—'),
    csvCell(MODULE_LABELS[item.modulo] || item.modulo),
    csvCell(item.entidade || '—'),
    csvCell(item.entidadeLabel || item.entidadeId || '—'),
    csvCell(OPERATION_LABELS[item.operacao] || item.operacao),
    csvCell(item.acao || '—'),
    csvCell(SEVERITY_LABELS[item.severidade] || item.severidade),
    csvCell((item.camposAlterados || []).join(', ')),
    csvCell(item.origem ? ORIGIN_LABELS[item.origem] || item.origem : '—'),
    csvCell(item.eventHash || '—'),
  ]);

  const lines = [
    headers.map(csvCell).join(';'),
    ...rows.map((cols) => cols.join(';')),
  ];

  if (filtersSummary && filtersSummary.trim()) {
    lines.push('');
    lines.push(csvCell(`Filtros aplicados: ${filtersSummary.trim()}`));
  }

  // BOM UTF-8 garante leitura correta de acentos no Microsoft Excel (PT-BR)
  const content = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `auditoria_sig_manut_${buildExportTimestamp()}.csv`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

// =============================================================================
// RELATÓRIO IMPRESSO / PDF A4 PAISAGEM (ESCAPE HTML EM TODOS OS CAMPOS)
// =============================================================================

const BRAND_LOGO_SVG = `
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    <path d="m9 12 2 2 4-4"/>
  </svg>
`;

const AUDIT_PRINT_STYLES = `
  @page {
    size: A4 landscape;
    margin: 9mm 10mm;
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
    font-size: 10px;
    line-height: 1.35;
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
    width: 277mm;
    min-height: 190mm;
    margin: 14px auto;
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
    padding-bottom: 8px;
    border-bottom: 3px solid #b01020;
    margin-bottom: 10px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand-mark {
    width: 42px;
    height: 42px;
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
    margin: 0;
  }
  .brand-subtitle {
    font-size: 9.5px;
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
    min-width: 210px;
  }
  .doc-id-label {
    font-size: 8.5px;
    font-weight: 700;
    text-transform: uppercase;
    color: #64748b;
    letter-spacing: 0.05em;
  }
  .doc-id-num {
    font-size: 12px;
    font-weight: 800;
    color: #0f172a;
  }
  .doc-id-meta {
    font-size: 8.5px;
    color: #475569;
    margin-top: 2px;
  }
  .meta-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    margin-bottom: 9px;
    font-size: 9.5px;
  }
  .chain-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 800;
    border: 1px solid transparent;
    white-space: nowrap;
  }
  .chain-valid {
    background: #ecfdf5;
    border-color: #6ee7b7;
    color: #065f46;
  }
  .chain-broken {
    background: #fef2f2;
    border-color: #fca5a5;
    color: #991b1b;
  }
  .chain-unknown {
    background: #f1f5f9;
    border-color: #cbd5e1;
    color: #475569;
  }
  .kpi-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 10px;
  }
  .kpi-card {
    border: 1px solid #cbd5e1;
    border-top: 3px solid #004B8D;
    border-radius: 6px;
    padding: 6px 10px;
    background: #ffffff;
  }
  .kpi-card.critical {
    border-top-color: #b01020;
  }
  .kpi-card.warn {
    border-top-color: #d97706;
  }
  .kpi-card.actors {
    border-top-color: #059669;
  }
  .kpi-label {
    font-size: 8px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
  }
  .kpi-value {
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    margin-top: 1px;
    font-variant-numeric: tabular-nums;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.8px;
    table-layout: fixed;
  }
  thead {
    display: table-header-group;
  }
  tr {
    page-break-inside: avoid;
    break-inside: avoid;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 4px 6px;
    text-align: left;
    vertical-align: top;
    word-break: break-word;
  }
  th {
    background: #0f172a;
    color: #ffffff;
    font-size: 8px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  tbody tr:nth-child(even) td {
    background: #f8fafc;
  }
  .badge {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 7.8px;
    font-weight: 800;
    border: 1px solid #cbd5e1;
    background: #f1f5f9;
    color: #334155;
    white-space: nowrap;
  }
  .sev-info {
    background: #eff6ff;
    border-color: #93c5fd;
    color: #1e40af;
  }
  .sev-warn {
    background: #fffbeb;
    border-color: #fcd34d;
    color: #92400e;
  }
  .sev-critical {
    background: #fef2f2;
    border-color: #fca5a5;
    color: #991b1b;
  }
  .op-insert {
    background: #ecfdf5;
    border-color: #6ee7b7;
    color: #065f46;
  }
  .op-update {
    background: #fffbeb;
    border-color: #fcd34d;
    color: #92400e;
  }
  .op-delete {
    background: #fef2f2;
    border-color: #fca5a5;
    color: #991b1b;
  }
  .op-action {
    background: #f1f5f9;
    border-color: #94a3b8;
    color: #334155;
  }
  .mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 7.8px;
    color: #334155;
  }
  .subtext {
    font-size: 7.8px;
    color: #64748b;
    margin-top: 1px;
  }
  .empty-state {
    text-align: center;
    padding: 20px;
    color: #64748b;
    font-style: italic;
  }
  .doc-footer {
    margin-top: 10px;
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

function severityBadgeClass(sev: string): string {
  if (sev === 'CRITICAL') return 'badge sev-critical';
  if (sev === 'WARN') return 'badge sev-warn';
  return 'badge sev-info';
}

function operationBadgeClass(op: string): string {
  if (op === 'INSERT') return 'badge op-insert';
  if (op === 'UPDATE') return 'badge op-update';
  if (op === 'DELETE') return 'badge op-delete';
  return 'badge op-action';
}

function buildChainBadgeHtml(chainStatus?: AuditChainVerification | null): string {
  if (!chainStatus) {
    return '<span class="chain-badge chain-unknown">Cadeia SHA-256: não verificada nesta sessão</span>';
  }
  if (chainStatus.valid) {
    return `<span class="chain-badge chain-valid">Cadeia Íntegra (${escapeHtml(
      chainStatus.totalChecked
    )} registros verificados)</span>`;
  }
  return `<span class="chain-badge chain-broken">Alerta de Integridade (${escapeHtml(
    chainStatus.brokenCount
  )} falha(s) • 1º Seq: ${escapeHtml(chainStatus.firstBrokenSeq ?? '—')})</span>`;
}

function summarizeAuditEntryForPrint(item: AuditLogEntry): string {
  if (item.camposAlterados && item.camposAlterados.length > 0) {
    return `Campos: ${item.camposAlterados.join(', ')}`;
  }
  if (item.entidadeLabel) {
    return item.entidadeLabel;
  }
  if (item.detalhes && Object.keys(item.detalhes).length > 0) {
    return Object.keys(item.detalhes)
      .slice(0, 5)
      .map((key) => {
        const val = item.detalhes?.[key];
        const txt =
          val === null || val === undefined
            ? '—'
            : typeof val === 'object'
            ? '[objeto]'
            : String(val).slice(0, 32);
        return `${key}: ${txt}`;
      })
      .join(' | ');
  }
  return '—';
}

export function printAuditReport(
  items: AuditLogEntry[],
  stats: AuditLogStats,
  filtersSummary: string,
  chainStatus?: AuditChainVerification | null
): void {
  const win = window.open('', '_blank', 'width=1200,height=820');
  if (!win) {
    window.alert(
      'Não foi possível abrir a janela de impressão. Verifique se o navegador bloqueou pop-ups para este site.'
    );
    return;
  }

  const emittedAt = new Date().toLocaleString('pt-BR');
  const title = `Relatório de Auditoria Operacional — SIG-Manut (${emittedAt})`;

  const rowsHtml =
    items.length > 0
      ? items
          .map((item) => {
            const hashPreview = item.eventHash
              ? `${item.eventHash.slice(0, 12)}…`
              : '—';
            const entityLabel = item.entidadeLabel || item.entidadeId || '';
            return `
              <tr>
                <td class="mono">${escapeHtml(item.seqNum ?? '—')}</td>
                <td>${escapeHtml(formatDateTimeBR(item.criadoEm))}</td>
                <td>
                  <strong>${escapeHtml(item.actorNome || 'Sistema')}</strong>
                  <div class="subtext">${escapeHtml(item.actorRole || '—')}</div>
                </td>
                <td>
                  <strong>${escapeHtml(MODULE_LABELS[item.modulo] || item.modulo)}</strong>
                  <div class="subtext">${escapeHtml(item.entidade)}${
              entityLabel ? ` • ${escapeHtml(entityLabel)}` : ''
            }</div>
                </td>
                <td>
                  <span class="${operationBadgeClass(item.operacao)}">${escapeHtml(
              OPERATION_LABELS[item.operacao] || item.operacao
            )}</span>
                  <div class="subtext mono" style="margin-top:2px;">${escapeHtml(item.acao)}</div>
                </td>
                <td>
                  <span class="${severityBadgeClass(item.severidade)}">${escapeHtml(
              SEVERITY_LABELS[item.severidade] || item.severidade
            )}</span>
                </td>
                <td>${escapeHtml(summarizeAuditEntryForPrint(item))}</td>
                <td class="mono">${escapeHtml(hashPreview)}</td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="8" class="empty-state">Nenhum registro de auditoria encontrado para os filtros aplicados.</td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>${AUDIT_PRINT_STYLES}</style>
</head>
<body>
  <div class="toolbar no-print">
    <div class="toolbar-info">Pré-visualização — Relatório de Auditoria Operacional 360° (A4 Paisagem)</div>
    <div class="toolbar-actions">
      <button type="button" id="sig-print-btn" class="btn-print">Imprimir / Salvar PDF</button>
      <button type="button" id="sig-close-btn" class="btn-close">Fechar</button>
    </div>
  </div>

  <div class="sheet">
    <header class="doc-header">
      <div class="brand-row">
        <div class="brand-mark">${BRAND_LOGO_SVG}</div>
        <div>
          <h1 class="brand-title">SENAI Ourinhos — Unidade 7.94</h1>
          <p class="brand-subtitle">SIG-Manut • Relatório de Auditoria Operacional 360°</p>
        </div>
      </div>
      <div class="doc-id-box">
        <div class="doc-id-label">Trilha Imutável SHA-256</div>
        <div class="doc-id-num">${escapeHtml(items.length)} registro(s) listado(s)</div>
        <div class="doc-id-meta">Emitido em: ${escapeHtml(emittedAt)}</div>
      </div>
    </header>

    <div class="meta-bar">
      <div><strong>Filtros aplicados:</strong> ${escapeHtml(
        filtersSummary || 'Todos os registros'
      )}</div>
      <div>${buildChainBadgeHtml(chainStatus)}</div>
    </div>

    <section class="kpi-strip">
      <div class="kpi-card">
        <div class="kpi-label">Total no Período</div>
        <div class="kpi-value">${escapeHtml(stats.totalPeriodo)}</div>
      </div>
      <div class="kpi-card critical">
        <div class="kpi-label">Eventos Críticos</div>
        <div class="kpi-value">${escapeHtml(stats.criticos)}</div>
      </div>
      <div class="kpi-card warn">
        <div class="kpi-label">Alertas / Avisos</div>
        <div class="kpi-value">${escapeHtml(stats.alertas)}</div>
      </div>
      <div class="kpi-card actors">
        <div class="kpi-label">Atores Únicos</div>
        <div class="kpi-value">${escapeHtml(stats.atoresUnicos)}</div>
      </div>
    </section>

    <table>
      <thead>
        <tr>
          <th style="width:6%;">Seq</th>
          <th style="width:12%;">Data/Hora</th>
          <th style="width:14%;">Usuário / Perfil</th>
          <th style="width:15%;">Módulo / Entidade</th>
          <th style="width:17%;">Operação / Ação</th>
          <th style="width:9%;">Severidade</th>
          <th style="width:18%;">Resumo / Campos</th>
          <th style="width:9%;">Hash</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <footer class="doc-footer">
      <div>SIG-Manut • SENAI Ourinhos (7.94) — Documento de auditoria operacional somente leitura</div>
      <div>Exibindo ${escapeHtml(items.length)} de ${escapeHtml(
    stats.totalPeriodo
  )} registro(s) no período • Emitido em ${escapeHtml(emittedAt)}</div>
    </footer>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.document.title = title;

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
