import React, { useEffect, useState } from 'react';
import { KeyRound, Eye, EyeOff, X, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { MaintenanceService } from '../services/maintenanceService';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

const ChangePasswordForm: React.FC<Omit<ChangePasswordModalProps, 'isOpen'>> = ({
  onClose,
  onSuccess,
}) => {
  const { currentUser, isDemoMode } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword) {
      setError('Informe sua senha atual.');
      return;
    }

    const cleanNew = newPassword.trim();
    const cleanConfirm = confirmPassword.trim();

    if (cleanNew.length < 3) {
      setError('A nova senha deve ter pelo menos 3 caracteres.');
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setError('A confirmação não confere com a nova senha.');
      return;
    }
    if (cleanNew === currentPassword) {
      setError('A nova senha deve ser diferente da senha atual.');
      return;
    }

    setSaving(true);
    try {
      await MaintenanceService.changeOwnPassword(currentPassword, cleanNew);
      onSuccess?.('Senha alterada com sucesso!');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar senha.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="bg-[#004B8D] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
            <KeyRound className="w-5 h-5" />
            <span>Alterar Minha Senha</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            disabled={saving}
            className="p-1 text-sky-100 hover:text-white cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          {/* Identificação do usuário logado */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700 space-y-0.5">
            <div className="font-bold text-[#0f172a] dark:text-white truncate">
              {currentUser?.nome || 'Usuário'}
            </div>
            <div className="text-[11px] text-[#4b5563] dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {currentUser?.username && (
                <span className="font-mono font-semibold text-[#004B8D] dark:text-sky-300">
                  @{currentUser.username}
                </span>
              )}
              <span className="truncate">{currentUser?.email}</span>
            </div>
          </div>

          {isDemoMode && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-300 font-semibold">
              Modo demonstração local: a alteração será simulada nesta sessão.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-[#b01020] dark:text-red-300 font-semibold flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold mb-1 text-[#374151] dark:text-slate-300">
                Senha atual *
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Digite sua senha atual"
                  className="w-full p-2.5 pr-10 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#004B8D]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Ocultar senha atual' : 'Mostrar senha atual'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1 text-[#374151] dark:text-slate-300">
                Nova senha * (mín. 3 caracteres)
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={3}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Digite a nova senha"
                  className="w-full p-2.5 pr-10 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#004B8D]"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1 text-[#374151] dark:text-slate-300">
                Confirmar nova senha *
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={3}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="w-full p-2.5 pr-10 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#004B8D]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#4b5563] dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>A validação é feita no servidor e registrada no log de auditoria.</span>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#d8d9e0] dark:border-slate-800">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Salvando...' : 'Salvar Nova Senha'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen) return null;
  return <ChangePasswordForm onClose={onClose} onSuccess={onSuccess} />;
};
