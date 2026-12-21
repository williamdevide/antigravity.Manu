import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  Download,
  Users,
  MapPin,
} from 'lucide-react';
import { CleaningLog } from '../types';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';

interface CleaningDashboardProps {
  logs: CleaningLog[];
}

type CleaningSortKey = 'iniciadoEm' | 'ambiente' | 'profissionalNome' | 'duracaoMinutos' | 'status';

export const CleaningDashboard: React.FC<CleaningDashboardProps> = ({ logs }) => {
  const [periodo, setPeriodo] = useState<'1' | '7' | '30' | '90' | 'todos'>('30');
  const [envFiltro, setEnvFiltro] = useState('TODOS');
  const [profFiltro, setProfFiltro] = useState('TODOS');
  const { sortState, toggleSort, sortItems } = useTableSort<CleaningSortKey>();

  const ambientes = useMemo(
    () => Array.from(new Set(logs.map((l) => `${l.environmentCodigo} — ${l.environmentNome}`))).sort(),
    [logs]
  );
  const profissionais = useMemo(
    () => Array.from(new Set(logs.map((l) => l.profissionalNome))).sort(),
    [logs]
  );

  const filtrados = useMemo(() => {
    const limite = periodo === 'todos' ? null : Date.now() - Number(periodo) * 86400000;
    return logs.filter((l) => {
      const okData = !limite || new Date(l.iniciadoEm).getTime() >= limite;
      const envLabel = `${l.environmentCodigo} — ${l.environmentNome}`;
      const okEnv = envFiltro === 'TODOS' || envLabel === envFiltro;
      const okProf = profFiltro === 'TODOS' || l.profissionalNome === profFiltro;
      return okData && okEnv && okProf;
    });
  }, [logs, periodo, envFiltro, profFiltro]);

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
    const concluidas = filtrados.filter((l) => l.status === 'concluida');
    const emAndamento = filtrados.filter((l) => l.status === 'em_andamento');
    const canceladas = filtrados.filter((l) => l.status === 'cancelada');
    const duracoes = concluidas
      .map((l) => l.duracaoMinutos)
      .filter((v): v is number => typeof v === 'number' && v >= 0);
    const tempoMedio =
      duracoes.length > 0
        ? Math.round((duracoes.reduce((a, b) => a + b, 0) / duracoes.length) * 10) / 10
        : 0;

    // Por ambiente
    const envMap = new Map<string, { label: string; count: number; totalMin: number; lastAt: string }>();
    concluidas.forEach((l) => {
      const key = `${l.environmentCodigo} — ${l.environmentNome}`;
      const curr = envMap.get(key) || { label: key, count: 0, totalMin: 0, lastAt: l.iniciadoEm };
      curr.count += 1;
      curr.totalMin += l.duracaoMinutos || 0;
      if (new Date(l.iniciadoEm) > new Date(curr.lastAt)) curr.lastAt = l.iniciadoEm;
      envMap.set(key, curr);
    });

    // Por profissional
    const profMap = new Map<string, { nome: string; count: number; totalMin: number }>();
    concluidas.forEach((l) => {
      const curr = profMap.get(l.profissionalNome) || {
        nome: l.profissionalNome,
        count: 0,
        totalMin: 0,
      };
      curr.count += 1;
      curr.totalMin += l.duracaoMinutos || 0;
      profMap.set(l.profissionalNome, curr);
    });

    return {
      concluidas: concluidas.length,
      emAndamento: emAndamento.length,
      canceladas: canceladas.length,
      tempoMedio,
      porAmbiente: Array.from(envMap.values()).sort((a, b) => b.count - a.count),
      porProfissional: Array.from(profMap.values()).sort((a, b) => b.count - a.count),
    };
  }, [filtrados]);

  const exportCsv = () => {
    const header = ['Ambiente', 'Bloco', 'Profissional', 'NIF', 'Status', 'Inicio', 'Fim', 'DuracaoMin', 'Observacao'];
    const rows = filtrados.map((l) => [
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
    a.download = `limpezas-senai-ourinhos-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filtros */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-cyan-600/15 text-cyan-700 dark:text-cyan-400 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base">Painel de Limpezas</h2>
            <p className="text-xs text-[#4b5563] dark:text-slate-400">
              Acompanhamento em tempo real por ambiente, profissional e data
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="1">Últimas 24h</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
          </select>
          <select
            value={envFiltro}
            onChange={(e) => setEnvFiltro(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold max-w-[200px]"
          >
            <option value="TODOS">Todos Ambientes</option>
            {ambientes.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <select
            value={profFiltro}
            onChange={(e) => setProfFiltro(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODOS">Todas Profissionais</option>
            {profissionais.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex justify-between text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Concluídas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono mt-2 text-emerald-700 dark:text-emerald-400">
            {stats.concluidas}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex justify-between text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Em Andamento</span>
            <Sparkles className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="text-2xl font-black font-mono mt-2 text-cyan-700 dark:text-cyan-400">
            {stats.emAndamento}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex justify-between text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Tempo Médio</span>
            <Clock className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
          </div>
          <div className="text-2xl font-black font-mono mt-2">{stats.tempoMedio} min</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex justify-between text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <span>Canceladas</span>
            <XCircle className="w-4 h-4 text-[#b01020] dark:text-red-400" />
          </div>
          <div className="text-2xl font-black font-mono mt-2 text-[#b01020] dark:text-red-400">
            {stats.canceladas}
          </div>
        </div>
      </div>

      {/* Por Ambiente e Por Profissional */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5">
          <h3 className="font-bold text-sm flex items-center gap-2 mb-3">
            <MapPin className="w-4 h-4 text-cyan-600" />
            <span>Limpezas por Ambiente</span>
          </h3>
          {stats.porAmbiente.length === 0 ? (
            <p className="text-xs text-center text-[#4b5563] dark:text-slate-400 py-6">
              Nenhuma limpeza concluída no período.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase text-[#4b5563] dark:text-slate-400 border-b border-[#d8d9e0] dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Ambiente</th>
                    <th className="py-2 px-2 text-right">Qtd</th>
                    <th className="py-2 px-2 text-right">Média</th>
                    <th className="py-2 pl-2 text-right">Última</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stats.porAmbiente.map((r) => (
                    <tr key={r.label}>
                      <td className="py-2.5 pr-3 font-semibold">{r.label}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold">{r.count}</td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {(r.totalMin / r.count).toFixed(1)} min
                      </td>
                      <td className="py-2.5 pl-2 text-right text-[11px]">
                        {new Date(r.lastAt).toLocaleDateString('pt-BR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5">
          <h3 className="font-bold text-sm flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
            <span>Limpezas por Profissional</span>
          </h3>
          {stats.porProfissional.length === 0 ? (
            <p className="text-xs text-center text-[#4b5563] dark:text-slate-400 py-6">
              Nenhuma limpeza concluída no período.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase text-[#4b5563] dark:text-slate-400 border-b border-[#d8d9e0] dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Profissional</th>
                    <th className="py-2 px-2 text-right">Qtd</th>
                    <th className="py-2 px-2 text-right">Média</th>
                    <th className="py-2 pl-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stats.porProfissional.map((r) => (
                    <tr key={r.nome}>
                      <td className="py-2.5 pr-3 font-semibold">{r.nome}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold">{r.count}</td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {(r.totalMin / r.count).toFixed(1)} min
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono">{r.totalMin.toFixed(1)} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Histórico Detalhado */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#d8d9e0] dark:border-slate-800 font-bold text-sm">
          Histórico Detalhado ({filtrados.length})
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
