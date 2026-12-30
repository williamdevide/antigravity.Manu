import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Wrench,
  Sparkles,
  Recycle,
  Truck,
  ShieldAlert,
  FileSpreadsheet,
  CheckCircle2,
  Download,
  Search,
  DollarSign,
  ExternalLink,
  CalendarRange,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Ticket,
  CleaningLog,
  RoomEnvironment,
  WasteType,
  UrgencyTag,
  UserProfile,
  EquipmentAuthStatus,
} from '../types';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { CleaningDashboard } from './CleaningDashboard';
import { WasteDashboard } from './WasteDashboard';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';
import { useTheme } from '../contexts/ThemeContext';

export type BiHubTab = 'manutencao' | 'limpeza' | 'residuos' | 'terceiros_transporte';

interface BiHubViewProps {
  initialTab?: BiHubTab;
  tickets: Ticket[];
  cleaningLogs: CleaningLog[];
  rooms: RoomEnvironment[];
  wasteTypes: WasteType[];
  urgencyTags: UrgencyTag[];
  teamProfiles?: UserProfile[];
  onSelectTicket?: (t: Ticket) => void;
}

type ContractSortKey =
  | 'numeroOS'
  | 'equipamento'
  | 'empresa'
  | 'sap'
  | 'authStatus'
  | 'periodo'
  | 'valorFinal';

const TAB_ITEMS: Array<{
  id: BiHubTab;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'manutencao', label: 'Manutenção & HHT', shortLabel: 'Manutenção', Icon: Wrench },
  { id: 'limpeza', label: 'Limpeza', shortLabel: 'Limpeza', Icon: Sparkles },
  { id: 'residuos', label: 'Coleta de Resíduos', shortLabel: 'Resíduos', Icon: Recycle },
  {
    id: 'terceiros_transporte',
    label: 'Terceiros & Transporte',
    shortLabel: 'Terceiros',
    Icon: Truck,
  },
];

const AUTH_STATUS_META: Record<
  EquipmentAuthStatus,
  { label: string; color: string; badgeClass: string }
> = {
  NAO_APLICAVEL: {
    label: 'Não Aplicável',
    color: '#64748b',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  PENDENTE: {
    label: 'Aguard. Autorização',
    color: '#d97706',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  EM_COTACAO: {
    label: 'Em Cotação',
    color: '#4f46e5',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  APROVADO_INTERNO: {
    label: 'Aprovado Interno',
    color: '#004B8D',
    badgeClass: 'bg-sky-100 text-[#004B8D] dark:bg-sky-950/60 dark:text-sky-300',
  },
  APROVADO_TERCEIRO: {
    label: 'Aprovado Terceiro',
    color: '#059669',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  RECUSADO: {
    label: 'Recusado',
    color: '#b01020',
    badgeClass: 'bg-red-100 text-[#b01020] dark:bg-red-950/60 dark:text-red-300',
  },
};

function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

function resolveEquipmentAuthStatus(ticket: Ticket): EquipmentAuthStatus {
  if (ticket.autorizacao?.status && ticket.autorizacao.status !== 'NAO_APLICAVEL') {
    return ticket.autorizacao.status;
  }
  if (ticket.status === 'aguardando_autorizacao') return 'PENDENTE';
  if (ticket.status === 'em_cotacao_terceiro') return 'EM_COTACAO';
  if (ticket.autorizacao?.terceiroSapProcesso || ticket.autorizacao?.terceiroEmpresa) {
    return 'APROVADO_TERCEIRO';
  }
  return ticket.autorizacao?.status || 'NAO_APLICAVEL';
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  return `"${str.replace(/"/g, '""')}"`;
}

const TerceirosTransportePanel: React.FC<{
  tickets: Ticket[];
  onSelectTicket?: (t: Ticket) => void;
}> = ({ tickets, onSelectTicket }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | EquipmentAuthStatus>('TODOS');
  const { sortState, toggleSort, sortItems } = useTableSort<ContractSortKey>();

  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#cbd5e1' : '#334155';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#f1f5f9' : '#0f172a',
  };

  const metrics = useMemo(() => {
    const equipTickets = tickets.filter((t) => t.categoria === 'EQUIPAMENTO');
    const aguardandoAuth = equipTickets.filter(
      (t) => resolveEquipmentAuthStatus(t) === 'PENDENTE',
    ).length;
    const emCotacao = equipTickets.filter(
      (t) => resolveEquipmentAuthStatus(t) === 'EM_COTACAO',
    ).length;
    const aprovadosTerceiro = equipTickets.filter(
      (t) => resolveEquipmentAuthStatus(t) === 'APROVADO_TERCEIRO',
    );
    const valorTotalSap = aprovadosTerceiro.reduce(
      (acc, t) => acc + (Number(t.autorizacao?.terceiroValorFinal) || 0),
      0,
    );
    const transporteTickets = tickets.filter((t) => t.categoria === 'TRANSPORTE');
    const mobileInstDesinst = tickets.filter(
      (t) =>
        t.categoria === 'UNIDADE_MOVEL' &&
        (t.finalidade === 'INSTALACAO' || t.finalidade === 'DESINSTALACAO'),
    );

    const authCountMap: Record<EquipmentAuthStatus, number> = {
      PENDENTE: 0,
      EM_COTACAO: 0,
      APROVADO_INTERNO: 0,
      APROVADO_TERCEIRO: 0,
      RECUSADO: 0,
      NAO_APLICAVEL: 0,
    };
    equipTickets.forEach((t) => {
      const st = resolveEquipmentAuthStatus(t);
      authCountMap[st] = (authCountMap[st] || 0) + 1;
    });

    const authChartData = (
      ['PENDENTE', 'EM_COTACAO', 'APROVADO_INTERNO', 'APROVADO_TERCEIRO', 'RECUSADO'] as EquipmentAuthStatus[]
    )
      .map((st) => ({
        status: AUTH_STATUS_META[st].label,
        quantidade: authCountMap[st],
        color: AUTH_STATUS_META[st].color,
      }))
      .filter((d) => d.quantidade > 0 || equipTickets.length === 0);

    const modalityChartData = [
      {
        modalidade: 'Equipamento',
        quantidade: equipTickets.length,
        color: '#b01020',
      },
      {
        modalidade: 'Transp. Material',
        quantidade: transporteTickets.filter((t) => t.transporte?.tipoCarga !== 'EQUIPAMENTO').length,
        color: '#004B8D',
      },
      {
        modalidade: 'Transp. Equip.',
        quantidade: transporteTickets.filter((t) => t.transporte?.tipoCarga === 'EQUIPAMENTO').length,
        color: '#4f46e5',
      },
      {
        modalidade: 'UM Instalação',
        quantidade: mobileInstDesinst.filter((t) => t.finalidade === 'INSTALACAO').length,
        color: '#059669',
      },
      {
        modalidade: 'UM Desinstalação',
        quantidade: mobileInstDesinst.filter((t) => t.finalidade === 'DESINSTALACAO').length,
        color: '#0891b2',
      },
      {
        modalidade: 'UM Outras O.S.',
        quantidade: tickets.filter(
          (t) =>
            t.categoria === 'UNIDADE_MOVEL' &&
            t.finalidade !== 'INSTALACAO' &&
            t.finalidade !== 'DESINSTALACAO',
        ).length,
        color: '#d97706',
      },
    ];

    return {
      equipTickets,
      aguardandoAuth,
      emCotacao,
      aprovadosTerceiroCount: aprovadosTerceiro.length,
      valorTotalSap,
      transporteCount: transporteTickets.length,
      mobileInstDesinstCount: mobileInstDesinst.length,
      authChartData,
      modalityChartData,
    };
  }, [tickets]);

  const sapRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return metrics.equipTickets
      .filter((t) => {
        const st = resolveEquipmentAuthStatus(t);
        if (statusFilter !== 'TODOS' && st !== statusFilter) return false;
        if (!q) return true;
        return (
          t.numeroOS.toLowerCase().includes(q) ||
          (t.equipamento?.nome || '').toLowerCase().includes(q) ||
          (t.equipamento?.patrimonio || '').toLowerCase().includes(q) ||
          (t.ambiente.localNome || '').toLowerCase().includes(q) ||
          (t.autorizacao?.terceiroEmpresa || '').toLowerCase().includes(q) ||
          (t.autorizacao?.terceiroSapProcesso || '').toLowerCase().includes(q)
        );
      })
      .map((t) => ({
        ticket: t,
        authStatus: resolveEquipmentAuthStatus(t),
        valorFinal: Number(t.autorizacao?.terceiroValorFinal) || 0,
      }));
  }, [metrics.equipTickets, search, statusFilter]);

  const sortedRows = useMemo(
    () =>
      sortItems(sapRows, {
        numeroOS: (r) => r.ticket.numeroOS,
        equipamento: (r) => r.ticket.equipamento?.nome || r.ticket.ambiente.localNome,
        empresa: (r) => r.ticket.autorizacao?.terceiroEmpresa || '',
        sap: (r) => r.ticket.autorizacao?.terceiroSapProcesso || '',
        authStatus: (r) => AUTH_STATUS_META[r.authStatus].label,
        periodo: (r) => r.ticket.autorizacao?.terceiroPeriodoInicio || '',
        valorFinal: (r) => r.valorFinal,
      }),
    [sapRows, sortItems],
  );

  const exportCsv = () => {
    const header = [
      'Numero OS',
      'Equipamento',
      'Patrimonio',
      'Ambiente',
      'Status Autorizacao',
      'Empresa Terceira',
      'Processo SAP',
      'Periodo Inicio',
      'Periodo Fim',
      'Valor Final (R$)',
      'Autorizado Por',
    ];
    const lines = sortedRows.map(({ ticket: t, authStatus, valorFinal }) => [
      escapeCsvCell(t.numeroOS),
      escapeCsvCell(t.equipamento?.nome || ''),
      escapeCsvCell(t.equipamento?.patrimonio || ''),
      escapeCsvCell(t.ambiente.localNome),
      escapeCsvCell(AUTH_STATUS_META[authStatus].label),
      escapeCsvCell(t.autorizacao?.terceiroEmpresa || ''),
      escapeCsvCell(t.autorizacao?.terceiroSapProcesso || ''),
      escapeCsvCell(t.autorizacao?.terceiroPeriodoInicio || ''),
      escapeCsvCell(t.autorizacao?.terceiroPeriodoFim || ''),
      escapeCsvCell(valorFinal > 0 ? valorFinal.toFixed(2).replace('.', ',') : '0,00'),
      escapeCsvCell(t.autorizacao?.autorizadoPorNome || ''),
    ]);
    const csv = `\uFEFF${[header.map(escapeCsvCell).join(';'), ...lines.map((l) => l.join(';'))].join('\r\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sig-manut-contratacoes-sap-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* KPIs Executivos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400 block">
              Aguard. Autorização
            </span>
            <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1 block">
              {metrics.aguardandoAuth}
            </span>
            <span className="text-[11px] text-[#4b5563] dark:text-slate-400">
              Equipamentos pendentes
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400 block">
              Em Cotação
            </span>
            <span className="text-2xl font-black font-mono text-indigo-700 dark:text-indigo-400 mt-1 block">
              {metrics.emCotacao}
            </span>
            <span className="text-[11px] text-[#4b5563] dark:text-slate-400">
              Orçamentos em análise
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400 block">
              Aprov. Terceiro / SAP
            </span>
            <span className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1 block">
              {metrics.aprovadosTerceiroCount}
            </span>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 truncate block">
              {formatCurrencyBRL(metrics.valorTotalSap)}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400 block">
              O.S. de Transporte
            </span>
            <span className="text-2xl font-black font-mono text-[#004B8D] dark:text-sky-400 mt-1 block">
              {metrics.transporteCount}
            </span>
            <span className="text-[11px] text-[#4b5563] dark:text-slate-400">
              Materiais & equipamentos
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5 text-[#004B8D] dark:text-sky-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400 block">
              Unidade Móvel
            </span>
            <span className="text-2xl font-black font-mono text-[#b01020] dark:text-red-400 mt-1 block">
              {metrics.mobileInstDesinstCount}
            </span>
            <span className="text-[11px] text-[#4b5563] dark:text-slate-400">
              Instalações / Desinst.
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950/60 flex items-center justify-center shrink-0">
            <CalendarRange className="w-5 h-5 text-[#b01020] dark:text-red-400" />
          </div>
        </div>
      </div>

      {/* Gráficos Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-extrabold">Status de Autorização de Equipamentos</h3>
              <p className="text-[11px] text-[#4b5563] dark:text-slate-400">
                Governança entre abertura, cotação e liberação
              </p>
            </div>
            <CheckCircle2 className="w-4 h-4 text-[#b01020] dark:text-red-400 shrink-0" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.authChartData}
                  dataKey="quantidade"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {metrics.authChartData.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-extrabold">Volume por Modalidade & Transporte</h3>
              <p className="text-[11px] text-[#4b5563] dark:text-slate-400">
                Equipamentos, fretes internos e unidades móveis
              </p>
            </div>
            <Truck className="w-4 h-4 text-[#004B8D] dark:text-sky-400 shrink-0" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.modalityChartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="modalidade"
                  tick={{ fill: tickColor, fontSize: 10 }}
                  angle={-18}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="quantidade" name="O.S." radius={[8, 8, 0, 0]}>
                  {metrics.modalityChartData.map((entry) => (
                    <Cell key={entry.modalidade} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabela Ordenável de Contratações SAP */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#d8d9e0] dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold">Contratações SAP & Equipamentos</h3>
            <p className="text-[11px] text-[#4b5563] dark:text-slate-400">
              {sortedRows.length} registro(s) • Total contratado no filtro:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {formatCurrencyBRL(
                  sortedRows.reduce((acc, r) => acc + r.valorFinal, 0),
                )}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar O.S., empresa, SAP..."
                className="w-full sm:w-56 pl-8 pr-3 py-1.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:ring-2 focus:ring-[#004B8D]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'TODOS' | EquipmentAuthStatus)}
              aria-label="Filtrar status de autorização"
              className="px-2.5 py-1.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="TODOS">Todos os status</option>
              <option value="PENDENTE">Aguard. Autorização</option>
              <option value="EM_COTACAO">Em Cotação</option>
              <option value="APROVADO_INTERNO">Aprovado Interno</option>
              <option value="APROVADO_TERCEIRO">Aprovado Terceiro</option>
              <option value="RECUSADO">Recusado</option>
            </select>

            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#004B8D] hover:bg-[#003a6e] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[#4b5563] dark:text-slate-300 border-b border-[#d8d9e0] dark:border-slate-700">
              <tr>
                <SortableHeader
                  label="Nº O.S."
                  sortKey="numeroOS"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="px-3 py-2.5 text-left"
                />
                <SortableHeader
                  label="Equipamento / Local"
                  sortKey="equipamento"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="px-3 py-2.5 text-left"
                />
                <SortableHeader
                  label="Empresa Terceira"
                  sortKey="empresa"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="px-3 py-2.5 text-left"
                />
                <SortableHeader
                  label="Processo SAP"
                  sortKey="sap"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="px-3 py-2.5 text-left"
                />
                <SortableHeader
                  label="Status"
                  sortKey="authStatus"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="px-3 py-2.5 text-left"
                />
                <SortableHeader
                  label="Período"
                  sortKey="periodo"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="px-3 py-2.5 text-left"
                />
                <SortableHeader
                  label="Valor Final"
                  sortKey="valorFinal"
                  sortState={sortState}
                  onToggle={toggleSort}
                  align="right"
                  className="px-3 py-2.5 text-right"
                />
                {onSelectTicket && <th className="px-3 py-2.5 text-center uppercase tracking-wider">Abrir</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={onSelectTicket ? 8 : 7}
                    className="px-4 py-8 text-center text-[#4b5563] dark:text-slate-400"
                  >
                    Nenhuma O.S. de equipamento encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                sortedRows.map(({ ticket: t, authStatus, valorFinal }) => {
                  const meta = AUTH_STATUS_META[authStatus];
                  const inicio = t.autorizacao?.terceiroPeriodoInicio;
                  const fim = t.autorizacao?.terceiroPeriodoFim;
                  const periodoLabel = inicio
                    ? `${inicio.slice(0, 10)}${fim ? ` → ${fim.slice(0, 10)}` : ''}`
                    : '—';

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-3 py-2.5 font-mono font-bold whitespace-nowrap">
                        {t.numeroOS}
                      </td>
                      <td className="px-3 py-2.5 max-w-[240px]">
                        <div className="font-bold truncate">
                          {t.equipamento?.nome || t.ambiente.localNome}
                        </div>
                        <div className="text-[11px] text-[#4b5563] dark:text-slate-400 truncate">
                          {t.equipamento?.patrimonio ? `Pat. ${t.equipamento.patrimonio} • ` : ''}
                          {t.ambiente.localNome}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {t.autorizacao?.terceiroEmpresa || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {t.autorizacao?.terceiroSapProcesso || '—'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px]">
                        {periodoLabel}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold whitespace-nowrap">
                        {valorFinal > 0 ? formatCurrencyBRL(valorFinal) : '—'}
                      </td>
                      {onSelectTicket && (
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => onSelectTicket(t)}
                            title={`Abrir detalhes da ${t.numeroOS}`}
                            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-[#004B8D] dark:text-sky-400 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const BiHubView: React.FC<BiHubViewProps> = ({
  initialTab = 'manutencao',
  tickets,
  cleaningLogs,
  rooms,
  wasteTypes,
  onSelectTicket,
}) => {
  const [activeTab, setActiveTab] = useState<BiHubTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-4">
      {/* Navegação por abas da Central de BI */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2 px-2 py-1">
          <div className="w-8 h-8 rounded-xl bg-[#b01020]/10 dark:bg-red-500/15 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4 text-[#b01020] dark:text-red-400" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold leading-tight">Central de BI</h2>
            <p className="text-[11px] text-[#4b5563] dark:text-slate-400 leading-tight">
              Indicadores consolidados em um único lugar
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Abas da Central de BI"
          className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 overflow-x-auto"
        >
          {TAB_ITEMS.map(({ id, label, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                  active
                    ? 'bg-[#b01020] text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-[#374151] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">{label}</span>
                <span className="md:hidden">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conteúdo da aba selecionada */}
      {activeTab === 'manutencao' && <AnalyticsDashboard tickets={tickets} />}
      {activeTab === 'limpeza' && <CleaningDashboard logs={cleaningLogs} rooms={rooms} />}
      {activeTab === 'residuos' && (
        <WasteDashboard
          tickets={tickets}
          wasteTypes={wasteTypes}
          onSelectTicket={onSelectTicket}
        />
      )}
      {activeTab === 'terceiros_transporte' && (
        <TerceirosTransportePanel tickets={tickets} onSelectTicket={onSelectTicket} />
      )}
    </div>
  );
};

export default BiHubView;
