import React, { useState, useEffect } from 'react';
import { X, Mail, Plus, Trash2, Server, RefreshCw } from 'lucide-react';
import { MaintenanceService } from '../services/maintenanceService';
import { NotificationSettings } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const [settings, setSettings] = useState<NotificationSettings>(MaintenanceService.getSettings());
  const [novoEmailGestao, setNovoEmailGestao] = useState('');
  const [novoEmailSup, setNovoEmailSup] = useState('');
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    if (isOpen) {
      setSettings(MaintenanceService.getSettings());
      checkBackend();
    }
  }, [isOpen]);

  const checkBackend = async () => {
    setBackendStatus('checking');
    try {
      const apiBase = import.meta.env.VITE_API_URL?.trim() || 'http://localhost:3001';
      const res = await fetch(`${apiBase.replace(/\/$/, '')}/api/health`);
      setBackendStatus(res.ok ? 'online' : 'offline');
    } catch {
      setBackendStatus('offline');
    }
  };

  if (!isOpen) return null;

  const update = (next: NotificationSettings) => {
    setSettings(next);
    MaintenanceService.saveSettings(next);
  };

  const addEmail = (field: 'emailsGestao' | 'emailsSupervisores', value: string, clear: () => void) => {
    const email = value.trim().toLowerCase();
    if (!email || !email.includes('@') || settings[field].includes(email)) return;
    update({ ...settings, [field]: [...settings[field], email] });
    clear();
  };

  const removeEmail = (field: 'emailsGestao' | 'emailsSupervisores', email: string) => {
    update({ ...settings, [field]: settings[field].filter((e) => e !== email) });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-[#d8d9e0] dark:border-slate-800 overflow-hidden my-4">
        <div className="bg-[#0f172a] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-red-400" />
            <h3 className="font-bold text-base">Configurações de Notificações</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="p-1 text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs sm:text-sm max-h-[75vh] overflow-y-auto">
          {/* Status Backend */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-[#d8d9e0] dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Server className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
              <div>
                <div className="font-bold text-xs">API de E-mails (Nodemailer)</div>
                <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                  Dispara avisos na abertura e na aprovação final
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  backendStatus === 'online'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : backendStatus === 'checking'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                }`}
              >
                {backendStatus === 'online' ? 'Online' : backendStatus === 'checking' ? 'Testando...' : 'Offline'}
              </span>
              <button type="button" onClick={checkBackend} aria-label="Revalidar backend" className="cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Supervisores */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
              E-mails da Supervisão de Manutenção
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={novoEmailSup}
                onChange={(e) => setNovoEmailSup(e.target.value)}
                placeholder="manutencao.ourinhos@sp.senai.br"
                className="flex-1 p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <button
                type="button"
                onClick={() => addEmail('emailsSupervisores', novoEmailSup, () => setNovoEmailSup(''))}
                className="px-3 py-2 bg-[#b01020] text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            <div className="space-y-1">
              {settings.emailsSupervisores.map((email) => (
                <div key={email} className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 flex justify-between items-center text-xs">
                  <span>{email}</span>
                  <button type="button" onClick={() => removeEmail('emailsSupervisores', email)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Gestão */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
              E-mails da Gestão / Direção
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={novoEmailGestao}
                onChange={(e) => setNovoEmailGestao(e.target.value)}
                placeholder="direcao.ourinhos@sp.senai.br"
                className="flex-1 p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <button
                type="button"
                onClick={() => addEmail('emailsGestao', novoEmailGestao, () => setNovoEmailGestao(''))}
                className="px-3 py-2 bg-[#004B8D] text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            <div className="space-y-1">
              {settings.emailsGestao.map((email) => (
                <div key={email} className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 flex justify-between items-center text-xs">
                  <span>{email}</span>
                  <button type="button" onClick={() => removeEmail('emailsGestao', email)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2 pt-2 border-t border-[#d8d9e0] dark:border-slate-800 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enviarNaAbertura}
                onChange={() => update({ ...settings, enviarNaAbertura: !settings.enviarNaAbertura })}
              />
              <span className="font-semibold">Notificar Supervisão e Gestão quando uma O.S. for aberta via QR Code</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enviarAoFinalizar}
                onChange={() => update({ ...settings, enviarAoFinalizar: !settings.enviarAoFinalizar })}
              />
              <span className="font-semibold">Notificar Solicitante e Gestão quando o Supervisor aprovar a O.S.</span>
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#0f172a] dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
