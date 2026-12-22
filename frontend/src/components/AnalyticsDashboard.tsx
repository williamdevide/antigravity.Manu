import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Download,
  Users,
  MapPin,
  Layers,
} from 'lucide-react';
import { Ticket, OsCategory } from '../types';

interface AnalyticsDashboardProps {
  tickets: Ticket[];
}

const STATUS_LABELS: Record<string, { label: string; bar: string }> = {
  novo: { label: 'Novo (Triagem)', bar: 'bg-amber-500' },
  planejado: { label: 'Planejado', bar: 'bg-[#004B8D]' },
  em_execucao: { label: 'Em Execução', bar: 'bg-indigo-600' },
  aguardando_material: { label: 'Aguardando Material', bar: 'bg-orange-500' },
  aguardando_aprovacao: { label: 'Aguardando Aprovação', bar: 'bg-purple-600' },
  finalizado: { label: 'Finalizado / Aprovado', bar: 'bg-emerald-600' },
  reprovado: { label: 'Devolvido / Pendência', bar: 'bg-[#b01020]' },
};

const CATEGORIA_LABELS: Record<OsCategory, { label: string; bar: string }> = {
  PREDIAL: { label: 'Predial', bar: 'bg-[#004B8D]' },
  EQUIPAMENTO: { label: 'Equipamento', bar: 'bg-[#b01020]' },
  UNIDADE_MOVEL: { label: 'Unidade Móvel', bar: 'bg-emerald-600' },
};

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ tickets }) => {
  const [periodoDias, setPeriodoDias] = useState<'7' | '30' | '90' | 'todos'>('todos');
  const [categoriaFiltro, setCategoriaFiltro] = useState<'TODAS' | OsCategory>('TODAS');
  const [blocoFiltro, setBlocoFiltro] = useState<string>('TODOS');

  const blocos = useMemo(() => {
    return Array.from(new Set(tickets.map((t) => t.ambiente.bloco))).sort();
  }, [tickets]);

  const filtrados = useMemo(() => {
    const limite =
      periodoDias === 'todos' ? null : Date.now() - Number(periodoDias) * 86400000;
    return tickets.filter((t) => {
      const okData = !limite || new Date(t.criadoEm).getTime() >= limite;
      const okCat = categoriaFiltro === 'TODAS' || t.categoria === categoriaFiltro;
      const okBloco = blocoFiltro === 'TODOS' || t.ambiente.bloco === blocoFiltro;
      return okData && okCat && okBloco;
    });
  }, [tickets, periodoDias, categoriaFiltro, blocoFiltro]);

  const metrics = useMemo(() => {
    const total = filtrados.length;
    const finalizadas = filtrados.filter((t) => t.status === 'finalizado');
    const urgentes = filtrados.filter(
      (t) => t.prioridade === 'URGENTE' || t.prioridade === 'EMERGENCIA'
    ).length;

    const totalHHT = filtrados.reduce((acc, t) => acc + (t.totalHHT || 0), 0);

    const temposResolucao = finalizadas
      .map((t) => {
        const fim = t.avaliacao?.validadoPor.validadoEm || t.execucao?.dataConclusao;
        if (!fim) return null;
        return (new Date(fim).getTime() - new Date(t.criadoEm).getTime()) / 3600000;
      })
      .filter((v): v is number => v !== null && v > 0);

    const mttrHoras =
      temposResolucao.length > 0
        ? temposResolucao.reduce((a, b) => a + b, 0) / temposResolucao.length
        : 0;

    // Ranking de HHT por Auxiliar
    const auxMap = new Map<
      string,
      { nome: string; osIds: Set<string>; hht: number; apontamentos: number }
    >();
    filtrados.forEach((t) => {
      (t.workLogs || []).forEach((wl) => {
        const key = wl.auxiliarUid || wl.auxiliarNome;
        const curr = auxMap.get(key) || {
          nome: wl.auxiliarNome,
          osIds: new Set<string>(),
          hht: 0,
          apontamentos: 0,
        };
        curr.osIds.add(t.id);
        curr.hht += Number(wl.horasTrabalhadas) || 0;
        curr.apontamentos += 1;
        auxMap.set(key, curr);
      });
    });

    const hhtPorAuxiliar = Array.from(auxMap.values())
      .map((a) => ({
        nome: a.nome,
        osAtendidas: a.osIds.size,
        apontamentos: a.apontamentos,
        hht: Math.round(a.hht * 100) / 100,
        mediaPorOs: a.osIds.size > 0 ? Math.round((a.hht / a.osIds.size) * 100) / 100 : 0,
      }))
      .sort((a, b) => b.hht - a.hht);

    // Ranking por Ambiente / Unidade Móvel
    const envMap = new Map<string, { nome: string; bloco: string; total: number; hht: number }>();
    filtrados.forEach((t) => {
      const key = t.ambiente.codigo || t.ambiente.localNome;
      const curr = envMap.get(key) || {
        nome: t.ambiente.localNome,
        bloco: t.ambiente.bloco,
        total: 0,
        hht: 0,
      };
      curr.total += 1;
      curr.hht += t.totalHHT || 0;
      envMap.set(key, curr);
    });
    const porAmbiente = Array.from(envMap.values()).sort((a, b) => b.total - a.total);

    return {
      total,
      finalizadas: finalizadas.length,
      taxaAprovacao: total > 0 ? Math.round((finalizadas.length / total) * 100) : 0,
      urgentes,
      totalHHT: Math.round(totalHHT * 100) / 100,
      mttrHoras: Math.round(mttrHoras * 10) / 10,
      hhtPorAuxiliar,
      porAmbiente,
    };
  }, [filtrados]);

  const exportCsv = () => {
    const header = [
      'NumeroOS',
      'Categoria',
      'Finalidade',
      'Prioridade',
      'Status',
      'Ambiente',
      'Bloco',
      'Equipamento',
      'Patrimonio',
      'TotalHHT',
      'CriadoEm',
    ];
    const rows = filtrados.map((t) => [
      t.numeroOS,
      t.categoria,
      t.finalidade,
      t.prioridade,
      t.status,
      `"${t.ambiente.localNome.replace(/"/g, '""')}"`,
      `"${t.ambiente.bloco.replace(/"/g, '""')}"`,
      `"${(t.equipamento?.nome || '').replace(/"/g, '""')}"`,
      t.equipamento?.patrimonio || '',
      String(t.totalHHT || 0).replace('.', ','),
      new Date(t.criadoEm).toLocaleDateString('pt-BR'),
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `indicadores-sig-manut-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho e Filtros */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#004B8D]/10 dark:bg-sky-500/15 text-[#004B8D] dark:text-sky-400 flex items-center justify-center">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-[#0f172a] dark:text-white">
              Painel de Análise & Indicadores (HHT)
            </h2>
            <p className="text-xs text-[#4b5563] dark:text-slate-400">
              Acompanhamento de atendimentos, Hora-Homem Trabalhada e desempenho por ambiente
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={periodoDias}
            onChange={(e) => setPeriodoDias(e.target.value as any)}
            aria-label="Filtrar por período"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold outline-none"
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
          </select>

          <select
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value as any)}
            aria-label="Filtrar por categoria"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold outline-none"
          >
            <option value="TODAS">Todas Categorias</option>
            <option value="PREDIAL">Predial</option>
            <option value="EQUIPAMENTO">Equipamento</option>
            <option value="UNIDADE_MOVEL">Unidade Móvel</option>
          </select>

          <select
            value={blocoFiltro}
            onChange={(e) => setBlocoFiltro(e.target.value)}
            aria-label="Filtrar por bloco"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold outline-none"
          >
            <option value="TODOS">Todos os Blocos</option>
            {blocos.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#004B8D] hover:bg-[#003a6e] text-white font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* KPIs Principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#4b5563] dark:text-slate-400 uppercase">
            <span>Atendimentos</span>
            <Layers className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black mt-2 font-mono">{metrics.total}</div>
          <div className="text-xs text-[#4b5563] dark:text-slate-400 mt-1">
            {metrics.finalizadas} finalizado(s) ({metrics.taxaAprovacao}%)
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#4b5563] dark:text-slate-400 uppercase">
            <span>HHT Total</span>
            <Clock className="w-4 h-4 text-[#b01020] dark:text-red-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black mt-2 font-mono text-[#b01020] dark:text-red-400">
            {metrics.totalHHT.toFixed(2)}h
          </div>
          <div className="text-xs text-[#4b5563] dark:text-slate-400 mt-1">
            Hora-Homem Trabalhada
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#4b5563] dark:text-slate-400 uppercase">
            <span>Tempo Médio (MTTR)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black mt-2 font-mono">
            {metrics.mttrHoras}h
          </div>
          <div className="text-xs text-[#4b5563] dark:text-slate-400 mt-1">
            Abertura até aprovação
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#4b5563] dark:text-slate-400 uppercase">
            <span>Urgentes / Emerg.</span>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black mt-2 font-mono text-amber-600 dark:text-amber-400">
            {metrics.urgentes}
          </div>
          <div className="text-xs text-[#4b5563] dark:text-slate-400 mt-1">
            Prioridade crítica no período
          </div>
        </div>
      </div>

      {/* Distribuições: Status e Categoria */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-bold text-sm text-[#0f172a] dark:text-white">
            Estado das Ordens de Serviço
          </h3>
          <div className="space-y-2.5">
            {Object.entries(STATUS_LABELS).map(([key, cfg]) => {
              const count = filtrados.filter((t) => t.status === key).length;
              const pct = metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-[#374151] dark:text-slate-300">{cfg.label}</span>
                    <span className="font-mono">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${cfg.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-sm text-[#0f172a] dark:text-white">
            Distribuição por Categoria e Finalidade
          </h3>
          <div className="space-y-2.5">
            {(['PREDIAL', 'EQUIPAMENTO', 'UNIDADE_MOVEL'] as OsCategory[]).map((cat) => {
              const count = filtrados.filter((t) => t.categoria === cat).length;
              const pct = metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;
              const cfg = CATEGORIA_LABELS[cat];
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-[#374151] dark:text-slate-300">{cfg.label}</span>
                    <span className="font-mono">
                      {count} O.S. ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${cfg.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#d8d9e0] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {(['CORRETIVA', 'PREVENTIVA', 'PREDITIVA', 'MELHORIA'] as const).map((fin) => {
              const count = filtrados.filter((t) => t.finalidade === fin).length;
              return (
                <div
                  key={fin}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                >
                  <div className="text-lg font-black font-mono">{count}</div>
                  <div className="text-[10px] font-bold text-[#4b5563] dark:text-slate-400">
                    {fin}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tabelas: HHT por Auxiliar & Ranking de Ambientes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-[#b01020] dark:text-red-400" />
            <h3 className="font-bold text-sm text-[#0f172a] dark:text-white">
              HHT por Auxiliar de Manutenção
            </h3>
          </div>
          {metrics.hhtPorAuxiliar.length === 0 ? (
            <p className="text-xs text-[#4b5563] dark:text-slate-400 py-6 text-center">
              Nenhum apontamento de hora registrado no período selecionado.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase text-[#4b5563] dark:text-slate-400 border-b border-[#d8d9e0] dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Auxiliar</th>
                    <th className="py-2 px-2 text-right">O.S.</th>
                    <th className="py-2 px-2 text-right">HHT</th>
                    <th className="py-2 pl-2 text-right">Média/OS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {metrics.hhtPorAuxiliar.map((row) => (
                    <tr key={row.nome}>
                      <td className="py-2.5 pr-3 font-semibold">{row.nome}</td>
                      <td className="py-2.5 px-2 text-right font-mono">{row.osAtendidas}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-[#b01020] dark:text-red-400">
                        {row.hht.toFixed(2)}h
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono">
                        {row.mediaPorOs.toFixed(2)}h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <MapPin className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
            <h3 className="font-bold text-sm text-[#0f172a] dark:text-white">
              Ambientes e Unidades Móveis mais Demandados
            </h3>
          </div>
          {metrics.porAmbiente.length === 0 ? (
            <p className="text-xs text-[#4b5563] dark:text-slate-400 py-6 text-center">
              Nenhuma O.S. registrada no período selecionado.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase text-[#4b5563] dark:text-slate-400 border-b border-[#d8d9e0] dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Ambiente</th>
                    <th className="py-2 px-2 text-right">O.S.</th>
                    <th className="py-2 pl-2 text-right">HHT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {metrics.porAmbiente.slice(0, 8).map((row) => (
                    <tr key={row.nome}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">{row.nome}</div>
                        <div className="text-[10px] text-[#4b5563] dark:text-slate-400">
                          {row.bloco}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold">{row.total}</td>
                      <td className="py-2.5 pl-2 text-right font-mono">{row.hht.toFixed(2)}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
