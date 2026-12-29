import React, { useMemo, useState } from 'react';
import {
  Recycle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Download,
  Printer,
  Layers,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Filter,
  X,
  Camera,
  FolderOpen,
  Tag,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
import { Ticket, TicketStatus, WasteType } from '../types';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';
import { useTheme } from '../contexts/ThemeContext';

interface WasteDashboardProps {
  tickets: Ticket[];
  wasteTypes: WasteType[];
  onSelectTicket?: (ticket: Ticket) => void;
}

type DrillSortKey =
  | 'numeroOS'
  | 'ambiente'
  | 'tipos'
  | 'status'
  | 'fotos'
  | 'totalHHT'
  | 'criadoEm';

const STATUS_META: Record<string, { label: string; color: string }> = {
  novo: { label: 'Novo', color: '#d97706' },
  planejado: { label: 'Planejado', color: '#004B8D' },
  em_execucao: { label: 'Em Execução', color: '#0284c7' },
  aguardando_material: { label: 'Aguard. Peça', color: '#b45309' },
  aguardando_aprovacao: { label: 'Aguard. Aprov.', color: '#0d9488' },
  finalizado: { label: 'Finalizado', color: '#059669' },
  reprovado: { label: 'Devolvido', color: '#b01020' },
};

const DEFAULT_TYPE_COLOR = '#0d9488';

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function isDangerousName(nome: string, meta?: WasteType): boolean {
  if (meta?.perigoso) return true;
  const lower = normalizeKey(nome);
  return lower.includes('contaminad') || lower.includes('perigos');
}

function getEnvKey(ticket: Ticket): string {
  return ticket.ambiente.codigo || ticket.ambiente.localNome || ticket.ambiente.localId;
}

function getEnvLabel(ticket: Ticket): string {
  return ticket.ambiente.codigo
    ? `${ticket.ambiente.codigo} — ${ticket.ambiente.localNome}`
    : ticket.ambiente.localNome;
}

function calcDeltaPct(curr: number, prev: number): number | null {
  if (prev === 0) return curr > 0 ? 100 : null;
  return Math.round(((curr - prev) / prev) * 100);
}

function DeltaBadge({ delta, invert = false }: { delta: number | null; invert?: boolean }) {
  if (delta === null) return null;
  const good = invert ? delta <= 0 : delta >= 0;
  const Icon = delta >= 0 ? TrendingUp : TrendingDown;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
        good
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
          : 'bg-red-100 text-[#b01020] dark:bg-red-950 dark:text-red-300'
      }`}
    >
      <Icon className="w-3 h-3" />
      {delta > 0 ? '+' : ''}
      {delta}%
    </span>
  );
}

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export const WasteDashboard: React.FC<WasteDashboardProps> = ({
  tickets,
  wasteTypes,
  onSelectTicket,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [periodo, setPeriodo] = useState<'7' | '30' | '90' | 'todos' | 'custom'>('30');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('TODOS');
  const [blocoFiltro, setBlocoFiltro] = useState('TODOS');
  const [ambienteFiltro, setAmbienteFiltro] = useState('TODOS');
  const [statusFiltro, setStatusFiltro] = useState<'TODOS' | TicketStatus>('TODOS');
  const [profissionalFiltro, setProfissionalFiltro] = useState('TODOS');

  const { sortState, toggleSort, sortItems } = useTableSort<DrillSortKey>();

  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#cbd5e1' : '#334155';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
    borderRadius: 12,
    fontSize: 12,
    color: isDark ? '#f1f5f9' : '#0f172a',
  };

  // Isola exclusivamente chamados de coleta de resíduos
  const wasteTickets = useMemo(
    () => tickets.filter((t) => t.categoria === 'COLETA_RESIDUOS'),
    [tickets],
  );

  // Mapa rápido por nome normalizado para recuperar cor e periculosidade mesmo após edição
  const wasteTypeMap = useMemo(() => {
    const map = new Map<string, WasteType>();
    wasteTypes.forEach((wt) => {
      map.set(normalizeKey(wt.nome), wt);
    });
    return map;
  }, [wasteTypes]);

  // Opções de filtros derivadas dos tipos cadastrados e do histórico de coletas
  const tipoOptions = useMemo(() => {
    const names = new Set<string>();
    wasteTypes.forEach((wt) => names.add(wt.nome));
    wasteTickets.forEach((t) => (t.residuosTipos || []).forEach((n) => names.add(n)));
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [wasteTypes, wasteTickets]);

  const blocos = useMemo(
    () => Array.from(new Set(wasteTickets.map((t) => t.ambiente.bloco))).sort(),
    [wasteTickets],
  );

  const ambientesMap = useMemo(() => {
    const map = new Map<string, { key: string; label: string; bloco: string }>();
    wasteTickets.forEach((t) => {
      const key = getEnvKey(t);
      if (!map.has(key)) {
        map.set(key, { key, label: getEnvLabel(t), bloco: t.ambiente.bloco });
      }
    });
    return map;
  }, [wasteTickets]);

  const ambientesOptions = useMemo(
    () => Array.from(ambientesMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')),
    [ambientesMap],
  );

  const profissionais = useMemo(() => {
    const names = new Set<string>();
    wasteTickets.forEach((t) => {
      t.tecnicosDesignados.forEach((d) => names.add(d.nome));
      t.workLogs.forEach((w) => names.add(w.auxiliarNome));
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [wasteTickets]);

  const dateRange = useMemo(() => {
    const now = Date.now();
    if (periodo === 'custom') {
      const start = dataInicio ? new Date(`${dataInicio}T00:00:00`).getTime() : null;
      const end = dataFim ? new Date(`${dataFim}T23:59:59`).getTime() : null;
      return { start, end, prevStart: null as number | null, prevEnd: null as number | null };
    }
    if (periodo === 'todos') {
      return { start: null, end: null, prevStart: null, prevEnd: null };
    }
    const ms = Number(periodo) * 86400000;
    return {
      start: now - ms,
      end: now,
      prevStart: now - ms * 2,
      prevEnd: now - ms,
    };
  }, [periodo, dataInicio, dataFim]);

  const matchesFacet = (t: Ticket) => {
    const okTipo =
      tipoFiltro === 'TODOS' ||
      (t.residuosTipos || []).some((n) => normalizeKey(n) === normalizeKey(tipoFiltro));
    const okBloco = blocoFiltro === 'TODOS' || t.ambiente.bloco === blocoFiltro;
    const okAmb = ambienteFiltro === 'TODOS' || getEnvKey(t) === ambienteFiltro;
    const okStatus = statusFiltro === 'TODOS' || t.status === statusFiltro;
    const okProf =
      profissionalFiltro === 'TODOS' ||
      t.tecnicosDesignados.some((d) => d.nome === profissionalFiltro) ||
      t.workLogs.some((w) => w.auxiliarNome === profissionalFiltro);
    return okTipo && okBloco && okAmb && okStatus && okProf;
  };

  const filtrados = useMemo(() => {
    return wasteTickets.filter((t) => {
      const ts = new Date(t.criadoEm).getTime();
      const okStart = !dateRange.start || ts >= dateRange.start;
      const okEnd = !dateRange.end || ts <= dateRange.end;
      return okStart && okEnd && matchesFacet(t);
    });
  }, [
    wasteTickets,
    dateRange,
    tipoFiltro,
    blocoFiltro,
    ambienteFiltro,
    statusFiltro,
    profissionalFiltro,
  ]);

  const anteriores = useMemo(() => {
    if (!dateRange.prevStart || !dateRange.prevEnd) return [];
    return wasteTickets.filter((t) => {
      const ts = new Date(t.criadoEm).getTime();
      return ts >= dateRange.prevStart! && ts < dateRange.prevEnd! && matchesFacet(t);
    });
  }, [
    wasteTickets,
    dateRange,
    tipoFiltro,
    blocoFiltro,
    ambienteFiltro,
    statusFiltro,
    profissionalFiltro,
  ]);

  const hasPrevious = Boolean(dateRange.prevStart && dateRange.prevEnd);

  const metrics = useMemo(() => {
    const calc = (list: Ticket[]) => {
      const total = list.length;
      const finalizadas = list.filter((t) => t.status === 'finalizado');
      const abertas = list.filter((t) => t.status !== 'finalizado');
      const perigosasAbertas = abertas.filter((t) =>
        (t.residuosTipos || []).some((nome) =>
          isDangerousName(nome, wasteTypeMap.get(normalizeKey(nome))),
        ),
      ).length;
      const ocorrencias = list.reduce(
        (acc, t) => acc + (Array.isArray(t.residuosTipos) ? t.residuosTipos.length : 0),
        0,
      );
      const hht = list.reduce((acc, t) => acc + (t.totalHHT || 0), 0);
      const tempos = finalizadas
        .map((t) => {
          const fim = t.avaliacao?.validadoPor.validadoEm || t.execucao?.dataConclusao;
          if (!fim) return null;
          return (new Date(fim).getTime() - new Date(t.criadoEm).getTime()) / 3600000;
        })
        .filter((v): v is number => v !== null && v > 0);
      const mttr = tempos.length > 0 ? tempos.reduce((a, b) => a + b, 0) / tempos.length : 0;

      return {
        total,
        finalizadas: finalizadas.length,
        abertas: abertas.length,
        taxa: total > 0 ? Math.round((finalizadas.length / total) * 100) : 0,
        perigosasAbertas,
        ocorrencias,
        hht: Math.round(hht * 100) / 100,
        mediaHht: total > 0 ? Math.round((hht / total) * 100) / 100 : 0,
        mttr: Math.round(mttr * 10) / 10,
      };
    };

    const curr = calc(filtrados);
    const prev = calc(anteriores);

    // Contagem por tipo de resíduo (sem peso/kg — apenas número de coletas que citam o tipo)
    const tipoMap = new Map<
      string,
      { nome: string; corHex: string; perigoso: boolean; qtd: number; ordem: number }
    >();

    // Mantém os tipos ativos cadastrados visíveis mesmo se zerados no recorte
    wasteTypes
      .filter((wt) => wt.ativo !== false)
      .forEach((wt) => {
        tipoMap.set(normalizeKey(wt.nome), {
          nome: wt.nome,
          corHex: wt.corHex || DEFAULT_TYPE_COLOR,
          perigoso: isDangerousName(wt.nome, wt),
          qtd: 0,
          ordem: wt.ordem,
        });
      });

    filtrados.forEach((t) => {
      (t.residuosTipos || []).forEach((rawNome) => {
        const key = normalizeKey(rawNome);
        const meta = wasteTypeMap.get(key);
        const dangerous = isDangerousName(rawNome, meta);
        const existing = tipoMap.get(key);
        if (existing) {
          existing.qtd += 1;
        } else {
          tipoMap.set(key, {
            nome: meta?.nome || rawNome,
            corHex: meta?.corHex || (dangerous ? '#b01020' : DEFAULT_TYPE_COLOR),
            perigoso: dangerous,
            qtd: 1,
            ordem: meta?.ordem ?? 999,
          });
        }
      });
    });

    const porTipo = Array.from(tipoMap.values()).sort(
      (a, b) => b.qtd - a.qtd || a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'),
    );

    const totalOcorrencias = porTipo.reduce((acc, item) => acc + item.qtd, 0);
    const porTipoPizza = porTipo
      .filter((item) => item.qtd > 0)
      .map((item) => ({
        ...item,
        percentual: totalOcorrencias > 0 ? Math.round((item.qtd / totalOcorrencias) * 100) : 0,
      }));

    // Série temporal de coletas
    const dayMap = new Map<
      string,
      { label: string; sortKey: string; abertas: number; concluidas: number }
    >();
    filtrados.forEach((t) => {
      const d = new Date(t.criadoEm);
      const key = d.toISOString().split('T')[0];
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = dayMap.get(key) || { label, sortKey: key, abertas: 0, concluidas: 0 };
      row.abertas += 1;
      if (t.status === 'finalizado') row.concluidas += 1;
      dayMap.set(key, row);
    });
    const serieTemporal = Array.from(dayMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-20);

    // Top ambientes geradores de resíduos
    const envMap = new Map<
      string,
      { key: string; codigo: string; nome: string; bloco: string; qtd: number; hht: number }
    >();
    filtrados.forEach((t) => {
      const key = getEnvKey(t);
      const cur = envMap.get(key) || {
        key,
        codigo: t.ambiente.codigo || t.ambiente.localNome.slice(0, 8),
        nome: t.ambiente.localNome,
        bloco: t.ambiente.bloco,
        qtd: 0,
        hht: 0,
      };
      cur.qtd += 1;
      cur.hht += t.totalHHT || 0;
      envMap.set(key, cur);
    });
    const porAmbiente = Array.from(envMap.values()).sort(
      (a, b) => b.qtd - a.qtd || a.codigo.localeCompare(b.codigo, 'pt-BR'),
    );

    const topTipo = porTipo.find((item) => item.qtd > 0) || null;
    const topEnv = porAmbiente[0] || null;

    return {
      curr,
      prev,
      porTipo,
      porTipoPizza,
      serieTemporal,
      porAmbiente,
      topTipo,
      topEnv,
    };
  }, [filtrados, anteriores, wasteTypes, wasteTypeMap]);

  const sortedRows = useMemo(
    () =>
      sortItems(filtrados, {
        numeroOS: (t) => t.numeroOS,
        ambiente: (t) => getEnvLabel(t),
        tipos: (t) => (t.residuosTipos || []).join(', '),
        status: (t) => STATUS_META[t.status]?.label || t.status,
        fotos: (t) => (t.fotosAvaria?.length || 0) + (t.execucao?.fotosConclusao?.length || 0),
        totalHHT: (t) => t.totalHHT || 0,
        criadoEm: (t) => new Date(t.criadoEm).getTime(),
      }),
    [filtrados, sortItems],
  );

  const activeChips = [
    tipoFiltro !== 'TODOS' && {
      label: `Tipo: ${tipoFiltro}`,
      clear: () => setTipoFiltro('TODOS'),
    },
    blocoFiltro !== 'TODOS' && {
      label: `Bloco: ${blocoFiltro}`,
      clear: () => setBlocoFiltro('TODOS'),
    },
    ambienteFiltro !== 'TODOS' && {
      label: `Ambiente: ${ambientesMap.get(ambienteFiltro)?.label || ambienteFiltro}`,
      clear: () => setAmbienteFiltro('TODOS'),
    },
    statusFiltro !== 'TODOS' && {
      label: `Status: ${STATUS_META[statusFiltro]?.label || statusFiltro}`,
      clear: () => setStatusFiltro('TODOS'),
    },
    profissionalFiltro !== 'TODOS' && {
      label: `Profissional: ${profissionalFiltro}`,
      clear: () => setProfissionalFiltro('TODOS'),
    },
  ].filter(Boolean) as Array<{ label: string; clear: () => void }>;

  const clearAllFilters = () => {
    setTipoFiltro('TODOS');
    setBlocoFiltro('TODOS');
    setAmbienteFiltro('TODOS');
    setStatusFiltro('TODOS');
    setProfissionalFiltro('TODOS');
  };

  const toggleTipoFilter = (nome?: string) => {
    if (!nome) return;
    setTipoFiltro((prev) => (normalizeKey(prev) === normalizeKey(nome) ? 'TODOS' : nome));
  };

  const toggleAmbienteFilter = (key?: string) => {
    if (!key) return;
    setAmbienteFiltro((prev) => (prev === key ? 'TODOS' : key));
  };

  const exportCsv = () => {
    const header = [
      'Protocolo',
      'TiposResiduo',
      'Status',
      'Ambiente',
      'Bloco',
      'Solicitante',
      'HHT',
      'Abertura',
      'Conclusao',
    ];
    const rows = sortedRows.map((t) => {
      const conclusao = t.avaliacao?.validadoPor.validadoEm || t.execucao?.dataConclusao || '';
      return [
        t.numeroOS,
        escapeCsvCell((t.residuosTipos || []).join(', ')),
        STATUS_META[t.status]?.label || t.status,
        escapeCsvCell(getEnvLabel(t)),
        escapeCsvCell(t.ambiente.bloco),
        escapeCsvCell(t.solicitante.nome),
        String(t.totalHHT || 0).replace('.', ','),
        new Date(t.criadoEm).toLocaleDateString('pt-BR'),
        conclusao ? new Date(conclusao).toLocaleDateString('pt-BR') : '',
      ];
    });
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bi-coleta-residuos-sig-manut-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const barHeight = Math.max(260, metrics.porTipo.length * 32);

  return (
    <div className="space-y-4">
      {/* Cabeçalho exclusivo de impressão executiva */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-[#0d9488] pb-3">
        <div>
          <h1 className="text-lg font-black text-[#0f766e]">
            SIG-Manut — Relatório Executivo de Coleta de Resíduos
          </h1>
          <p className="text-xs text-slate-600">
            Escola SENAI de Ourinhos (Unidade 7.94) • Emitido em{' '}
            {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="text-right font-mono text-xs">
          <div>{metrics.curr.total} coleta(s)</div>
          <div className="font-bold">{metrics.curr.ocorrencias} ocorrência(s) por tipo</div>
        </div>
      </div>

      {/* Faixa de Insight Executivo Automático */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B0F19] via-[#0f172a] to-[#0f3d3e] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0d9488] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-teal-300">
              Insight Executivo Automático • Clique em qualquer gráfico para filtrar
            </div>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug">
              {metrics.topTipo ? (
                <>
                  Resíduo mais coletado:{' '}
                  <strong>
                    {metrics.topTipo.nome} ({metrics.topTipo.qtd} coleta(s))
                  </strong>
                </>
              ) : (
                <>Nenhuma coleta registrada no recorte atual.</>
              )}
              {metrics.topEnv && (
                <>
                  {' '}
                  • Maior gerador:{' '}
                  <strong>
                    {metrics.topEnv.codigo} ({metrics.topEnv.qtd} coleta(s))
                  </strong>
                </>
              )}{' '}
              • <strong>{metrics.curr.finalizadas}</strong> concluída(s) /{' '}
              <strong>{metrics.curr.abertas}</strong> em aberto
              {metrics.curr.perigosasAbertas > 0 && (
                <>
                  {' '}
                  •{' '}
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {metrics.curr.perigosasAbertas} coleta(s) em aberto de resíduo perigoso
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 print:hidden shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>PDF Executivo</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros Interativos */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-extrabold text-[#4b5563] dark:text-slate-400 mr-1">
            <Filter className="w-3.5 h-3.5" /> Filtros:
          </span>
          <select
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as typeof periodo)}
            className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
            <option value="custom">Personalizado</option>
          </select>
          {periodo === 'custom' && (
            <>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </>
          )}
          <select
            value={tipoFiltro}
            onChange={(e) => setTipoFiltro(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold max-w-[240px]"
          >
            <option value="TODOS">Todos os Tipos</option>
            {tipoOptions.map((nome) => (
              <option key={nome} value={nome}>
                {nome}
              </option>
            ))}
          </select>
          <select
            value={blocoFiltro}
            onChange={(e) => setBlocoFiltro(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODOS">Todos os Blocos</option>
            {blocos.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <select
            value={ambienteFiltro}
            onChange={(e) => setAmbienteFiltro(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold max-w-[240px]"
          >
            <option value="TODOS">Todos Ambientes</option>
            {ambientesOptions.map((env) => (
              <option key={env.key} value={env.key}>
                {env.label}
              </option>
            ))}
          </select>
          <select
            value={statusFiltro}
            onChange={(e) => setStatusFiltro(e.target.value as 'TODOS' | TicketStatus)}
            className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODOS">Todos Status</option>
            {Object.entries(STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
          <select
            value={profissionalFiltro}
            onChange={(e) => setProfissionalFiltro(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODOS">Todos Profissionais</option>
            {profissionais.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold text-[#0d9488] dark:text-teal-400 mr-1">
              Cross-filter ativo:
            </span>
            {activeChips.map((chip) => (
              <button
                type="button"
                key={chip.label}
                onClick={chip.clear}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-[11px] font-bold cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-[11px] font-bold text-[#004B8D] dark:text-sky-400 hover:underline ml-1 cursor-pointer"
            >
              Limpar tudo
            </button>
          </div>
        )}
      </div>

      {/* 5 KPI Cards com Delta vs. Período Anterior */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Total de Coletas</span>
            <Recycle className="w-4 h-4 text-[#0d9488] dark:text-teal-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono">{metrics.curr.total}</span>
            {hasPrevious && <DeltaBadge delta={calcDeltaPct(metrics.curr.total, metrics.prev.total)} />}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            {metrics.curr.finalizadas} fin. ({metrics.curr.taxa}%)
          </div>
        </div>

        <div
          className={`bg-white dark:bg-[#111827] border rounded-2xl p-4 space-y-1 ${
            metrics.curr.perigosasAbertas > 0
              ? 'border-[#b01020]/50 dark:border-red-700/70 bg-red-50/40 dark:bg-red-950/15'
              : 'border-[#d8d9e0] dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Coletas em Aberto</span>
            {metrics.curr.perigosasAbertas > 0 ? (
              <AlertTriangle className="w-4 h-4 text-[#b01020] dark:text-red-400" />
            ) : (
              <FolderOpen className="w-4 h-4 text-[#d97706] dark:text-amber-400" />
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-2xl font-black font-mono ${
                metrics.curr.perigosasAbertas > 0
                  ? 'text-[#b01020] dark:text-red-400'
                  : 'text-[#d97706] dark:text-amber-400'
              }`}
            >
              {metrics.curr.abertas}
            </span>
            {hasPrevious && (
              <DeltaBadge delta={calcDeltaPct(metrics.curr.abertas, metrics.prev.abertas)} invert />
            )}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            {metrics.curr.perigosasAbertas > 0 ? (
              <span className="font-bold text-[#b01020] dark:text-red-300">
                {metrics.curr.perigosasAbertas} perigosa(s) pendente(s)
              </span>
            ) : (
              'Sem resíduo perigoso aberto'
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Ocorrências p/ Tipo</span>
            <Tag className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-[#004B8D] dark:text-sky-400">
              {metrics.curr.ocorrencias}
            </span>
            {hasPrevious && (
              <DeltaBadge delta={calcDeltaPct(metrics.curr.ocorrencias, metrics.prev.ocorrencias)} />
            )}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            Soma de tipos marcados
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>MTTR Médio</span>
            <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono">{metrics.curr.mttr}h</span>
            {hasPrevious && (
              <DeltaBadge delta={calcDeltaPct(metrics.curr.mttr, metrics.prev.mttr)} invert />
            )}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            Abertura → conclusão
          </div>
        </div>

        <div className="col-span-2 md:col-span-1 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>HHT em Coletas</span>
            <Clock className="w-4 h-4 text-[#b45309] dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-[#b45309] dark:text-amber-400">
              {metrics.curr.hht.toFixed(1)}h
            </span>
            {hasPrevious && <DeltaBadge delta={calcDeltaPct(metrics.curr.hht, metrics.prev.hht)} />}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            Média: {metrics.curr.mediaHht.toFixed(2)}h / coleta
          </div>
        </div>
      </div>

      {/* Gráficos Linha 1: Principal (Coletas por Tipo) + Donut (Participação %) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <Recycle className="w-4 h-4 text-[#0d9488] dark:text-teal-400" />
              <span>Coletas por Tipo de Resíduo (clique na barra p/ filtrar)</span>
            </h3>
            <span className="text-[11px] text-[#4b5563] dark:text-slate-400">
              Contagem de ocorrências por tipo
            </span>
          </div>
          {metrics.porTipo.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#4b5563] dark:text-slate-400">
              Nenhum tipo de resíduo cadastrado ou registrado no período.
            </div>
          ) : (
            <div style={{ height: barHeight }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.porTipo}
                  layout="vertical"
                  margin={{ left: 12, right: 20, top: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    width={170}
                    tick={{ fill: tickColor, fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: any) => [`${value} coleta(s)`, 'Ocorrências']}
                  />
                  <Bar
                    dataKey="qtd"
                    name="Coletas"
                    radius={[0, 8, 8, 0]}
                    style={{ cursor: 'pointer' }}
                    onClick={(d: any) => toggleTipoFilter(d?.nome)}
                  >
                    {metrics.porTipo.map((entry) => {
                      const active =
                        tipoFiltro === 'TODOS' ||
                        normalizeKey(tipoFiltro) === normalizeKey(entry.nome);
                      return (
                        <Cell
                          key={entry.nome}
                          fill={entry.corHex}
                          opacity={active ? 1 : 0.3}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col">
          <h3 className="font-extrabold text-sm mb-1">Participação por Tipo (%)</h3>
          <p className="text-[11px] text-[#4b5563] dark:text-slate-400 mb-2">
            Clique na fatia para filtrar o painel
          </p>
          {metrics.porTipoPizza.length === 0 ? (
            <div className="flex-1 min-h-[240px] flex items-center justify-center text-xs text-[#4b5563] dark:text-slate-400">
              Sem ocorrências no recorte atual.
            </div>
          ) : (
            <div className="flex-1 min-h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.porTipoPizza}
                    dataKey="qtd"
                    nameKey="nome"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={2}
                    onClick={(d: any) => toggleTipoFilter(d?.nome)}
                    style={{ cursor: 'pointer' }}
                  >
                    {metrics.porTipoPizza.map((entry) => {
                      const active =
                        tipoFiltro === 'TODOS' ||
                        normalizeKey(tipoFiltro) === normalizeKey(entry.nome);
                      return (
                        <Cell
                          key={entry.nome}
                          fill={entry.corHex}
                          opacity={active ? 1 : 0.3}
                        />
                      );
                    })}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: any, _name: any, item: any) => [
                      `${value} coleta(s) (${item?.payload?.percentual ?? 0}%)`,
                      item?.payload?.nome || 'Tipo',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Gráficos Linha 2: Evolução Temporal + Top Ambientes Geradores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3 flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
            <span>Evolução Temporal de Coletas (Abertas × Concluídas)</span>
          </h3>
          {metrics.serieTemporal.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#4b5563] dark:text-slate-400">
              Sem dados temporais no período selecionado.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.serieTemporal}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="abertas"
                    name="Abertas"
                    stroke="#004B8D"
                    fill="#004B8D"
                    fillOpacity={0.18}
                    strokeWidth={2.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="concluidas"
                    name="Concluídas"
                    stroke="#059669"
                    fill="#059669"
                    fillOpacity={0.22}
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3">
            Top Ambientes Geradores de Resíduos (clique p/ filtrar)
          </h3>
          {metrics.porAmbiente.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#4b5563] dark:text-slate-400">
              Sem ambientes registrados no recorte atual.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.porAmbiente.slice(0, 10)}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="codigo" tick={{ fill: tickColor, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(_label, payload) => {
                      const row = payload?.[0]?.payload;
                      return row ? `${row.codigo} — ${row.nome}` : '';
                    }}
                    formatter={(value: any) => [`${value} coleta(s)`, 'Coletas']}
                  />
                  <Bar
                    dataKey="qtd"
                    name="Coletas"
                    radius={[8, 8, 0, 0]}
                    style={{ cursor: 'pointer' }}
                    onClick={(d: any) => toggleAmbienteFilter(d?.key)}
                  >
                    {metrics.porAmbiente.slice(0, 10).map((env) => (
                      <Cell
                        key={env.key}
                        fill="#004B8D"
                        opacity={ambienteFiltro === 'TODOS' || ambienteFiltro === env.key ? 1 : 0.3}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Tabela Drill-Down Ordenável */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#d8d9e0] dark:border-slate-800 font-bold text-sm flex flex-wrap justify-between items-center gap-2">
          <span>Detalhamento das Coletas ({sortedRows.length})</span>
          <span className="text-[11px] text-[#4b5563] dark:text-slate-400 font-normal">
            {onSelectTicket
              ? 'Clique em uma linha para abrir os detalhes • Exibindo até 50 registros'
              : 'Exibindo até 50 registros'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[11px] text-[#4b5563] dark:text-slate-400">
              <tr>
                <SortableHeader
                  label="O.S."
                  sortKey="numeroOS"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-2.5 px-4"
                />
                <SortableHeader
                  label="Ambiente"
                  sortKey="ambiente"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-2.5 px-4"
                />
                <SortableHeader
                  label="Tipos de Resíduo"
                  sortKey="tipos"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-2.5 px-4"
                />
                <SortableHeader
                  label="Status"
                  sortKey="status"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-2.5 px-4"
                />
                <SortableHeader
                  label="Fotos (Antes/Depois)"
                  sortKey="fotos"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-2.5 px-4"
                  align="center"
                />
                <SortableHeader
                  label="HHT"
                  sortKey="totalHHT"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-2.5 px-4"
                  align="right"
                />
                <SortableHeader
                  label="Abertura"
                  sortKey="criadoEm"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-2.5 px-4"
                  align="right"
                />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-[#4b5563] dark:text-slate-400"
                  >
                    Nenhuma coleta de resíduos encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                sortedRows.slice(0, 50).map((t) => {
                  const fotosAntes = t.fotosAvaria?.length || 0;
                  const fotosDepois = t.execucao?.fotosConclusao?.length || 0;
                  const tipos = t.residuosTipos || [];

                  return (
                    <tr
                      key={t.id}
                      onClick={() => onSelectTicket?.(t)}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        onSelectTicket ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono font-bold text-[#0f766e] dark:text-teal-400 whitespace-nowrap">
                        {t.numeroOS}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-semibold">{t.ambiente.localNome}</div>
                        <div className="text-[10px] text-[#4b5563] dark:text-slate-400">
                          {t.ambiente.codigo ? `${t.ambiente.codigo} • ` : ''}
                          {t.ambiente.bloco}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        {tipos.length === 0 ? (
                          <span className="text-[#4b5563] dark:text-slate-400">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-[320px]">
                            {tipos.map((nome) => {
                              const meta = wasteTypeMap.get(normalizeKey(nome));
                              const dangerous = isDangerousName(nome, meta);
                              const bgColor =
                                meta?.corHex || (dangerous ? '#b01020' : DEFAULT_TYPE_COLOR);
                              return (
                                <span
                                  key={nome}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white whitespace-nowrap"
                                  style={{ backgroundColor: bgColor }}
                                >
                                  {dangerous && <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
                                  <span>{nome}</span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: STATUS_META[t.status]?.color || '#475569' }}
                        >
                          {STATUS_META[t.status]?.label || t.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#334155] dark:text-slate-300">
                          <Camera className="w-3.5 h-3.5 text-[#475569] dark:text-slate-400" />
                          <span>{fotosAntes}</span>
                          <span className="text-slate-400">/</span>
                          <span
                            className={
                              fotosDepois > 0
                                ? 'text-[#059669] dark:text-emerald-400 font-bold'
                                : 'text-slate-400'
                            }
                          >
                            {fotosDepois}
                          </span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold whitespace-nowrap">
                        {(t.totalHHT || 0).toFixed(2)}h
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[11px] whitespace-nowrap">
                        {new Date(t.criadoEm).toLocaleDateString('pt-BR')}
                      </td>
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

export default WasteDashboard;
