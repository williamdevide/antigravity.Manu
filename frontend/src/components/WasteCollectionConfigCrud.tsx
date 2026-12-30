import React, { useState } from 'react';
import { CalendarClock, Clock, Info, Save, CheckCircle2, AlertTriangle, Recycle } from 'lucide-react';
import { WasteCollectionSettings } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';

interface WasteCollectionConfigCrudProps {
  settings: WasteCollectionSettings;
}

interface WasteSettingsDraft {
  diasSemana: string[];
  horarioInicio: string;
  horarioFim: string;
  janelasExtras: string;
  observacoes: string;
}

const WEEKDAYS = [
  { key: 'SEG', label: 'SEG', full: 'Segunda' },
  { key: 'TER', label: 'TER', full: 'Terça' },
  { key: 'QUA', label: 'QUA', full: 'Quarta' },
  { key: 'QUI', label: 'QUI', full: 'Quinta' },
  { key: 'SEX', label: 'SEX', full: 'Sexta' },
  { key: 'SAB', label: 'SAB', full: 'Sábado' },
  { key: 'DOM', label: 'DOM', full: 'Domingo' },
] as const;

const DAY_INDEX = new Map<string, number>(WEEKDAYS.map((d, i) => [d.key, i]));

function formatWeekdaysSummary(days: string[]): string {
  const ordered = [...days].sort((a, b) => (DAY_INDEX.get(a) ?? 99) - (DAY_INDEX.get(b) ?? 99));
  if (ordered.length === 0) return 'Nenhum dia configurado';
  if (ordered.length === 7) return 'Todos os dias (SEG a DOM)';
  if (
    ordered.length === 5 &&
    ordered[0] === 'SEG' &&
    ordered[1] === 'TER' &&
    ordered[2] === 'QUA' &&
    ordered[3] === 'QUI' &&
    ordered[4] === 'SEX'
  ) {
    return 'Segunda a Sexta';
  }
  return ordered
    .map((key) => WEEKDAYS.find((d) => d.key === key)?.full || key)
    .join(', ');
}

export const WasteCollectionConfigCrud: React.FC<WasteCollectionConfigCrudProps> = ({
  settings,
}) => {
  const { canManageEnvsAndTags: canEdit } = useAuth();
  const [draft, setDraft] = useState<WasteSettingsDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const baseForm: WasteSettingsDraft = {
    diasSemana: Array.isArray(settings.diasSemana) ? settings.diasSemana : [],
    horarioInicio: (settings.horarioInicio || '08:00').slice(0, 5),
    horarioFim: (settings.horarioFim || '17:00').slice(0, 5),
    janelasExtras: settings.janelasExtras || '',
    observacoes: settings.observacoes || '',
  };

  const current = draft ?? baseForm;
  const { diasSemana, horarioInicio, horarioFim, janelasExtras, observacoes } = current;

  const updateDraft = (patch: Partial<WasteSettingsDraft>) => {
    setSavedMsg(null);
    setErro(null);
    setDraft((prev) => ({ ...(prev ?? baseForm), ...patch }));
  };

  const toggleDay = (dayKey: string) => {
    if (!canEdit) return;
    const nextDays = diasSemana.includes(dayKey)
      ? diasSemana.filter((d) => d !== dayKey)
      : [...diasSemana, dayKey].sort(
          (a, b) => (DAY_INDEX.get(a) ?? 99) - (DAY_INDEX.get(b) ?? 99),
        );
    updateDraft({ diasSemana: nextDays });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setSavedMsg(null);

    if (diasSemana.length === 0) {
      setErro('Selecione pelo menos um dia da semana para a coleta de resíduos.');
      return;
    }
    if (!horarioInicio || !horarioFim) {
      setErro('Informe o horário de início e o horário de término.');
      return;
    }
    if (horarioFim <= horarioInicio) {
      setErro('O horário de término deve ser posterior ao horário de início.');
      return;
    }

    setSaving(true);
    try {
      await MaintenanceService.saveWasteCollectionSettings({
        diasSemana,
        horarioInicio,
        horarioFim,
        janelasExtras: janelasExtras.trim() || undefined,
        observacoes: observacoes.trim() || undefined,
      });
      setDraft(null);
      setSavedMsg('Configuração de coleta salva e atualizada em tempo real.');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar configuração de coleta.');
    } finally {
      setSaving(false);
    }
  };

  const diasResumo = formatWeekdaysSummary(diasSemana);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#0d9488]" />
            <span>Dias e Horários de Coleta de Resíduos</span>
          </h2>
          <p className="text-xs text-[#4b5563] dark:text-slate-400">
            Defina a janela padrão de atendimento exibida ao solicitante na abertura via QR Code e nos detalhes da O.S.
          </p>
        </div>
        {settings.updatedAt && (
          <span className="text-[11px] font-mono text-[#4b5563] dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
            Atualizado: {new Date(settings.updatedAt).toLocaleString('pt-BR')}
          </span>
        )}
      </div>

      {/* Preview AO VIVO do Banner */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#004B8D] dark:text-sky-400">
            Pré-visualização ao vivo (Abertura QR Code e Detalhes da O.S.)
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
            <Recycle className="w-3 h-3" />
            Banner do Solicitante
          </span>
        </div>

        <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/90 dark:bg-teal-950/40 p-3.5 sm:p-4 flex items-start gap-3">
          <div className="p-2 rounded-lg bg-[#0d9488] text-white shrink-0">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0 space-y-1 text-xs sm:text-sm">
            <div className="font-extrabold text-teal-950 dark:text-teal-100 flex flex-wrap items-center gap-2">
              <span>Horário de Coleta de Resíduos</span>
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/70 border border-teal-200 dark:border-teal-700 text-teal-800 dark:text-teal-200">
                {horarioInicio || '--:--'} às {horarioFim || '--:--'}
              </span>
            </div>
            <div className="text-xs text-teal-900 dark:text-teal-200 font-semibold">
              Dias atendidos: <span className="font-bold">{diasResumo}</span>
            </div>
            {janelasExtras.trim() && (
              <div className="text-xs text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{janelasExtras.trim()}</span>
              </div>
            )}
            {observacoes.trim() && (
              <p className="text-[11px] sm:text-xs text-teal-900/85 dark:text-teal-200/85 pt-0.5 leading-snug flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{observacoes.trim()}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Formulário */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5 text-xs sm:text-sm"
      >
        {!canEdit && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Modo visualização: apenas Supervisor, Gestão ou Administrador podem alterar o cronograma de coleta.</span>
          </div>
        )}

        {erro && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[#b01020] dark:text-red-300 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{erro}</span>
          </div>
        )}

        {savedMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        {/* Dias da semana */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#374151] dark:text-slate-300">
            Dias da Semana *
          </label>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const selected = diasSemana.includes(day.key);
              return (
                <button
                  key={day.key}
                  type="button"
                  disabled={!canEdit}
                  aria-pressed={selected}
                  title={day.full}
                  onClick={() => toggleDay(day.key)}
                  className={`min-w-[64px] px-3.5 py-2 rounded-full text-xs font-extrabold border transition-all ${
                    canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'
                  } ${
                    selected
                      ? 'bg-[#0d9488] border-[#0d9488] text-white shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-900 border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300 hover:border-[#0d9488]/60'
                  }`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Horários */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1">Horário de Início *</label>
            <input
              type="time"
              required
              disabled={!canEdit}
              value={horarioInicio}
              onChange={(e) => updateDraft({ horarioInicio: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Horário de Término *</label>
            <input
              type="time"
              required
              disabled={!canEdit}
              value={horarioFim}
              onChange={(e) => updateDraft({ horarioFim: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono disabled:opacity-60"
            />
          </div>
        </div>

        {/* Janelas extras */}
        <div>
          <label className="block text-xs font-bold mb-1">
            Janelas Extras / Exceções (opcional)
          </label>
          <input
            type="text"
            disabled={!canEdit}
            value={janelasExtras}
            onChange={(e) => updateDraft({ janelasExtras: e.target.value })}
            placeholder='Ex.: "Sábado sob agendamento" ou "Pausa de almoço: 12h às 13h"'
            className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-60"
          />
        </div>

        {/* Observações */}
        <div>
          <label className="block text-xs font-bold mb-1">
            Observações para o Solicitante (opcional)
          </label>
          <textarea
            rows={3}
            disabled={!canEdit}
            value={observacoes}
            onChange={(e) => updateDraft({ observacoes: e.target.value })}
            placeholder="Ex.: Os resíduos devem estar segregados e identificados antes do recolhimento."
            className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 resize-none disabled:opacity-60"
          />
        </div>

        {canEdit && (
          <div className="flex justify-end pt-3 border-t border-[#d8d9e0] dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Salvando...' : 'Salvar Configuração'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};

export default WasteCollectionConfigCrud;
