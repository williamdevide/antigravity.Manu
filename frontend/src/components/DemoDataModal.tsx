import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { MaintenanceService } from '../services/maintenanceService';

interface DemoDataModalProps {
  mode: 'reset' | 'seed' | null;
  onClose: () => void;
  onCompleted?: (message: string) => void;
}

export const DemoDataModal: React.FC<DemoDataModalProps> = ({
  mode,
  onClose,
  onCompleted,
}) => {
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Limpa estado local toda vez que o modal troca de modo ou fecha
  useEffect(() => {
    setConfirmText('');
    setError(null);
    setBusy(false);
  }, [mode]);

  // Fecha com Escape apenas quando não há operação crítica em execução
  useEffect(() => {
    if (!mode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, busy, onClose]);

  if (!mode) return null;

  const isReset = mode === 'reset';
  const canConfirmReset = confirmText.trim().toUpperCase() === 'ZERAR';

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !busy) {
      onClose();
    }
  };

  const handleConfirm = async () => {
    if (busy) return;
    if (isReset && !canConfirmReset) return;

    setBusy(true);
    setError(null);
    try {
      if (isReset) {
        const res = await MaintenanceService.resetOperationalData();
        onCompleted?.(res.message);
      } else {
        const res = await MaintenanceService.seedDemoPresentationData();
        onCompleted?.(res.message);
      }
      onClose();
    } catch (err: any) {
      setError(
        err?.message ||
          (isReset
            ? 'Não foi possível zerar os dados operacionais.'
            : 'Não foi possível inserir os dados de exemplo.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-data-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-4">
        {/* Cabeçalho temático */}
        <div
          className={`px-6 py-4 text-white flex items-center justify-between gap-3 ${
            isReset ? 'bg-[#b01020]' : 'bg-[#004B8D]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isReset ? (
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h3 id="demo-data-modal-title" className="font-extrabold text-base leading-tight">
                {isReset
                  ? 'Zerar Banco Operacional para Testes'
                  : 'Inserir Dados de Exemplo (Apresentação)'}
              </h3>
              <p className="text-[11px] text-white/85">
                Ação exclusiva do administrador autorizado
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm text-[#1e293b] dark:text-slate-200">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[#b01020] dark:text-red-300 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isReset ? (
            <>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#b01020] dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold text-[#b01020] dark:text-red-400 text-xs uppercase tracking-wide">
                      Será apagado permanentemente
                    </div>
                    <p className="text-xs text-[#334155] dark:text-slate-300 mt-0.5 leading-relaxed">
                      Todas as O.S. (fotos, HHT, materiais e designações), registros de
                      Limpeza, notificações e logs operacionais. A numeração de O.S.
                      reinicia em <strong className="font-mono">0001</strong>.
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#d8d9e0] dark:border-slate-700 pt-3 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold text-[#059669] dark:text-emerald-400 text-xs uppercase tracking-wide">
                      Será preservado integralmente
                    </div>
                    <p className="text-xs text-[#334155] dark:text-slate-300 mt-0.5 leading-relaxed">
                      Usuários, Ambientes e QR Codes, Grau de Necessidade, Tipos de
                      Resíduos, Níveis de Acesso e Configurações de Notificação/Push.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="demo-reset-confirm-input"
                  className="block text-xs font-extrabold text-[#0f172a] dark:text-slate-100"
                >
                  Digite <span className="font-mono text-[#b01020] dark:text-red-400">ZERAR</span>{' '}
                  para confirmar
                </label>
                <input
                  id="demo-reset-confirm-input"
                  type="text"
                  autoFocus
                  autoComplete="off"
                  disabled={busy}
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="ZERAR"
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm uppercase tracking-wider text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#b01020] disabled:opacity-60"
                />
              </div>
            </>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 space-y-2.5">
                <div className="font-extrabold text-[#004B8D] dark:text-sky-300 text-xs uppercase tracking-wide flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Pacote Executivo Completo</span>
                </div>
                <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                  Carrega <strong>20 O.S.</strong> distribuídas nos últimos{' '}
                  <strong>45 dias</strong> (Predial, Equipamento, Unidade Móvel e Coleta
                  de Resíduos com os <strong>10 tipos</strong> em todos os{' '}
                  <strong>7 status</strong>, incluindo HHT e materiais) +{' '}
                  <strong>16 registros de Limpeza</strong> +{' '}
                  <strong>3 notificações</strong> — deixando os 3 painéis de BI completos
                  para apresentação.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#d97706] dark:text-amber-400" />
                <span>
                  Esta ação <strong>substitui os dados operacionais atuais</strong> de
                  forma idempotente (nunca duplica registros). Cadastros estruturais
                  (usuários, ambientes, etiquetas, tipos de resíduo e cargos) são
                  preservados.
                </span>
              </div>
            </>
          )}

          {/* Ações */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#d8d9e0] dark:border-slate-800">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#334155] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy || (isReset && !canConfirmReset)}
              onClick={handleConfirm}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isReset
                  ? 'bg-[#b01020] hover:bg-[#8f0d19]'
                  : 'bg-[#004B8D] hover:bg-[#003a6e]'
              }`}
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isReset ? (
                <Trash2 className="w-4 h-4" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              <span>
                {busy
                  ? isReset
                    ? 'Zerando...'
                    : 'Inserindo...'
                  : isReset
                  ? 'Zerar Banco para Testes'
                  : 'Inserir Dados de Exemplo'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DemoDataModal;
