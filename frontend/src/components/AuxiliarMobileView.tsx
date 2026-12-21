import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Clock,
  Play,
  Package,
  CheckCircle2,
  Camera,
  Wrench,
  Building2,
  Truck,
} from 'lucide-react';
import { Ticket, TicketStatus } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';

interface AuxiliarMobileViewProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

export const AuxiliarMobileView: React.FC<AuxiliarMobileViewProps> = ({
  tickets,
  onSelectTicket,
}) => {
  const { currentUser, isAdmin, isSupervisor } = useAuth();
  const [filtro, setFiltro] = useState<'pendentes' | 'em_execucao' | 'material' | 'concluidas'>(
    'pendentes'
  );

  // Auxiliar vê as O.S. atribuídas a ele; Admin/Supervisor veem todas
  const baseTickets = useMemo(() => {
    if (isAdmin || isSupervisor) return tickets;
    return tickets.filter((t) =>
      (t.tecnicosDesignados || []).some((d) => d.uid === currentUser?.uid)
    );
  }, [tickets, currentUser?.uid, isAdmin, isSupervisor]);

  const filtrados = useMemo(() => {
    switch (filtro) {
      case 'pendentes':
        return baseTickets.filter((t) => t.status === 'novo' || t.status === 'planejado');
      case 'em_execucao':
        return baseTickets.filter((t) => t.status === 'em_execucao');
      case 'material':
        return baseTickets.filter((t) => t.status === 'aguardando_material');
      case 'concluidas':
        return baseTickets.filter(
          (t) => t.status === 'aguardando_aprovacao' || t.status === 'finalizado'
        );
    }
  }, [baseTickets, filtro]);

  const counts = {
    pendentes: baseTickets.filter((t) => t.status === 'novo' || t.status === 'planejado').length,
    em_execucao: baseTickets.filter((t) => t.status === 'em_execucao').length,
    material: baseTickets.filter((t) => t.status === 'aguardando_material').length,
    concluidas: baseTickets.filter(
      (t) => t.status === 'aguardando_aprovacao' || t.status === 'finalizado'
    ).length,
  };

  const quickStatus = async (e: React.MouseEvent, id: string, status: TicketStatus) => {
    e.stopPropagation();
    await MaintenanceService.updateTicketStatus(id, status);
  };

  return (
    <div className="space-y-4">
      {/* Resumo / Tabs Touch-Friendly */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { id: 'pendentes', label: 'A Iniciar', count: counts.pendentes, color: 'text-[#004B8D] dark:text-sky-400' },
            { id: 'em_execucao', label: 'Executando', count: counts.em_execucao, color: 'text-indigo-700 dark:text-indigo-400' },
            { id: 'material', label: 'Aguard. Peça', count: counts.material, color: 'text-orange-700 dark:text-orange-400' },
            { id: 'concluidas', label: 'Concluídas', count: counts.concluidas, color: 'text-emerald-700 dark:text-emerald-400' },
          ] as const
        ).map((tab) => {
          const active = filtro === tab.id;
          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => setFiltro(tab.id)}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer min-h-[64px] ${
                active
                  ? 'bg-[#b01020] text-white border-[#b01020] shadow-sm'
                  : 'bg-white dark:bg-[#111827] border-[#d8d9e0] dark:border-slate-800 hover:border-[#b01020]/50'
              }`}
            >
              <div className={`text-xl font-black font-mono ${active ? 'text-white' : tab.color}`}>
                {tab.count}
              </div>
              <div className={`text-[11px] font-bold ${active ? 'text-red-100' : 'text-[#4b5563] dark:text-slate-400'}`}>
                {tab.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Lista de Cards Mobile-First */}
      {filtrados.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-dashed border-[#d8d9e0] dark:border-slate-700 rounded-2xl p-10 text-center text-sm text-[#4b5563] dark:text-slate-400">
          Nenhuma O.S. nesta fila no momento. Novas demandas aparecem automaticamente em tempo real.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtrados.map((ticket) => {
            const CatIcon =
              ticket.categoria === 'EQUIPAMENTO'
                ? Wrench
                : ticket.categoria === 'UNIDADE_MOVEL'
                ? Truck
                : Building2;

            return (
              <div
                key={ticket.id}
                onClick={() => onSelectTicket(ticket)}
                className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-[#b01020] transition-all cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-[#b01020] dark:text-red-400">
                    {ticket.numeroOS}
                  </span>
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

                <div>
                  <div className="flex items-center gap-1.5 text-sm font-extrabold">
                    <MapPin className="w-4 h-4 text-[#b01020] shrink-0" />
                    <span className="truncate">{ticket.ambiente.localNome}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#4b5563] dark:text-slate-400 mt-1">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <CatIcon className="w-3 h-3" />
                      {ticket.categoria.replace('_', ' ')}
                    </span>
                    <span>•</span>
                    <span>{ticket.ambiente.bloco}</span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#374151] dark:text-slate-300 line-clamp-2">
                  {ticket.descricao}
                </p>

                <div className="flex items-center gap-3 text-[11px] font-mono text-[#4b5563] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5" />
                    {ticket.fotosAvaria.length} foto(s)
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#004B8D] dark:text-sky-400">
                    <Clock className="w-3.5 h-3.5" />
                    {(ticket.totalHHT || 0).toFixed(2)}h HHT
                  </span>
                </div>

                {/* Botões de Ação Grande Touch-Friendly */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {(ticket.status === 'novo' || ticket.status === 'planejado' || ticket.status === 'aguardando_material') && (
                    <button
                      type="button"
                      onClick={(e) => quickStatus(e, ticket.id, 'em_execucao')}
                      className="min-h-[44px] rounded-xl bg-[#004B8D] hover:bg-[#003a6e] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>Iniciar</span>
                    </button>
                  )}
                  {ticket.status === 'em_execucao' && (
                    <button
                      type="button"
                      onClick={(e) => quickStatus(e, ticket.id, 'aguardando_material')}
                      className="min-h-[44px] rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Package className="w-4 h-4" />
                      <span>Falta Peça</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTicket(ticket);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      ticket.status === 'finalizado' || ticket.status === 'aguardando_aprovacao'
                        ? 'col-span-2 border border-[#d8d9e0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {ticket.status === 'finalizado' || ticket.status === 'aguardando_aprovacao'
                        ? 'Ver Detalhes'
                        : 'HHT / Fotos / Concluir'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
