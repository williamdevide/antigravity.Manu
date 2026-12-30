import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Clock,
  Play,
  CheckCircle2,
  Camera,
  Wrench,
  Building2,
  Truck,
  Recycle,
  AlertTriangle,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { Certification, Ticket, UrgencyTag, WasteCollectionSettings } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { OfficialExecutionView } from './OfficialExecutionView';

interface AuxiliarMobileViewProps {
  tickets: Ticket[];
  onSelectTicket?: (ticket: Ticket) => void;
  wasteCollectionSettings?: WasteCollectionSettings;
  urgencyTags?: UrgencyTag[];
  certifications?: Certification[];
}

function formatTimer(startIso: string, tick: number): string {
  const sec = Math.max(0, Math.floor((tick - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AuxiliarMobileView: React.FC<AuxiliarMobileViewProps> = ({
  tickets,
  wasteCollectionSettings,
  urgencyTags,
  certifications,
}) => {
  const { currentUser, isAdmin, isSupervisor } = useAuth();
  const [filtro, setFiltro] = useState<'pendentes' | 'em_execucao' | 'material' | 'concluidas'>(
    'pendentes',
  );
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [tick, setTick] = useState(Date.now());

  // Atualiza cronômetros visíveis na lista
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!feedbackMsg) return;
    const t = window.setTimeout(() => setFeedbackMsg(null), 5000);
    return () => window.clearTimeout(t);
  }, [feedbackMsg]);

  // Oficial vê suas O.S. designadas (Admin/Supervisor veem todas)
  const baseTickets = useMemo(() => {
    if (isAdmin || isSupervisor) return tickets;
    return tickets.filter((t) =>
      (t.tecnicosDesignados || []).some((d) => d.uid === currentUser?.uid),
    );
  }, [tickets, currentUser?.uid, isAdmin, isSupervisor]);

  // Se uma O.S. está aberta na visão direta do Oficial, renderiza OfficialExecutionView
  const activeTicket = activeTicketId
    ? tickets.find((t) => t.id === activeTicketId) || null
    : null;

  if (activeTicket) {
    return (
      <OfficialExecutionView
        ticket={activeTicket}
        wasteCollectionSettings={wasteCollectionSettings}
        urgencyTags={urgencyTags}
        certifications={certifications}
        onBack={(msg) => {
          setActiveTicketId(null);
          if (msg) setFeedbackMsg(msg);
        }}
      />
    );
  }

  const filtrados = baseTickets.filter((t) => {
    switch (filtro) {
      case 'pendentes':
        return t.status === 'novo' || t.status === 'planejado';
      case 'em_execucao':
        return t.status === 'em_execucao';
      case 'material':
        return t.status === 'aguardando_material';
      case 'concluidas':
        return (
          t.status === 'aguardando_aprovacao' ||
          t.status === 'finalizado' ||
          t.status === 'reprovado'
        );
    }
  });

  const counts = {
    pendentes: baseTickets.filter((t) => t.status === 'novo' || t.status === 'planejado').length,
    em_execucao: baseTickets.filter((t) => t.status === 'em_execucao').length,
    material: baseTickets.filter((t) => t.status === 'aguardando_material').length,
    concluidas: baseTickets.filter(
      (t) =>
        t.status === 'aguardando_aprovacao' ||
        t.status === 'finalizado' ||
        t.status === 'reprovado',
    ).length,
  };

  return (
    <div className="space-y-4">
      {/* Feedback positivo ao retornar da finalização (Regra Pico-Fim) */}
      {feedbackMsg && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Abas touch-friendly */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { id: 'pendentes', label: 'A Iniciar', count: counts.pendentes, color: 'text-[#004B8D] dark:text-sky-400' },
            { id: 'em_execucao', label: 'Executando', count: counts.em_execucao, color: 'text-indigo-700 dark:text-indigo-400', pulse: counts.em_execucao > 0 },
            { id: 'material', label: 'Aguard. Peça', count: counts.material, color: 'text-orange-700 dark:text-orange-400' },
            { id: 'concluidas', label: 'Concluídas', count: counts.concluidas, color: 'text-emerald-700 dark:text-emerald-400' },
          ] as Array<{ id: typeof filtro; label: string; count: number; color: string; pulse?: boolean }>
        ).map((tab) => {
          const active = filtro === tab.id;
          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => setFiltro(tab.id)}
              className={`relative p-3 rounded-2xl border text-left transition-all cursor-pointer min-h-[66px] ${
                active
                  ? 'bg-[#b01020] text-white border-[#b01020] shadow-sm'
                  : 'bg-white dark:bg-[#111827] border-[#d8d9e0] dark:border-slate-800 hover:border-[#b01020]/50'
              }`}
            >
              {tab.pulse && (
                <span
                  className={`absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full animate-ping ${
                    active ? 'bg-white' : 'bg-indigo-500'
                  }`}
                />
              )}
              <div className={`text-xl font-black font-mono ${active ? 'text-white' : tab.color}`}>
                {tab.count}
              </div>
              <div
                className={`text-[11px] font-bold ${
                  active ? 'text-red-100' : 'text-[#4b5563] dark:text-slate-400'
                }`}
              >
                {tab.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Lista de cards diretos (1 toque abre a tela de execução) */}
      {filtrados.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-dashed border-[#d8d9e0] dark:border-slate-700 rounded-2xl p-10 text-center text-sm text-[#4b5563] dark:text-slate-400">
          Nenhuma O.S. nesta fila. Novas demandas aparecem automaticamente em tempo real.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtrados.map((ticket) => {
            const isWaste = ticket.categoria === 'COLETA_RESIDUOS';
            const CatIcon =
              ticket.categoria === 'EQUIPAMENTO'
                ? Wrench
                : ticket.categoria === 'UNIDADE_MOVEL'
                ? Truck
                : isWaste
                ? Recycle
                : Building2;
            const categoryLabel = isWaste ? 'Coleta Resíduos' : ticket.categoria.replace('_', ' ');
            const residuos = ticket.residuosTipos || [];
            const isRunning = ticket.status === 'em_execucao';
            const activeStart = ticket.execucao?.emAndamentoDesde || ticket.execucao?.dataInicio;

            return (
              <button
                type="button"
                key={ticket.id}
                onClick={() => setActiveTicketId(ticket.id)}
                className={`w-full text-left bg-white dark:bg-[#111827] border rounded-2xl p-4 shadow-xs transition-all cursor-pointer space-y-3 hover:border-[#b01020] active:scale-[0.99] ${
                  isRunning
                    ? 'border-[#004B8D] ring-1 ring-[#004B8D]/25'
                    : 'border-[#d8d9e0] dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-[#b01020] dark:text-red-400">
                    {ticket.numeroOS}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isRunning && activeStart && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#004B8D] text-white font-mono text-[10px] font-bold">
                        <Clock className="w-3 h-3 animate-pulse" />
                        {formatTimer(activeStart, tick)}
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        ticket.prioridade === 'URGENTE' || ticket.prioridade === 'EMERGENCIA'
                          ? 'bg-[#b01020] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-[#374151] dark:text-slate-300'
                      }`}
                    >
                      {ticket.prioridade}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-sm font-extrabold">
                    <MapPin className="w-4 h-4 text-[#b01020] shrink-0" />
                    <span className="truncate">{ticket.ambiente.localNome}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#4b5563] dark:text-slate-400 mt-1">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isWaste ? 'text-teal-700 dark:text-teal-400' : ''
                      }`}
                    >
                      <CatIcon className="w-3 h-3" />
                      {categoryLabel}
                    </span>
                    <span>•</span>
                    <span className="truncate">{ticket.ambiente.bloco}</span>
                  </div>
                </div>

                {residuos.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {residuos.slice(0, 3).map((resNome) => {
                      const hazardous = /contaminad|perigos/i.test(resNome);
                      return (
                        <span
                          key={resNome}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            hazardous
                              ? 'bg-red-50 text-red-900 border-red-300 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800'
                              : 'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-800'
                          }`}
                        >
                          {hazardous && <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
                          <span className="truncate max-w-[140px]">{resNome}</span>
                        </span>
                      );
                    })}
                    {residuos.length > 3 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-[#374151] dark:text-slate-300">
                        +{residuos.length - 3}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-xs sm:text-sm text-[#374151] dark:text-slate-300 line-clamp-2">
                  {ticket.descricao?.trim() ? (
                    ticket.descricao
                  ) : (
                    <span className="italic text-[#64748b] dark:text-slate-400">
                      {isWaste
                        ? 'Coleta de resíduos solicitada (sem observações adicionais).'
                        : 'Sem descrição adicional.'}
                    </span>
                  )}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-3 font-mono text-[11px] text-[#4b5563] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5" />
                      {ticket.fotosAvaria.length}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#004B8D] dark:text-sky-400">
                      <Clock className="w-3.5 h-3.5" />
                      {(ticket.totalHHT || 0).toFixed(2)}h
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 font-extrabold ${
                      isRunning
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : ticket.status === 'aguardando_aprovacao' || ticket.status === 'reprovado'
                        ? 'text-[#004B8D] dark:text-sky-400'
                        : 'text-[#b01020] dark:text-red-400'
                    }`}
                  >
                    {isRunning ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Continuar / Finalizar</span>
                      </>
                    ) : ticket.status === 'aguardando_aprovacao' || ticket.status === 'reprovado' ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Ver / Reabrir</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Abrir e Iniciar</span>
                      </>
                    )}
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
