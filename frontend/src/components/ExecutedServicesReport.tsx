import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  Printer,
  Search,
  MapPin,
  Clock,
  CheckCircle2,
  UserCheck,
  Package,
  Camera,
  X,
  ExternalLink,
  AlertTriangle,
  Wrench,
  Building2,
  Truck,
  Recycle,
} from 'lucide-react';
import { Ticket, OsCategory } from '../types';
import { MaintenanceService } from '../services/maintenanceService';

interface ExecutedServicesReportProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  novo: { label: 'Novo', cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300' },
  planejado: { label: 'Planejado', cls: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-300' },
  em_execucao: { label: 'Em Execução', cls: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-300' },
  aguardando_material: { label: 'Aguard. Material', cls: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-300' },
  aguardando_aprovacao: { label: 'Aguard. Conferência', cls: 'bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-300' },
  finalizado: { label: 'Aprovado / Finalizado', cls: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300' },
  reprovado: { label: 'Devolvido / Pendência', cls: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-300' },
};

export const ExecutedServicesReport: React.FC<ExecutedServicesReportProps> = ({
  tickets,
  onSelectTicket,
}) => {
  const [search, setSearch] = useState('');
  const [statusFiltro, setStatusFiltro] = useState<'conferiveis' | 'aguardando_aprovacao' | 'finalizado' | 'todas'>(
    'conferiveis'
  );
  const [categoriaFiltro, setCategoriaFiltro] = useState<'TODAS' | OsCategory>('TODAS');
  const [periodo, setPeriodo] = useState<'7' | '30' | '90' | 'todos'>('todos');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const q = search.toLowerCase();
    const limite = periodo === 'todos' ? null : Date.now() - Number(periodo) * 86400000;

    return tickets.filter((t) => {
      const okStatus =
        statusFiltro === 'todas'
          ? true
          : statusFiltro === 'conferiveis'
          ? t.status === 'aguardando_aprovacao' || t.status === 'finalizado'
          : t.status === statusFiltro;

      const okCat = categoriaFiltro === 'TODAS' || t.categoria === categoriaFiltro;
      const okData = !limite || new Date(t.criadoEm).getTime() >= limite;
      const okQ =
        !q ||
        t.numeroOS.toLowerCase().includes(q) ||
        (t.descricao || '').toLowerCase().includes(q) ||
        (t.residuosTipos || []).join(' ').toLowerCase().includes(q) ||
        t.ambiente.localNome.toLowerCase().includes(q) ||
        t.ambiente.codigo?.toLowerCase().includes(q) ||
        t.solicitante.nome.toLowerCase().includes(q) ||
        (t.execucao?.relatoTecnico || '').toLowerCase().includes(q);

      return okStatus && okCat && okData && okQ;
    });
  }, [tickets, search, statusFiltro, categoriaFiltro, periodo]);

  const totalHHTFiltrado = filtrados.reduce((acc, t) => acc + (t.totalHHT || 0), 0);

  const handlePrintReport = () => {
    void MaintenanceService.logOperationalEvent({
      acao: 'IMPRESSAO_RELATORIO_CONFERENCIA',
      modulo: 'DOCUMENTOS',
      entidade: 'service_orders',
      severidade: 'INFO',
      detalhes: { total_listado: filtrados.length },
    });
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Barra de Filtros e Impressão */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#b01020]/10 dark:bg-red-500/15 text-[#b01020] dark:text-red-400 flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">
                Relatório de Conferência dos Serviços Executados
              </h2>
              <p className="text-xs text-[#4b5563] dark:text-slate-400">
                {filtrados.length} O.S. listada(s) • Total HHT: <strong>{totalHHTFiltrado.toFixed(2)}h</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrintReport}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / Salvar PDF</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar O.S., sala, relato..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#b01020]"
            />
          </div>

          <select
            value={statusFiltro}
            onChange={(e) => setStatusFiltro(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="conferiveis">Aguard. Conferência + Finalizadas</option>
            <option value="aguardando_aprovacao">Somente Aguardando Conferência</option>
            <option value="finalizado">Somente Aprovadas / Finalizadas</option>
            <option value="todas">Todas as O.S.</option>
          </select>

          <select
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODAS">Todas Categorias</option>
            <option value="PREDIAL">Predial</option>
            <option value="EQUIPAMENTO">Equipamento</option>
            <option value="UNIDADE_MOVEL">Unidade Móvel</option>
            <option value="COLETA_RESIDUOS">Coleta de Resíduos</option>
          </select>

          <select
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
          </select>
        </div>
      </div>

      {/* Área de Relatório (Pronta para Impressão / PDF) */}
      <div id="print-area" className="space-y-5">
        {/* Cabeçalho exclusivo de impressão */}
        <div className="hidden print:flex items-center justify-between border-b-2 border-[#b01020] pb-3 mb-4">
          <div>
            <h1 className="text-lg font-black text-[#b01020]">
              ESCOLA SENAI DE OURINHOS (7.94) — RELATÓRIO DE CONFERÊNCIA
            </h1>
            <p className="text-xs text-slate-600">
              Serviços de Manutenção Executados (Norma Operacional FR.7.94-36) • Emitido em{' '}
              {new Date().toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="text-right text-xs font-mono">
            <div>{filtrados.length} O.S.</div>
            <div className="font-bold">{totalHHTFiltrado.toFixed(2)}h HHT</div>
          </div>
        </div>

        {filtrados.length === 0 ? (
          <div className="bg-white dark:bg-[#111827] border border-dashed border-[#d8d9e0] dark:border-slate-700 rounded-2xl p-10 text-center text-sm text-[#4b5563] dark:text-slate-400">
            Nenhum serviço encontrado com os filtros atuais. Altere o filtro de status para{' '}
            <strong>"Todas as O.S."</strong> se desejar visualizar chamados ainda em aberto.
          </div>
        ) : (
          filtrados.map((ticket) => {
            const st = STATUS_BADGE[ticket.status] || { label: ticket.status, cls: 'bg-slate-200 text-slate-800' };
            const CatIcon =
              ticket.categoria === 'EQUIPAMENTO'
                ? Wrench
                : ticket.categoria === 'UNIDADE_MOVEL'
                ? Truck
                : ticket.categoria === 'COLETA_RESIDUOS'
                ? Recycle
                : Building2;

            return (
              <article
                key={ticket.id}
                className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs print:border-2 print:border-slate-400 print:rounded-lg print:shadow-none print:break-inside-avoid"
              >
                {/* Cabeçalho do Card/Relatório */}
                <div className="bg-slate-50 dark:bg-slate-800/70 px-5 py-3.5 border-b border-[#d8d9e0] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-sm font-black text-[#b01020] dark:text-red-400">
                      {ticket.numeroOS}
                    </span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${st.cls}`}>
                      {st.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#004B8D] dark:text-sky-400">
                      <CatIcon className="w-3.5 h-3.5" />
                      {ticket.categoria.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] font-semibold text-[#4b5563] dark:text-slate-400">
                      • {ticket.finalidade} • {ticket.prioridade}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-[#004B8D] dark:text-sky-400">
                      <Clock className="w-3.5 h-3.5" />
                      {(ticket.totalHHT || 0).toFixed(2)}h HHT
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectTicket(ticket)}
                      className="print:hidden inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[#d8d9e0] dark:border-slate-600 text-xs font-bold hover:bg-[#b01020] hover:text-white hover:border-[#b01020] transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{ticket.status === 'aguardando_aprovacao' ? 'Conferir / Aprovar' : 'Abrir O.S.'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-5 text-xs sm:text-sm">
                  {/* 1. Descrição da Solicitação */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#b01020] dark:text-red-400">
                      1. Descrição da Solicitação
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
                        <div className="flex items-center gap-1 font-bold">
                          <MapPin className="w-3.5 h-3.5 text-[#b01020] shrink-0" />
                          <span className="truncate">{ticket.ambiente.localNome}</span>
                        </div>
                        <div className="text-[#4b5563] dark:text-slate-400 mt-0.5">
                          {ticket.ambiente.codigo} • {ticket.ambiente.bloco} • {ticket.ambiente.setor}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
                        <div className="font-bold">Solicitante: {ticket.solicitante.nome}</div>
                        <div className="text-[#4b5563] dark:text-slate-400 mt-0.5">
                          NIF: {ticket.solicitante.nif} • {ticket.solicitante.email}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
                        <div className="font-bold">Aberta em:</div>
                        <div className="font-mono text-[#4b5563] dark:text-slate-400 mt-0.5">
                          {new Date(ticket.criadoEm).toLocaleString('pt-BR')}
                        </div>
                      </div>
                    </div>

                    {ticket.equipamento?.nome && (
                      <div className="text-xs px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900">
                        <strong>Equipamento:</strong> {ticket.equipamento.nome}
                        {ticket.equipamento.patrimonio && ` • Patrimônio: ${ticket.equipamento.patrimonio}`}
                      </div>
                    )}

                    {ticket.residuosTipos && ticket.residuosTipos.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold text-teal-800 dark:text-teal-300">Tipos de resíduo:</span>
                        {ticket.residuosTipos.map((tipo) => (
                          <span
                            key={tipo}
                            className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-900 text-teal-800 dark:text-teal-300 font-semibold text-[11px]"
                          >
                            {tipo}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="p-3.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900/50 leading-relaxed whitespace-pre-wrap">
                      {ticket.descricao || (
                        <span className="italic text-[#4b5563] dark:text-slate-400">
                          {ticket.categoria === 'COLETA_RESIDUOS'
                            ? 'Coleta de resíduos sem observação adicional.'
                            : 'Sem descrição informada.'}
                        </span>
                      )}
                    </div>
                  </section>

                  {/* 2. Histórico do que foi Realizado */}
                  <section className="space-y-2.5">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#004B8D] dark:text-sky-400">
                      2. Histórico do que foi Realizado
                    </h3>

                    <div className="space-y-2 border-l-2 border-[#004B8D]/40 dark:border-sky-500/40 pl-4 text-xs">
                      {/* Triagem e Designação */}
                      <div>
                        <div className="font-bold">Triagem & Equipe Designada</div>
                        <div className="text-[#4b5563] dark:text-slate-400">
                          {ticket.necessidadeAvaliada
                            ? `Necessidade: ${ticket.necessidadeAvaliada}`
                            : 'Sem parecer de triagem detalhado.'}
                          {ticket.etiquetas.length > 0 && ` • Etiquetas: ${ticket.etiquetas.join(', ')}`}
                        </div>
                        <div className="text-[#374151] dark:text-slate-300 mt-0.5">
                          <strong>Oficiais designados:</strong>{' '}
                          {ticket.tecnicosDesignados.length > 0
                            ? ticket.tecnicosDesignados.map((d) => d.nome).join(', ')
                            : 'Não designado'}
                        </div>
                      </div>

                      {/* Apontamentos de HHT */}
                      {ticket.workLogs.length > 0 && (
                        <div>
                          <div className="font-bold">Apontamentos de Horas (HHT)</div>
                          <ul className="mt-1 space-y-1">
                            {ticket.workLogs.map((wl) => (
                              <li key={wl.id} className="text-[#374151] dark:text-slate-300">
                                <span className="font-semibold">{wl.auxiliarNome}</span>{' '}
                                <span className="font-mono text-[#4b5563] dark:text-slate-400">
                                  ({wl.dataExecucao} • {wl.horaInicio}–{wl.horaTermino} ={' '}
                                  <strong>{Number(wl.horasTrabalhadas).toFixed(2)}h</strong>)
                                </span>
                                {wl.observacao && ` — ${wl.observacao}`}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Relato Técnico */}
                      <div>
                        <div className="font-bold">Relato Técnico da Execução</div>
                        <div className="p-2.5 mt-1 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 whitespace-pre-wrap">
                          {ticket.execucao?.relatoTecnico || (
                            <span className="italic text-[#4b5563] dark:text-slate-400">
                              Nenhum relato técnico registrado até o momento.
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Materiais */}
                      {ticket.materiais.length > 0 && (
                        <div>
                          <div className="font-bold flex items-center gap-1">
                            <Package className="w-3.5 h-3.5" />
                            <span>Materiais / Peças</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {ticket.materiais.map((m) => (
                              <span
                                key={m.id}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                              >
                                {m.quantidade}x {m.descricao} ({m.statusCompra.replace('_', ' ')})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Validação Final */}
                      <div>
                        <div className="font-bold flex items-center gap-1">
                          {ticket.avaliacao ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Avaliação da Supervisão ({ticket.avaliacao.status})</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                              <span>Aguardando conferência/aprovação final</span>
                            </>
                          )}
                        </div>
                        {ticket.avaliacao && (
                          <div className="text-[#374151] dark:text-slate-300 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span>
                              {ticket.avaliacao.validadoPor.nome} (NIF {ticket.avaliacao.validadoPor.nif}) em{' '}
                              {new Date(ticket.avaliacao.validadoPor.validadoEm).toLocaleString('pt-BR')}
                            </span>
                            {ticket.avaliacao.observacoes && (
                              <span className="w-full italic text-[#4b5563] dark:text-slate-400">
                                "{ticket.avaliacao.observacoes}"
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 3. Comparativo Fotográfico Antes × Depois */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" />
                      <span>3. Registro Fotográfico — Antes × Depois</span>
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* ANTES */}
                      <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 p-3 bg-slate-50/60 dark:bg-slate-800/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                            Antes (Abertura)
                          </span>
                          <span className="text-[11px] font-mono text-[#4b5563] dark:text-slate-400">
                            {ticket.fotosAvaria.length} foto(s)
                          </span>
                        </div>
                        {ticket.fotosAvaria.length === 0 ? (
                          <p className="text-xs italic text-[#4b5563] dark:text-slate-400 py-4 text-center">
                            Sem foto de abertura registrada.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {ticket.fotosAvaria.map((url, idx) => (
                              <button
                                type="button"
                                key={idx}
                                onClick={() => setLightboxUrl(url)}
                                className="aspect-square rounded-lg overflow-hidden border border-[#d8d9e0] dark:border-slate-700 cursor-pointer hover:opacity-90 transition-opacity"
                              >
                                <img src={url} alt={`Antes ${idx + 1}`} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* DEPOIS */}
                      <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 p-3 bg-slate-50/60 dark:bg-slate-800/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                            Depois (Conclusão)
                          </span>
                          <span className="text-[11px] font-mono text-[#4b5563] dark:text-slate-400">
                            {(ticket.execucao?.fotosConclusao || []).length} foto(s)
                          </span>
                        </div>
                        {(ticket.execucao?.fotosConclusao || []).length === 0 ? (
                          <p className="text-xs italic text-[#4b5563] dark:text-slate-400 py-4 text-center">
                            Sem foto de conclusão registrada.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {(ticket.execucao?.fotosConclusao || []).map((url, idx) => (
                              <button
                                type="button"
                                key={idx}
                                onClick={() => setLightboxUrl(url)}
                                className="aspect-square rounded-lg overflow-hidden border border-[#d8d9e0] dark:border-slate-700 cursor-pointer hover:opacity-90 transition-opacity"
                              >
                                <img src={url} alt={`Depois ${idx + 1}`} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Lightbox para ampliar foto */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 print:hidden cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Fechar foto ampliada"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Evidência ampliada"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl object-contain cursor-default"
          />
        </div>
      )}
    </div>
  );
};
