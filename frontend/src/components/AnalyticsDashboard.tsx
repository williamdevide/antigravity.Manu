import React, { useMemo, useState } from 'react';
import {
  BarChart3,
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
  ShieldCheck,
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
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Ticket, OsCategory, TicketStatus, Prioridade } from '../types';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';
import { useTheme } from '../contexts/ThemeContext';

interface AnalyticsDashboardProps {
  tickets: Ticket[];
}

type DrillSortKey = 'numeroOS' | 'ambiente' | 'categoria' | 'prioridade' | 'status' | 'totalHHT' | 'criadoEm';

const STATUS_META: Record<string, { label: string; color: string }> = {
  novo: { label: 'Novo', color: '#f59e0b' },
  planejado: { label: 'Planejado', color: '#004B8D' },
  em_execucao: { label: 'Em Execução', color: '#4f46e5' },
  aguardando_material: { label: 'Aguard. Peça', color: '#f97316' },
  aguardando_aprovacao: { label: 'Aguard. Aprov.', color: '#9333ea' },
  finalizado: { label: 'Finalizado', color: '#059669' },
  reprovado: { label: 'Devolvido', color: '#b01020' },
};

const CAT_META: Record<OsCategory, { label: string; color: string }> = {
  PREDIAL: { label: 'Predial', color: '#004B8D' },
  EQUIPAMENTO: { label: 'Equipamento', color: '#b01020' },
  UNIDADE_MOVEL: { label: 'Unid. Móvel', color: '#059669' },
  TRANSPORTE: { label: 'Transporte', color: '#4f46e5' },
  COLETA_RESIDUOS: { label: 'Coleta Resíduos', color: '#0d9488' },
};

const PRIO_WEIGHT: Record<Prioridade, number> = {
  BAIXA: 1,
  MEDIA: 2,
  ALTA: 3,
  URGENTE: 4,
  EMERGENCIA: 5,
};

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

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ tickets }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [periodo, setPeriodo] = useState<'7' | '30' | '90' | 'todos' | 'custom'>('30');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<'TODAS' | OsCategory>('TODAS');
  const [blocoFiltro, setBlocoFiltro] = useState('TODOS');
  const [statusFiltro, setStatusFiltro] = useState<'TODOS' | TicketStatus>('TODOS');
  const [prioridadeFiltro, setPrioridadeFiltro] = useState<'TODAS' | Prioridade>('TODAS');
  const [oficialFiltro, setOficialFiltro] = useState('TODOS');
  const [finalidadeFiltro, setFinalidadeFiltro] = useState('TODAS');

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

  const blocos = useMemo(
    () => Array.from(new Set(tickets.map((t) => t.ambiente.bloco))).sort(),
    [tickets],
  );
  const oficiais = useMemo(() => {
    const names = new Set<string>();
    tickets.forEach((t) => {
      t.tecnicosDesignados.forEach((d) => names.add(d.nome));
      t.workLogs.forEach((w) => names.add(w.auxiliarNome));
    });
    return Array.from(names).sort();
  }, [tickets]);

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
    const okCat = categoriaFiltro === 'TODAS' || t.categoria === categoriaFiltro;
    const okBloco = blocoFiltro === 'TODOS' || t.ambiente.bloco === blocoFiltro;
    const okStatus = statusFiltro === 'TODOS' || t.status === statusFiltro;
    const okPrio = prioridadeFiltro === 'TODAS' || t.prioridade === prioridadeFiltro;
    const okFin = finalidadeFiltro === 'TODAS' || t.finalidade === finalidadeFiltro;
    const okOficial =
      oficialFiltro === 'TODOS' ||
      t.tecnicosDesignados.some((d) => d.nome === oficialFiltro) ||
      t.workLogs.some((w) => w.auxiliarNome === oficialFiltro);
    return okCat && okBloco && okStatus && okPrio && okFin && okOficial;
  };

  const filtrados = useMemo(() => {
    return tickets.filter((t) => {
      const ts = new Date(t.criadoEm).getTime();
      const okStart = !dateRange.start || ts >= dateRange.start;
      const okEnd = !dateRange.end || ts <= dateRange.end;
      return okStart && okEnd && matchesFacet(t);
    });
  }, [tickets, dateRange, categoriaFiltro, blocoFiltro, statusFiltro, prioridadeFiltro, oficialFiltro, finalidadeFiltro]);

  const anteriores = useMemo(() => {
    if (!dateRange.prevStart || !dateRange.prevEnd) return [];
    return tickets.filter((t) => {
      const ts = new Date(t.criadoEm).getTime();
      return ts >= dateRange.prevStart! && ts < dateRange.prevEnd! && matchesFacet(t);
    });
  }, [tickets, dateRange, categoriaFiltro, blocoFiltro, statusFiltro, prioridadeFiltro, oficialFiltro, finalidadeFiltro]);

  const hasPrevious = Boolean(dateRange.prevStart && dateRange.prevEnd);

  const metrics = useMemo(() => {
    const calc = (list: Ticket[]) => {
      const total = list.length;
      const finalizadas = list.filter((t) => t.status === 'finalizado');
      const criticasAbertas = list.filter(
        (t) =>
          t.status !== 'finalizado' &&
          (t.prioridade === 'URGENTE' || t.prioridade === 'EMERGENCIA'),
      ).length;
      const hht = list.reduce((acc, t) => acc + (t.totalHHT || 0), 0);
      const preventivas = list.filter(
        (t) => t.finalidade === 'PREVENTIVA' || t.finalidade === 'PREDITIVA',
      ).length;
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
        taxa: total > 0 ? Math.round((finalizadas.length / total) * 100) : 0,
        criticasAbertas,
        hht: Math.round(hht * 100) / 100,
        mediaHht: total > 0 ? Math.round((hht / total) * 100) / 100 : 0,
        mttr: Math.round(mttr * 10) / 10,
        pctPreventiva: total > 0 ? Math.round((preventivas / total) * 100) : 0,
      };
    };

    const curr = calc(filtrados);
    const prev = calc(anteriores);

    // Série temporal (agrupada por dia)
    const dayMap = new Map<string, { label: string; sortKey: string; abertas: number; finalizadas: number }>();
    filtrados.forEach((t) => {
      const d = new Date(t.criadoEm);
      const key = d.toISOString().split('T')[0];
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = dayMap.get(key) || { label, sortKey: key, abertas: 0, finalizadas: 0 };
      row.abertas += 1;
      if (t.status === 'finalizado') row.finalizadas += 1;
      dayMap.set(key, row);
    });
    const serieTemporal = Array.from(dayMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-20);

    // Por status
    const porStatus = Object.entries(STATUS_META).map(([key, cfg]) => ({
      key: key as TicketStatus,
      label: cfg.label,
      color: cfg.color,
      qtd: filtrados.filter((t) => t.status === key).length,
    }));

    // Por categoria
    const porCategoria = (['PREDIAL', 'EQUIPAMENTO', 'UNIDADE_MOVEL', 'TRANSPORTE', 'COLETA_RESIDUOS'] as OsCategory[]).map((cat) => ({
      key: cat,
      name: CAT_META[cat].label,
      color: CAT_META[cat].color,
      value: filtrados.filter((t) => t.categoria === cat).length,
    }));

    // Produtividade por Oficial / Supervisor
    const auxMap = new Map<string, { nome: string; osIds: Set<string>; hht: number }>();
    filtrados.forEach((t) => {
      (t.workLogs || []).forEach((wl) => {
        const cur = auxMap.get(wl.auxiliarNome) || {
          nome: wl.auxiliarNome,
          osIds: new Set<string>(),
          hht: 0,
        };
        cur.osIds.add(t.id);
        cur.hht += Number(wl.horasTrabalhadas) || 0;
        auxMap.set(wl.auxiliarNome, cur);
      });
    });
    const porOficial = Array.from(auxMap.values())
      .map((a) => ({
        nome: a.nome,
        os: a.osIds.size,
        hht: Math.round(a.hht * 100) / 100,
      }))
      .sort((a, b) => b.hht - a.hht);

    // Ranking de ambientes
    const envMap = new Map<string, { codigo: string; nome: string; bloco: string; qtd: number; hht: number }>();
    filtrados.forEach((t) => {
      const k = t.ambiente.codigo || t.ambiente.localNome;
      const cur = envMap.get(k) || {
        codigo: t.ambiente.codigo || t.ambiente.localNome.slice(0, 8),
        nome: t.ambiente.localNome,
        bloco: t.ambiente.bloco,
        qtd: 0,
        hht: 0,
      };
      cur.qtd += 1;
      cur.hht += t.totalHHT || 0;
      envMap.set(k, cur);
    });
    const porAmbiente = Array.from(envMap.values()).sort((a, b) => b.qtd - a.qtd);

    // Insight executivo automático (gargalo + campeão)
    const gargalo = [...porStatus]
      .filter((s) => s.key !== 'finalizado')
      .sort((a, b) => b.qtd - a.qtd)[0];
    const topEnv = porAmbiente[0];
    const topOficial = porOficial[0];

    return {
      curr,
      prev,
      serieTemporal,
      porStatus,
      porCategoria,
      porOficial,
      porAmbiente,
      gargalo,
      topEnv,
      topOficial,
    };
  }, [filtrados, anteriores]);

  const sortedRows = useMemo(
    () =>
      sortItems(filtrados, {
        numeroOS: (t) => t.numeroOS,
        ambiente: (t) => t.ambiente.localNome,
        categoria: (t) => t.categoria,
        prioridade: (t) => PRIO_WEIGHT[t.prioridade] ?? 0,
        status: (t) => t.status,
        totalHHT: (t) => t.totalHHT || 0,
        criadoEm: (t) => new Date(t.criadoEm).getTime(),
      }),
    [filtrados, sortItems],
  );

  const activeChips = [
    categoriaFiltro !== 'TODAS' && {
      label: `Categoria: ${CAT_META[categoriaFiltro].label}`,
      clear: () => setCategoriaFiltro('TODAS'),
    },
    statusFiltro !== 'TODOS' && {
      label: `Status: ${STATUS_META[statusFiltro]?.label || statusFiltro}`,
      clear: () => setStatusFiltro('TODOS'),
    },
    blocoFiltro !== 'TODOS' && {
      label: `Bloco: ${blocoFiltro}`,
      clear: () => setBlocoFiltro('TODOS'),
    },
    oficialFiltro !== 'TODOS' && {
      label: `Profissional: ${oficialFiltro}`,
      clear: () => setOficialFiltro('TODOS'),
    },
    prioridadeFiltro !== 'TODAS' && {
      label: `Prioridade: ${prioridadeFiltro}`,
      clear: () => setPrioridadeFiltro('TODAS'),
    },
    finalidadeFiltro !== 'TODAS' && {
      label: `Finalidade: ${finalidadeFiltro}`,
      clear: () => setFinalidadeFiltro('TODAS'),
    },
  ].filter(Boolean) as Array<{ label: string; clear: () => void }>;

  const clearAllFilters = () => {
    setCategoriaFiltro('TODAS');
    setBlocoFiltro('TODOS');
    setStatusFiltro('TODOS');
    setPrioridadeFiltro('TODAS');
    setOficialFiltro('TODOS');
    setFinalidadeFiltro('TODAS');
  };

  const exportCsv = () => {
    const header = ['NumeroOS', 'Categoria', 'Finalidade', 'Prioridade', 'Status', 'Ambiente', 'Bloco', 'TotalHHT', 'CriadoEm'];
    const rows = sortedRows.map((t) => [
      t.numeroOS,
      t.categoria,
      t.finalidade,
      t.prioridade,
      t.status,
      `"${t.ambiente.localNome.replace(/"/g, '""')}"`,
      `"${t.ambiente.bloco.replace(/"/g, '""')}"`,
      String(t.totalHHT || 0).replace('.', ','),
      new Date(t.criadoEm).toLocaleDateString('pt-BR'),
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bi-atendimentos-sig-manut-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho exclusivo de impressão executiva */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-[#b01020] pb-3">
        <div>
          <h1 className="text-lg font-black text-[#b01020]">
            SIG-Manut — Relatório Executivo de BI (Atendimentos & HHT)
          </h1>
          <p className="text-xs text-slate-600">
            Escola SENAI de Ourinhos (Unidade 7.94) • Emitido em {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="text-right font-mono text-xs">
          <div>{metrics.curr.total} O.S.</div>
          <div className="font-bold">{metrics.curr.hht.toFixed(2)}h HHT</div>
        </div>
      </div>

      {/* Faixa de Insight Executivo Automático */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B0F19] via-[#111827] to-[#3a0a11] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#b01020] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-red-300">
              Insight Executivo Automático • Clique em qualquer gráfico para filtrar
            </div>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug">
              {metrics.gargalo && metrics.gargalo.qtd > 0 ? (
                <>
                  Maior volume em aberto: <strong>{metrics.gargalo.label} ({metrics.gargalo.qtd} O.S.)</strong>
                </>
              ) : (
                <>Fila em aberto zerada no recorte atual.</>
              )}
              {metrics.topEnv && (
                <>
                  {' '}• Ambiente mais demandado: <strong>{metrics.topEnv.codigo} ({metrics.topEnv.qtd} O.S.)</strong>
                </>
              )}
              {metrics.topOficial && (
                <>
                  {' '}• Maior carga HHT: <strong>{metrics.topOficial.nome} ({metrics.topOficial.hht.toFixed(1)}h)</strong>
                </>
              )}
              {metrics.curr.criticasAbertas > 0 && (
                <>
                  {' '}• <span className="text-amber-300 font-bold">{metrics.curr.criticasAbertas} urgente(s)/emergência(s) abertas</span>.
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-xs font-bold cursor-pointer"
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
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
            <option value="custom">Personalizado</option>
          </select>
          {periodo === 'custom' && (
            <>
              <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900" />
              <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900" />
            </>
          )}
          <select value={categoriaFiltro} onChange={(e) => setCategoriaFiltro(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="TODAS">Todas Categorias</option>
            <option value="PREDIAL">Predial</option>
            <option value="EQUIPAMENTO">Equipamento</option>
            <option value="UNIDADE_MOVEL">Unidade Móvel</option>
            <option value="TRANSPORTE">Transporte</option>
            <option value="COLETA_RESIDUOS">Coleta de Resíduos</option>
          </select>
          <select value={blocoFiltro} onChange={(e) => setBlocoFiltro(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="TODOS">Todos os Blocos</option>
            {blocos.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select value={oficialFiltro} onChange={(e) => setOficialFiltro(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="TODOS">Todos Profissionais</option>
            {oficiais.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <select value={statusFiltro} onChange={(e) => setStatusFiltro(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="TODOS">Todos Status</option>
            {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select value={prioridadeFiltro} onChange={(e) => setPrioridadeFiltro(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="TODAS">Todas Prioridades</option>
            <option value="BAIXA">Baixa</option>
            <option value="MEDIA">Média</option>
            <option value="ALTA">Alta</option>
            <option value="URGENTE">Urgente</option>
            <option value="EMERGENCIA">Emergência</option>
          </select>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold text-[#b01020] dark:text-red-400 mr-1">Cross-filter ativo:</span>
            {activeChips.map((chip) => (
              <button
                type="button"
                key={chip.label}
                onClick={chip.clear}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#b01020]/10 dark:bg-red-500/15 text-[#b01020] dark:text-red-300 text-[11px] font-bold cursor-pointer"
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
            <span>Atendimentos</span>
            <Layers className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono">{metrics.curr.total}</span>
            {hasPrevious && <DeltaBadge delta={calcDeltaPct(metrics.curr.total, metrics.prev.total)} />}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            {metrics.curr.finalizadas} fin. ({metrics.curr.taxa}%)
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>HHT Total</span>
            <Clock className="w-4 h-4 text-[#b01020] dark:text-red-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-[#b01020] dark:text-red-400">
              {metrics.curr.hht.toFixed(1)}h
            </span>
            {hasPrevious && <DeltaBadge delta={calcDeltaPct(metrics.curr.hht, metrics.prev.hht)} />}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            Média: {metrics.curr.mediaHht.toFixed(2)}h / O.S.
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>MTTR Médio</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono">{metrics.curr.mttr}h</span>
            {hasPrevious && <DeltaBadge delta={calcDeltaPct(metrics.curr.mttr, metrics.prev.mttr)} invert />}
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            Abertura → aprovação
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Backlog Crítico</span>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
              {metrics.curr.criticasAbertas}
            </span>
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            Urg./Emerg. em aberto
          </div>
        </div>

        <div className="col-span-2 md:col-span-1 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Preventiva / Pred.</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400">
              {metrics.curr.pctPreventiva}%
            </span>
          </div>
          <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
            Meta saudável: ≥ 40%
          </div>
        </div>
      </div>

      {/* Gráficos Linha 1: Evolução Temporal + Donut Categoria */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
            <span>Evolução Temporal (Abertas × Finalizadas)</span>
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.serieTemporal}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="abertas" name="Abertas" stroke="#004B8D" fill="#004B8D" fillOpacity={0.18} strokeWidth={2.5} />
                <Area type="monotone" dataKey="finalizadas" name="Finalizadas" stroke="#059669" fill="#059669" fillOpacity={0.22} strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-1">Categorias (clique p/ filtrar)</h3>
          <p className="text-[11px] text-[#4b5563] dark:text-slate-400 mb-2">
            Cross-filter ativo nas fatias
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.porCategoria}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                  onClick={(d: any) => {
                    if (d?.key) {
                      setCategoriaFiltro((prev) => (prev === d.key ? 'TODAS' : d.key));
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {metrics.porCategoria.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.color}
                      opacity={categoriaFiltro === 'TODAS' || categoriaFiltro === entry.key ? 1 : 0.35}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Gráficos Linha 2: Estado por Status + Produtividade Oficial */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3">Funil por Estado (clique na barra p/ filtrar)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.porStatus} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis type="category" dataKey="label" width={92} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="qtd"
                  name="O.S."
                  radius={[0, 8, 8, 0]}
                  style={{ cursor: 'pointer' }}
                  onClick={(d: any) => {
                    if (d?.key) {
                      setStatusFiltro((prev) => (prev === d.key ? 'TODOS' : d.key));
                    }
                  }}
                >
                  {metrics.porStatus.map((s) => (
                    <Cell
                      key={s.key}
                      fill={s.color}
                      opacity={statusFiltro === 'TODOS' || statusFiltro === s.key ? 1 : 0.35}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3">HHT × O.S. por Profissional (clique p/ filtrar)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={metrics.porOficial}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="nome" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="left"
                  dataKey="hht"
                  name="HHT (h)"
                  fill="#b01020"
                  radius={[8, 8, 0, 0]}
                  style={{ cursor: 'pointer' }}
                  onClick={(d: any) => {
                    if (d?.nome) {
                      setOficialFiltro((prev) => (prev === d.nome ? 'TODOS' : d.nome));
                    }
                  }}
                />
                <Line yAxisId="right" type="monotone" dataKey="os" name="Qtd O.S." stroke="#004B8D" strokeWidth={2.5} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Linha 3: Ambientes + Cards de Finalidade clicáveis */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3">Top Ambientes & Unidades Móveis (Qtd O.S.)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.porAmbiente.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="codigo" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="qtd" name="O.S." fill="#004B8D" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="font-extrabold text-sm">Finalidade (clique p/ filtrar)</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {(['CORRETIVA', 'PREVENTIVA', 'PREDITIVA', 'MELHORIA', 'COLETA'] as const).map((fin) => {
              const count = filtrados.filter((t) => t.finalidade === fin).length;
              const active = finalidadeFiltro === fin;
              return (
                <button
                  type="button"
                  key={fin}
                  onClick={() => setFinalidadeFiltro((prev) => (prev === fin ? 'TODAS' : fin))}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer last:col-span-2 ${
                    active
                      ? 'bg-[#b01020] text-white border-[#b01020]'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-[#d8d9e0] dark:border-slate-700 hover:border-[#b01020]/50'
                  }`}
                >
                  <div className="text-2xl font-black font-mono">{count}</div>
                  <div className={`text-[10px] font-bold uppercase ${active ? 'text-red-100' : 'text-[#4b5563] dark:text-slate-400'}`}>
                    {fin}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tabela Drill-Down Ordenável */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#d8d9e0] dark:border-slate-800 font-bold text-sm flex justify-between items-center">
          <span>Detalhamento do Recorte ({sortedRows.length} O.S.)</span>
          <span className="text-[11px] text-[#4b5563] dark:text-slate-400 font-normal">
            Exibindo até 40 registros
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[11px] text-[#4b5563] dark:text-slate-400">
              <tr>
                <SortableHeader label="O.S." sortKey="numeroOS" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Ambiente" sortKey="ambiente" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Categoria" sortKey="categoria" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Prioridade" sortKey="prioridade" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Status" sortKey="status" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="HHT" sortKey="totalHHT" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" align="right" />
                <SortableHeader label="Abertura" sortKey="criadoEm" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" align="right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedRows.slice(0, 40).map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono font-bold text-[#b01020] dark:text-red-400 whitespace-nowrap">
                    {t.numeroOS}
                  </td>
                  <td className="py-2.5 px-4 font-semibold whitespace-nowrap">{t.ambiente.localNome}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap">{CAT_META[t.categoria]?.label}</td>
                  <td className="py-2.5 px-4 font-bold whitespace-nowrap">{t.prioridade}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: STATUS_META[t.status]?.color || '#475569' }}
                    >
                      {STATUS_META[t.status]?.label || t.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold whitespace-nowrap">
                    {(t.totalHHT || 0).toFixed(2)}h
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-[11px] whitespace-nowrap">
                    {new Date(t.criadoEm).toLocaleDateString('pt-BR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
