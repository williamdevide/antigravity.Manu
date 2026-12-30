import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Plus,
  Trash2,
  Bell,
  Send,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RefreshCw,
  Database,
  Smartphone,
} from 'lucide-react';
import { MaintenanceService } from '../services/maintenanceService';
import { EmailDispatchLog, NotificationSettings } from '../types';
import { useAuth } from '../contexts/AuthContext';

interface ServerPushResult {
  ok: boolean;
  sent: number;
  failed: number;
  totalTargets: number;
  message?: string;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDemoAction?: (mode: 'reset' | 'seed') => void;
  pushDeviceRegistered?: boolean;
  onSendServerTestPush?: () => Promise<ServerPushResult>;
  pushState?: {
    supported: boolean;
    permission: NotificationPermission;
    isSubscribed: boolean;
    busy: boolean;
    onEnable: () => Promise<boolean>;
    onTest: () => Promise<void>;
  };
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onOpenDemoAction,
  pushDeviceRegistered,
  onSendServerTestPush,
  pushState,
}) => {
  const { currentUser, canManageDemoData } = useAuth();
  const [settings, setSettings] = useState<NotificationSettings>(MaintenanceService.getSettings());
  const [novoEmailGestao, setNovoEmailGestao] = useState('');
  const [novoEmailSup, setNovoEmailSup] = useState('');
  const [emailLogs, setEmailLogs] = useState<EmailDispatchLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testResult, setTestResult] = useState<{ status: string; message: string } | null>(null);
  const [testingServerPush, setTestingServerPush] = useState(false);
  const [serverPushResult, setServerPushResult] = useState<ServerPushResult | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const loadData = async () => {
    setLoadingLogs(true);
    try {
      const [remote, logs] = await Promise.all([
        MaintenanceService.loadSettingsFromSupabase(),
        MaintenanceService.getEmailDispatchLogs(),
      ]);
      setSettings(remote);
      setEmailLogs(logs);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setTestResult(null);
      setServerPushResult(null);
      loadData();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const update = async (next: NotificationSettings) => {
    setSettings(next);
    setSaveFeedback(null);
    const res = await MaintenanceService.saveSettings(next);
    if (res.ok) {
      setSaveFeedback({ ok: true, msg: 'Configurações salvas no Supabase.' });
    } else {
      setSaveFeedback({ ok: false, msg: `Falha ao salvar no banco: ${res.error}` });
    }
  };

  const addEmail = (
    field: 'emailsGestao' | 'emailsSupervisores',
    value: string,
    clear: () => void,
  ) => {
    const email = value.trim().toLowerCase();
    if (!email || !email.includes('@') || settings[field].includes(email)) return;
    update({ ...settings, [field]: [...settings[field], email] });
    clear();
  };

  const removeEmail = (field: 'emailsGestao' | 'emailsSupervisores', email: string) => {
    update({ ...settings, [field]: settings[field].filter((e) => e !== email) });
  };

  const handleTestEmail = async () => {
    setTestingEmail(true);
    setTestResult(null);
    try {
      const res = await MaintenanceService.sendTestEmail(currentUser?.email);
      setTestResult({ status: res.status, message: res.message });
      await loadData();
    } finally {
      setTestingEmail(false);
    }
  };

  const handleSendServerTestPush = async () => {
    if (!onSendServerTestPush) return;
    setTestingServerPush(true);
    setServerPushResult(null);
    try {
      const res = await onSendServerTestPush();
      setServerPushResult(res);
    } catch (err) {
      setServerPushResult({
        ok: false,
        sent: 0,
        failed: 1,
        totalTargets: 0,
        message: err instanceof Error ? err.message : 'Erro ao enviar push pelo servidor.',
      });
    } finally {
      setTestingServerPush(false);
    }
  };

  const isDeviceRegistered = Boolean(pushDeviceRegistered);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-[#d8d9e0] dark:border-slate-800 overflow-hidden my-4">
        <div className="bg-[#0f172a] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-red-400" />
            <h3 className="font-bold text-base">Notificações Push & E-mail (SIG-Manut)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 text-xs sm:text-sm max-h-[76vh] overflow-y-auto">
          {/* Web Push no dispositivo atual */}
          {pushState && (
            <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <Bell className="w-5 h-5 text-[#004B8D] dark:text-sky-400" />
                  <div>
                    <div className="font-extrabold text-xs sm:text-sm">
                      Alertas no Celular / Navegador (Push em 2º plano)
                    </div>
                    <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                      Som de notificação, vibração e destaque mesmo com o app fechado.
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    isDeviceRegistered
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : pushState.permission === 'denied'
                      ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {isDeviceRegistered
                    ? 'Registrado no servidor'
                    : pushState.permission === 'denied'
                    ? 'Bloqueado'
                    : 'Não inscrito'}
                </span>
              </div>

              {/* Status explícito em push_subscriptions */}
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold border ${
                  isDeviceRegistered
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                    : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300'
                }`}
              >
                {isDeviceRegistered
                  ? '✅ Este dispositivo está registrado para receber alertas'
                  : '⚠️ Este aparelho ainda não está inscrito — toque em Ativar Alertas'}
              </div>

              <div className="flex flex-wrap gap-2">
                {pushState.supported && (!isDeviceRegistered || pushState.permission !== 'granted') && (
                  <button
                    type="button"
                    disabled={pushState.busy}
                    onClick={pushState.onEnable}
                    className="px-4 py-2 rounded-xl bg-[#004B8D] hover:bg-[#003a6e] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {pushState.busy ? 'Ativando...' : 'Ativar Alertas'}
                  </button>
                )}
                {onSendServerTestPush && (
                  <button
                    type="button"
                    disabled={testingServerPush}
                    onClick={handleSendServerTestPush}
                    className="px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {testingServerPush ? 'Enviando...' : 'Enviar Push Real (Servidor)'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={pushState.onTest}
                  className="px-4 py-2 rounded-xl border border-[#004B8D] text-[#004B8D] dark:text-sky-400 text-xs font-bold cursor-pointer"
                >
                  Testar Som & Alerta
                </button>
              </div>

              {serverPushResult && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-semibold flex items-start gap-2 ${
                    serverPushResult.ok && serverPushResult.sent > 0
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'bg-red-50 text-[#b01020] dark:bg-red-950/40 dark:text-red-300'
                  }`}
                >
                  {serverPushResult.ok && serverPushResult.sent > 0 ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>
                    <strong>
                      {serverPushResult.sent} / {serverPushResult.totalTargets} aparelhos notificados
                    </strong>
                    {serverPushResult.failed > 0 ? ` (${serverPushResult.failed} falha(s))` : ''}
                    {serverPushResult.message ? ` — ${serverPushResult.message}` : ''}
                  </span>
                </div>
              )}

              {/* Dicas rápidas Android Chrome / iOS Safari */}
              <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-sky-200/80 dark:border-slate-700 text-[11px] text-[#374151] dark:text-slate-300 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-[#0f172a] dark:text-white">
                  <Smartphone className="w-3.5 h-3.5 text-[#004B8D] dark:text-sky-400 shrink-0" />
                  <span>Dicas para receber alertas com o celular bloqueado</span>
                </div>
                <p>
                  <strong>Android (Chrome):</strong> instale o app (PWA) pelo menu do navegador e
                  desative a economia de bateria para o Chrome/SIG-Manut.
                </p>
                <p>
                  <strong>iPhone / iPad (Safari):</strong> toque em Compartilhar e selecione{' '}
                  <em>“Adicionar à Tela de Início”</em> antes de ativar os alertas.
                </p>
              </div>
            </div>
          )}

          {/* Motor de E-mail: Supabase Edge Function */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-[#d8d9e0] dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="font-extrabold text-xs sm:text-sm">
                  Envio de E-mails (Supabase Edge Function: send-os-email)
                </div>
                <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                  Dispara avisos para Supervisão, Gestão e Solicitante na abertura, conclusão e aprovação.
                </div>
              </div>
              <button
                type="button"
                disabled={testingEmail}
                onClick={handleTestEmail}
                className="px-3.5 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{testingEmail ? 'Testando...' : 'Enviar E-mail de Teste'}</span>
              </button>
            </div>

            {testResult && (
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold flex items-start gap-2 ${
                  testResult.status === 'sent'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : testResult.status === 'awaiting_provider'
                    ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'bg-red-50 text-[#b01020] dark:bg-red-950/40 dark:text-red-300'
                }`}
              >
                {testResult.status === 'sent' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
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
                placeholder="luis.andre@sp.senai.br"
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
                <div
                  key={email}
                  className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 flex justify-between items-center text-xs"
                >
                  <span>{email}</span>
                  <button
                    type="button"
                    onClick={() => removeEmail('emailsSupervisores', email)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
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
                <div
                  key={email}
                  className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 flex justify-between items-center text-xs"
                >
                  <span>{email}</span>
                  <button
                    type="button"
                    onClick={() => removeEmail('emailsGestao', email)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Toggles */}
          {saveFeedback && (
            <div
              className={`p-2.5 rounded-xl text-xs font-bold ${
                saveFeedback.ok
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-red-50 text-[#b01020] dark:bg-red-950/40 dark:text-red-300'
              }`}
            >
              {saveFeedback.msg}
            </div>
          )}
          <div className="space-y-2 pt-2 border-t border-[#d8d9e0] dark:border-slate-800 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enviarNaAbertura}
                onChange={() => update({ ...settings, enviarNaAbertura: !settings.enviarNaAbertura })}
              />
              <span className="font-semibold">
                Notificar Supervisão e Gestão quando uma O.S. for aberta via QR Code
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enviarAoFinalizar}
                onChange={() => update({ ...settings, enviarAoFinalizar: !settings.enviarAoFinalizar })}
              />
              <span className="font-semibold">
                Notificar Solicitante, Supervisão e Gestão quando a O.S. for finalizada/aprovada
              </span>
            </label>
          </div>

          {/* Histórico recente de disparos */}
          <div className="space-y-2 pt-2 border-t border-[#d8d9e0] dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
                Últimos Disparos de E-mail
              </span>
              <button
                type="button"
                onClick={loadData}
                className="text-xs text-[#004B8D] dark:text-sky-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingLogs ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </button>
            </div>
            {emailLogs.length === 0 ? (
              <p className="text-[11px] text-[#4b5563] dark:text-slate-400 italic">
                Nenhum disparo registrado ainda.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {emailLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{log.assunto}</div>
                      <div className="text-[#4b5563] dark:text-slate-400 truncate flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>
                          {new Date(log.criadoEm).toLocaleString('pt-BR')} •{' '}
                          {log.destinatarios.join(', ')}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase shrink-0 ${
                        log.status === 'sent'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : log.status === 'awaiting_provider'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                      }`}
                    >
                      {log.status === 'sent'
                        ? 'Enviado'
                        : log.status === 'awaiting_provider'
                        ? 'Aguard. SMTP'
                        : 'Erro'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Modo Apresentação — renderizado apenas para o administrador autorizado */}
          {canManageDemoData && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-[#004B8D]/30 dark:border-sky-900/70 space-y-3">
              <div className="space-y-1">
                <div className="font-extrabold text-xs sm:text-sm text-[#0f172a] dark:text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#004B8D] dark:text-sky-400 shrink-0" />
                  <span>Modo Apresentação (Exclusivo Administrador Autorizado)</span>
                </div>
                <p className="text-[11px] text-[#4b5563] dark:text-slate-400 leading-relaxed">
                  Carregue o pacote executivo de exemplo para demonstrações ou zere os dados operacionais para iniciar testes limpos.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDemoAction?.('seed')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#004B8D] hover:bg-[#003a6e] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Inserir Dados de Exemplo</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDemoAction?.('reset')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-300 dark:border-red-900 text-[#b01020] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Zerar Dados</span>
                </button>
              </div>
            </div>
          )}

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
