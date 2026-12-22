import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Play,
  CheckCircle2,
  XCircle,
  MapPin,
  Clock,
  AlertCircle,
  Wrench,
} from 'lucide-react';
import { CleaningLog, RoomEnvironment } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';

interface CleaningMobileViewProps {
  rooms: RoomEnvironment[];
  cleaningLogs: CleaningLog[];
  initialRoomCode?: string | null;
  onOpenMaintenanceQR?: (roomCodigo?: string) => void;
}

function formatElapsed(isoStart: string, tick: number): string {
  const diffSec = Math.max(0, Math.floor((tick - new Date(isoStart).getTime()) / 1000));
  const min = Math.floor(diffSec / 60);
  const sec = diffSec % 60;
  const hr = Math.floor(min / 60);
  if (hr > 0) return `${hr}h ${String(min % 60).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const CleaningMobileView: React.FC<CleaningMobileViewProps> = ({
  rooms,
  cleaningLogs,
  initialRoomCode,
  onOpenMaintenanceQR,
}) => {
  const { currentUser } = useAuth();
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [observacao, setObservacao] = useState('');
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [tick, setTick] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (rooms.length === 0) return;
    if (initialRoomCode) {
      const norm = initialRoomCode.toLowerCase();
      const found = rooms.find(
        (r) =>
          r.codigo.toLowerCase() === norm ||
          r.id.toLowerCase() === norm ||
          (r.slug && r.slug.toLowerCase() === norm)
      );
      if (found) {
        setSelectedRoomId(found.id);
        return;
      }
    }
    if (!selectedRoomId) setSelectedRoomId(rooms[0].id);
  }, [rooms, initialRoomCode, selectedRoomId]);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId);

  const myActiveLogs = useMemo(
    () =>
      cleaningLogs.filter(
        (c) => c.status === 'em_andamento' && c.profissionalId === currentUser?.uid
      ),
    [cleaningLogs, currentUser?.uid]
  );

  const activeInSelectedRoom = useMemo(
    () =>
      myActiveLogs.find(
        (c) =>
          c.environmentCodigo === selectedRoom?.codigo ||
          c.environmentId === selectedRoom?.id
      ) || null,
    [myActiveLogs, selectedRoom]
  );

  const myRecent = useMemo(
    () =>
      cleaningLogs
        .filter((c) => c.profissionalId === currentUser?.uid && c.status !== 'em_andamento')
        .slice(0, 8),
    [cleaningLogs, currentUser?.uid]
  );

  const handleStart = async () => {
    if (!selectedRoom || !currentUser) return;
    setBusy(true);
    setMsg(null);
    try {
      await MaintenanceService.startCleaning(selectedRoom, currentUser);
      setMsg({ type: 'ok', text: `Limpeza iniciada em ${selectedRoom.codigo} — ${selectedRoom.nome}.` });
    } catch (err: any) {
      setMsg({ type: 'err', text: err.message || 'Erro ao iniciar limpeza.' });
    } finally {
      setBusy(false);
    }
  };

  const handleFinish = async (log: CleaningLog) => {
    setBusy(true);
    setMsg(null);
    try {
      await MaintenanceService.finishCleaning(log.id, observacao);
      setObservacao('');
      setMsg({ type: 'ok', text: `Limpeza finalizada em ${log.environmentCodigo}.` });
    } catch (err: any) {
      setMsg({ type: 'err', text: err.message || 'Erro ao finalizar limpeza.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (log: CleaningLog) => {
    if (!window.confirm(`Cancelar a limpeza em andamento de "${log.environmentNome}"?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      await MaintenanceService.cancelCleaning(log.id, motivoCancelamento);
      setMotivoCancelamento('');
      setMsg({ type: 'ok', text: `Limpeza cancelada em ${log.environmentCodigo}.` });
    } catch (err: any) {
      setMsg({ type: 'err', text: err.message || 'Erro ao cancelar limpeza.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-4">
      {/* Escolha direta: Atendimento de Limpeza ou Abrir O.S. de Manutenção */}
      {onOpenMaintenanceQR && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-cyan-700 text-white border border-cyan-700 shadow-xs flex flex-col items-center gap-1 text-center">
            <Sparkles className="w-5 h-5" />
            <span className="text-xs font-extrabold leading-tight">Atendimento de Limpeza</span>
            <span className="text-[10px] text-cyan-100">Registrar início e fim</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenMaintenanceQR(selectedRoom?.codigo)}
            className="p-3.5 rounded-2xl bg-white dark:bg-[#111827] hover:border-[#b01020] border-2 border-[#b01020]/40 text-[#b01020] dark:text-red-400 shadow-xs flex flex-col items-center gap-1 text-center cursor-pointer transition-all active:scale-[0.98]"
          >
            <Wrench className="w-5 h-5" />
            <span className="text-xs font-extrabold leading-tight">Abrir O.S. Manutenção</span>
            <span className="text-[10px] text-[#4b5563] dark:text-slate-400">Relatar problema c/ foto</span>
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/15 text-cyan-700 dark:text-cyan-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">Registro de Limpeza</h2>
              <p className="text-xs text-[#4b5563] dark:text-slate-400">
                Escaneie o QR Code ao entrar e ao finalizar
              </p>
            </div>
          </div>
        </div>

        {/* Ambiente */}
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
            <MapPin className="w-3.5 h-3.5 text-cyan-600" />
            <span>{initialRoomCode ? 'Ambiente do QR Code' : 'Selecionar Ambiente'}</span>
          </label>
          <select
            value={selectedRoomId}
            onChange={(e) => setSelectedRoomId(e.target.value)}
            className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold"
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.codigo} — {r.nome}
              </option>
            ))}
          </select>
        </div>

        {msg && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              msg.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-red-50 dark:bg-red-950/40 text-[#b01020] dark:text-red-300 border border-red-200 dark:border-red-800'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{msg.text}</span>
          </div>
        )}

        {/* Ação Principal */}
        {activeInSelectedRoom ? (
          <div className="rounded-2xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-cyan-800 dark:text-cyan-300">
                Limpeza em andamento
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-lg font-black text-cyan-800 dark:text-cyan-300">
                <Clock className="w-4 h-4" />
                {formatElapsed(activeInSelectedRoom.iniciadoEm, tick)}
              </span>
            </div>

            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Observação opcional (ex: reposição de papel/sabonete)..."
              className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />

            <button
              type="button"
              disabled={busy}
              onClick={() => handleFinish(activeInSelectedRoom)}
              className="w-full min-h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>Finalizar Limpeza</span>
            </button>

            <div className="pt-2 border-t border-cyan-200 dark:border-cyan-800/60 space-y-2">
              <input
                type="text"
                value={motivoCancelamento}
                onChange={(e) => setMotivoCancelamento(e.target.value)}
                placeholder="Motivo do cancelamento (se aberta por engano)..."
                className="w-full p-2 rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 text-xs"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleCancel(activeInSelectedRoom)}
                className="w-full min-h-[42px] rounded-xl border border-red-300 dark:border-red-800 text-[#b01020] dark:text-red-400 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                <span>Cancelar Limpeza Aberta por Engano</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy || !selectedRoom}
            onClick={handleStart}
            className="w-full min-h-[56px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Play className="w-5 h-5" />
            <span>Iniciar Limpeza</span>
          </button>
        )}
      </div>

      {/* Outras limpezas em andamento da profissional */}
      {myActiveLogs.filter((c) => c.id !== activeInSelectedRoom?.id).length > 0 && (
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
            Outras Limpezas em Andamento
          </h3>
          {myActiveLogs
            .filter((c) => c.id !== activeInSelectedRoom?.id)
            .map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-900 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold">
                    {log.environmentCodigo} — {log.environmentNome}
                  </div>
                  <div className="font-mono text-cyan-700 dark:text-cyan-400">
                    {formatElapsed(log.iniciadoEm, tick)}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleFinish(log)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Finalizar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCancel(log)}
                    className="px-2.5 py-1.5 rounded-lg border border-red-300 text-[#b01020] font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Histórico recente */}
      {myRecent.length > 0 && (
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
            Seus Últimos Registros
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {myRecent.map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {log.environmentCodigo} — {log.environmentNome}
                  </div>
                  <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                    {new Date(log.iniciadoEm).toLocaleString('pt-BR')}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    log.status === 'concluida'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                  }`}
                >
                  {log.status === 'concluida'
                    ? `${(log.duracaoMinutos || 0).toFixed(1)} min`
                    : 'Cancelada'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
