import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  Download,
  Printer,
  Filter,
  TrendingUp,
  TrendingDown,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import { CleaningLog, RoomEnvironment } from '../types';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';
import { useTheme } from '../contexts/ThemeContext';

interface CleaningDashboardProps {
  logs: CleaningLog[];
  rooms?: RoomEnvironment[];
}

type CleaningSortKey = 'iniciadoEm' | 'ambiente' | 'profissionalNome' | 'duracaoMinutos' | 'status';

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

export const CleaningDashboard: React.FC<CleaningDashboardProps> = ({ logs, rooms = [] }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [periodo, setPeriodo] = useState<'1' | '7' | '30' | '90' | 'todos' | 'custom'>('30');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [envFiltro, setEnvFiltro] = useState('TODOS');
  const [profFiltro, setProfFiltro] = useState('TODOS');
  const [statusFiltro, setStatusFiltro] = useState<'TODOS' | 'concluida' | 'em_andamento' | 'cancelada'>('TODOS');
  const { sortState, toggleSort, sortItems } = useTableSort<CleaningSortKey>();

  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#cbd5e1' : '#334155';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
    borderRadius: 12,
    fontSize: 12,
    color: isDark ? '#f1f5f9' : '#0f172a',
  };

  const ambientes = useMemo(
    () => Array.from(new Set(logs.map((l) => `${l.environmentCodigo} — ${l.environmentNome}`))).sort(),
    [logs],
  );
  const profissionais = useMemo(
    () => Array.from(new Set(logs.map((l) => l.profissionalNome))).sort(),
    [logs],
  );

  // Semáforo de cobertura por ambiente (usa todos os logs para refletir última limpeza real)
  const semaforo = useMemo(() => {
    const baseRooms =
      rooms.length > 0
        ? rooms.filter((r) => r.ativo !== false).map((r) => ({ codigo: r.codigo, nome: r.nome }))
        : Array.from(new Map(logs.map((l) => [l.environmentCodigo, { codigo: l.environmentCodigo, nome: l.environmentNome }])).values());

    return baseRooms
      .map((r) => {
        const last = logs
          .filter((l) => l.environmentCodigo === r.codigo && l.status === 'concluida')
          .sort((a, b) => new Date(b.iniciadoEm).getTime() - new Date(a.iniciadoEm).getTime())[0];
        const days = last ? Math.floor((Date.now() - new Date(last.iniciadoEm).getTime()) / 86400000) : 999;
        const level: 'verde' | 'amarelo' | 'vermelho' =
          days < 2 ? 'verde' : days <= 5 ? 'amarelo' : 'vermelho';
        return { ...r, label: `${r.codigo} — ${r.nome}`, lastAt: last?.iniciadoEm || null, days, level };
      })
      .sort((a, b) => b.days - a.days);
  }, [logs, rooms]);

  const dateRange = useMemo(() => {
    const now = Date.now();
    if (periodo === 'custom') {
      return {
        start: dataInicio ? new Date(`${dataInicio}T00:00:00`).getTime() : null,
        end: dataFim ? new Date(`${dataFim}T23:59:59`).getTime() : null,
        prevStart: null as number | null,
        prevEnd: null as number | null,
      };
    }
    if (periodo === 'todos') return { start: null, end: null, prevStart: null, prevEnd: null };
    const ms = Number(periodo) * 86400000;
    return { start: now - ms, end: now, prevStart: now - ms * 2, prevEnd: now - ms };
  }, [periodo, dataInicio, dataFim]);

  const matchesFacet = (l: CleaningLog) => {
    const envLabel = `${l.environmentCodigo} — ${l.environmentNome}`;
    const okEnv = envFiltro === 'TODOS' || envLabel === envFiltro;
    const okProf = profFiltro === 'TODOS' || l.profissionalNome === profFiltro;
    const okStatus = statusFiltro === 'TODOS' || l.status === statusFiltro;
    return okEnv && okProf && okStatus;
  };

  const filtrados = useMemo(() => {
    return logs.filter((l) => {
      const ts = new Date(l.iniciadoEm).getTime();
      const okStart = !dateRange.start || ts >= dateRange.start;
      const okEnd = !dateRange.end || ts <= dateRange.end;
      return okStart && okEnd && matchesFacet(l);
    });
  }, [logs, dateRange, envFiltro, profFiltro, statusFiltro]);

  const anteriores = useMemo(() => {
    if (!dateRange.prevStart || !dateRange.prevEnd) return [];
    return logs.filter((l) => {
      const ts = new Date(l.iniciadoEm).getTime();
      return ts >= dateRange.prevStart! && ts < dateRange.prevEnd! && matchesFacet(l);
    });
  }, [logs, dateRange, envFiltro, profFiltro, statusFiltro]);

  const hasPrevious = Boolean(dateRange.prevStart && dateRange.prevEnd);

  const sortedFiltrados = useMemo(
    () =>
      sortItems(filtrados, {
        iniciadoEm: (l) => new Date(l.iniciadoEm).getTime(),
        ambiente: (l) => `${l.environmentCodigo} ${l.environmentNome}`,
        profissionalNome: (l) => l.profissionalNome,
        duracaoMinutos: (l) => l.duracaoMinutos ?? null,
        status: (l) => l.status,
      }),
    [filtrados, sortItems],
  );

  const stats = useMemo(() => {
    const calc = (list: CleaningLog[]) => {
      const concluidas = list.filter((l) => l.status === 'concluida');
      const emAndamento = list.filter((l) => l.status === 'em_andamento');
      const canceladas = list.filter((l) => l.status === 'cancelada');
      const durs = concluidas
        .map((l) => l.duracaoMinutos)
        .filter((v): v is number => typeof v === 'number' && v >= 0);
      const tempoMedio =
        durs.length > 0 ? Math.round((durs.reduce((a, b) => a + b, 0) / durs.length) * 10) / 10 : 0;
      const taxaCanc = list.length > 0 ? Math.round((canceladas.length / list.length) * 100) : 0;
      return { concluidas: concluidas.length, emAndamento: emAndamento.length, canceladas: canceladas.length, tempoMedio, taxaCanc };
    };

    const curr = calc(filtrados);
    const prev = calc(anteriores);

    // Série diária
    const dayMap = new Map<string, { label: string; sortKey: string; concluidas: number; canceladas: number }>();
    filtrados.forEach((l) => {
      const d = new Date(l.iniciadoEm);
      const key = d.toISOString().split('T')[0];
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = dayMap.get(key) || { label, sortKey: key, concluidas: 0, canceladas: 0 };
      if (l.status === 'concluida') row.concluidas += 1;
      if (l.status === 'cancelada') row.canceladas += 1;
      dayMap.set(key, row);
    });
    const serieDiaria = Array.from(dayMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-15);

    // Por ambiente
    const envMap = new Map<string, { codigo: string; label: string; count: number; totalMin: number }>();
    filtrados.filter((l) => l.status === 'concluida').forEach((l) => {
      const key = `${l.environmentCodigo} — ${l.environmentNome}`;
      const cur = envMap.get(key) || { codigo: l.environmentCodigo, label: key, count: 0, totalMin: 0 };
      cur.count += 1;
      cur.totalMin += l.duracaoMinutos || 0;
      envMap.set(key, cur);
    });
    const porAmbiente = Array.from(envMap.values())
      .map((e) => ({ ...e, media: e.count > 0 ? Math.round((e.totalMin / e.count) * 10) / 10 : 0 }))
      .sort((a, b) => b.count - a.count);

    // Por profissional
    const profMap = new Map<string, { nome: string; count: number; totalMin: number }>();
    filtrados.filter((l) => l.status === 'concluida').forEach((l) => {
      const cur = profMap.get(l.profissionalNome) || { nome: l.profissionalNome, count: 0, totalMin: 0 };
      cur.count += 1;
      cur.totalMin += l.duracaoMinutos || 0;
      profMap.set(l.profissionalNome, cur);
    });
    const porProfissional = Array.from(profMap.values())
      .map((p) => ({ ...p, media: p.count > 0 ? Math.round((p.totalMin / p.count) * 10) / 10 : 0 }))
      .sort((a, b) => b.count - a.count);

    return { curr, prev, serieDiaria, porAmbiente, porProfissional };
  }, [filtrados, anteriores]);

  const semAlerta = semaforo.filter((s) => s.level === 'vermelho');

  const exportCsv = () => {
    const header = ['Ambiente', 'Bloco', 'Profissional', 'NIF', 'Status', 'Inicio', 'Fim', 'DuracaoMin', 'Observacao'];
    const rows = sortedFiltrados.map((l) => [
      `"${l.environmentCodigo} - ${l.environmentNome}"`,
      `"${l.environmentBloco}"`,
      `"${l.profissionalNome}"`,
      l.profissionalNif,
      l.status,
      new Date(l.iniciadoEm).toLocaleString('pt-BR'),
      l.finalizadoEm ? new Date(l.finalizadoEm).toLocaleString('pt-BR') : '',
      l.duracaoMinutos ? String(l.duracaoMinutos).replace('.', ',') : '',
      `"${(l.observacao || l.motivoCancelamento || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bi-limpezas-sig-manut-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeChips = [
    envFiltro !== 'TODOS' && { label: `Ambiente: ${envFiltro}`, clear: () => setEnvFiltro('TODOS') },
    profFiltro !== 'TODOS' && { label: `Profissional: ${profFiltro}`, clear: () => setProfFiltro('TODOS') },
    statusFiltro !== 'TODOS' && { label: `Status: ${statusFiltro}`, clear: () => setStatusFiltro('TODOS') },
  ].filter(Boolean) as Array<{ label: string; clear: () => void }>;

  return (
    <div className="space-y-4">
      {/* Cabeçalho exclusivo de impressão */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-cyan-700 pb-3">
        <div>
          <h1 className="text-lg font-black text-cyan-800">
            SIG-Manut — Relatório Executivo de Limpezas
          </h1>
          <p className="text-xs text-slate-600">
            Escola SENAI de Ourinhos (7.94) • Emitido em {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="text-right font-mono text-xs">
          <div>{stats.curr.concluidas} concluídas</div>
          <div className="font-bold">Média {stats.curr.tempoMedio} min</div>
        </div>
      </div>

      {/* Faixa Executiva de Cobertura */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B0F19] via-cyan-950 to-[#0e7490] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/30 border border-cyan-300/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-cyan-200" />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-200">
              Cobertura Operacional de Limpeza • Clique nos gráficos ou semáforo para filtrar
            </div>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug">
              <strong>{stats.curr.concluidas}</strong> limpeza(s) concluída(s) com média de{' '}
              <strong>{stats.curr.tempoMedio} min</strong>.
              {stats.curr.emAndamento > 0 && (
                <> • <strong className="text-cyan-200">{stats.curr.emAndamento} ativa(s) agora</strong></>
              )}
              {semAlerta.length > 0 ? (
                <>
                  {' '}• <span className="text-amber-300 font-bold inline-flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> {semAlerta.length} ambiente(s) há mais de 5 dias sem limpeza</span>
                </>
              ) : (
                <> • Todos os ambientes estão em dia!</>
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#0B0F19] text-xs font-extrabold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-2.5 print:hidden">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-extrabold text-[#4b5563] dark:text-slate-400 mr-1">
            <Filter className="w-3.5 h-3.5" /> Filtros:
          </span>
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="1">Últimas 24h</option>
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
          <select value={envFiltro} onChange={(e) => setEnvFiltro(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold max-w-[220px]">
            <option value="TODOS">Todos Ambientes</option>
            {ambientes.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={profFiltro} onChange={(e) => setProfFiltro(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="TODOS">Todas Profissionais</option>
            {profissionais.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={statusFiltro} onChange={(e) => setStatusFiltro(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold">
            <option value="TODOS">Todos Status</option>
            <option value="concluida">Concluídas</option>
            <option value="em_andamento">Em Andamento</option>
            <option value="cancelada">Canceladas</option>
          </select>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-400">Cross-filter:</span>
            {activeChips.map((c) => (
              <button type="button" key={c.label} onClick={c.clear} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 text-[11px] font-bold cursor-pointer">
                <span>{c.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
            <button type="button" onClick={() => { setEnvFiltro('TODOS'); setProfFiltro('TODOS'); setStatusFiltro('TODOS'); }} className="text-[11px] font-bold text-[#004B8D] dark:text-sky-400 hover:underline cursor-pointer">
              Limpar tudo
            </button>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Concluídas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400">{stats.curr.concluidas}</span>
            {hasPrevious && <DeltaBadge delta={calcDeltaPct(stats.curr.concluidas, stats.prev.concluidas)} />}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Em Andamento</span>
            <Sparkles className={`w-4 h-4 text-cyan-600 ${stats.curr.emAndamento > 0 ? 'animate-pulse' : ''}`} />
          </div>
          <div className="text-2xl font-black font-mono text-cyan-700 dark:text-cyan-400">{stats.curr.emAndamento}</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Tempo Médio</span>
            <Clock className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono">{stats.curr.tempoMedio} min</span>
            {hasPrevious && <DeltaBadge delta={calcDeltaPct(stats.curr.tempoMedio, stats.prev.tempoMedio)} invert />}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex justify-between text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Cancelamentos</span>
            <XCircle className="w-4 h-4 text-[#b01020] dark:text-red-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-[#b01020] dark:text-red-400">{stats.curr.canceladas}</span>
            <span className="text-[11px] text-[#4b5563] dark:text-slate-400 font-semibold">({stats.curr.taxaCanc}%)</span>
          </div>
        </div>
      </div>

      {/* Semáforo de Ambientes sem Limpeza */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-sm">Semáforo de Ambientes (dias desde a última limpeza)</h3>
          <div className="flex items-center gap-3 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Em dia (&lt;2d)</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Atenção (2–5d)</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#b01020]" /> Prioritário (&gt;5d)</span>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {semaforo.map((s) => {
            const active = envFiltro === s.label;
            const ring =
              s.level === 'verde'
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20'
                : s.level === 'amarelo'
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20'
                : 'border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-950/25';
            const dot =
              s.level === 'verde' ? 'bg-emerald-500' : s.level === 'amarelo' ? 'bg-amber-500' : 'bg-[#b01020] animate-pulse';
            return (
              <button
                type="button"
                key={s.codigo}
                onClick={() => setEnvFiltro((prev) => (prev === s.label ? 'TODOS' : s.label))}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${ring} ${
                  active ? 'ring-2 ring-cyan-600' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-black">{s.codigo}</span>
                  <span className={`w-2.5 h-2.5 rounded-full ${dot}`} />
                </div>
                <div className="text-[11px] font-semibold truncate mt-0.5">{s.nome}</div>
                <div className="text-[10px] text-[#4b5563] dark:text-slate-400 font-mono mt-1">
                  {s.lastAt ? (s.days === 0 ? 'Hoje' : `Há ${s.days} dia(s)`) : 'Nunca limpo'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Gráficos Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3">Evolução Diária</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.serieDiaria}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="concluidas" name="Concluídas" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} />
                <Bar dataKey="canceladas" name="Canceladas" stackId="a" fill="#b01020" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3">Por Profissional (clique p/ filtrar)</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={stats.porProfissional}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="nome" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis yAxisId="left" allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="left"
                  dataKey="count"
                  name="Limpezas"
                  fill="#0891b2"
                  radius={[8, 8, 0, 0]}
                  style={{ cursor: 'pointer' }}
                  onClick={(d: any) => {
                    if (d?.nome) setProfFiltro((prev) => (prev === d.nome ? 'TODOS' : d.nome));
                  }}
                />
                <Line yAxisId="right" type="monotone" dataKey="media" name="Média (min)" stroke="#004B8D" strokeWidth={2.5} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <h3 className="font-extrabold text-sm mb-3">Por Ambiente (clique p/ filtrar)</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.porAmbiente} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis type="category" dataKey="codigo" width={72} tick={{ fill: tickColor, fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  name="Concluídas"
                  radius={[0, 8, 8, 0]}
                  style={{ cursor: 'pointer' }}
                  onClick={(d: any) => {
                    if (d?.label) setEnvFiltro((prev) => (prev === d.label ? 'TODOS' : d.label));
                  }}
                >
                  {stats.porAmbiente.map((e) => (
                    <Cell
                      key={e.codigo}
                      fill="#0e7490"
                      opacity={envFiltro === 'TODOS' || envFiltro === e.label ? 1 : 0.35}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Histórico Detalhado Ordenável */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#d8d9e0] dark:border-slate-800 font-bold text-sm">
          Histórico Detalhado ({sortedFiltrados.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[11px] text-[#4b5563] dark:text-slate-400">
              <tr>
                <SortableHeader label="Início" sortKey="iniciadoEm" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Ambiente" sortKey="ambiente" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Profissional" sortKey="profissionalNome" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Duração" sortKey="duracaoMinutos" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <SortableHeader label="Status" sortKey="status" sortState={sortState} onToggle={toggleSort} className="py-2.5 px-4" />
                <th className="py-2.5 px-4">Observação / Motivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#4b5563] dark:text-slate-400">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              ) : (
                sortedFiltrados.slice(0, 50).map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                      {new Date(l.iniciadoEm).toLocaleString('pt-BR')}
                    </td>
                    <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                      {l.environmentCodigo} — {l.environmentNome}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">{l.profissionalNome}</td>
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                      {l.duracaoMinutos ? `${l.duracaoMinutos.toFixed(1)} min` : '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          l.status === 'concluida'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : l.status === 'em_andamento'
                            ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
                            : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                        }`}
                      >
                        {l.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-[#4b5563] dark:text-slate-400">
                      {l.observacao || l.motivoCancelamento || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
