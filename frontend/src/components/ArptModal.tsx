import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Lock,
  Plus,
  Printer,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ArptData, Ticket } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import {
  ARPT_EPI_SUGGESTIONS,
  ARPT_MEASURE_SUGGESTIONS,
  ARPT_NR_OPTIONS,
  ARPT_RISK_SUGGESTIONS,
  buildDefaultArptData,
  getPresetsForNrs,
  printArptDocument,
} from '../utils/printOsAndArpt';

interface ArptModalProps {
  ticket: Ticket;
  isOpen: boolean;
  onClose: () => void;
  requiredNrs: string[];
  onSaved?: (arpt: ArptData) => void;
}

function mergeUnique(list: string[], additions: string[]): string[] {
  const seen = new Set(list.map((s) => s.trim().toLowerCase()));
  const next = [...list];
  additions.forEach((item) => {
    const clean = item.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      next.push(clean);
    }
  });
  return next;
}

function toggleItem(list: string[], item: string): string[] {
  const target = item.trim().toLowerCase();
  const exists = list.some((v) => v.trim().toLowerCase() === target);
  if (exists) {
    return list.filter((v) => v.trim().toLowerCase() !== target);
  }
  return [...list, item.trim()];
}

function buildInitialArpt(
  ticket: Ticket,
  requiredNrs: string[],
  actorNome?: string
): ArptData {
  const fallback = buildDefaultArptData(ticket, requiredNrs, actorNome);
  if (!ticket.arptDados) return fallback;
  const existing = ticket.arptDados;
  return {
    ...fallback,
    ...existing,
    nrsAplicaveis:
      Array.isArray(existing.nrsAplicaveis) && existing.nrsAplicaveis.length > 0
        ? existing.nrsAplicaveis
        : fallback.nrsAplicaveis,
    riscosIdentificados: Array.isArray(existing.riscosIdentificados)
      ? existing.riscosIdentificados
      : fallback.riscosIdentificados,
    episObrigatorios: Array.isArray(existing.episObrigatorios)
      ? existing.episObrigatorios
      : fallback.episObrigatorios,
    medidasPreventivas: Array.isArray(existing.medidasPreventivas)
      ? existing.medidasPreventivas
      : fallback.medidasPreventivas,
    assinaturas: {
      executor: existing.assinaturas?.executor ?? fallback.assinaturas?.executor ?? '',
      supervisor: existing.assinaturas?.supervisor ?? fallback.assinaturas?.supervisor ?? '',
      sst: existing.assinaturas?.sst ?? fallback.assinaturas?.sst ?? '',
    },
  };
}

export const ArptModal: React.FC<ArptModalProps> = ({
  ticket,
  isOpen,
  onClose,
  requiredNrs,
  onSaved,
}) => {
  const { currentUser } = useAuth();
  if (!isOpen) return null;
  const resetKey = `${ticket.id}:${ticket.arptDados?.atualizadoEm || 'new'}:${requiredNrs.join('|')}`;
  return (
    <ArptModalContent
      key={resetKey}
      ticket={ticket}
      onClose={onClose}
      requiredNrs={requiredNrs}
      onSaved={onSaved}
      actorNome={currentUser?.nome}
    />
  );
};

interface ArptModalContentProps {
  ticket: Ticket;
  onClose: () => void;
  requiredNrs: string[];
  onSaved?: (arpt: ArptData) => void;
  actorNome?: string;
}

const ArptModalContent: React.FC<ArptModalContentProps> = ({
  ticket,
  onClose,
  requiredNrs,
  onSaved,
  actorNome,
}) => {
  const [arpt, setArpt] = useState<ArptData>(() =>
    buildInitialArpt(ticket, requiredNrs, actorNome)
  );
  const [customNr, setCustomNr] = useState('');
  const [customRisk, setCustomRisk] = useState('');
  const [customEpi, setCustomEpi] = useState('');
  const [customMeasure, setCustomMeasure] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  // Tecla Esc fecha o modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSaving, onClose]);

  const handleApplyNrPresets = () => {
    const presets = getPresetsForNrs(arpt.nrsAplicaveis);
    setArpt((prev) => ({
      ...prev,
      riscosIdentificados: mergeUnique(prev.riscosIdentificados, presets.riscos),
      episObrigatorios: mergeUnique(prev.episObrigatorios, presets.epis),
      medidasPreventivas: mergeUnique(prev.medidasPreventivas, presets.medidas),
      bloqueiosEnergia: prev.bloqueiosEnergia?.trim()
        ? prev.bloqueiosEnergia
        : presets.bloqueios,
    }));
    setFeedback({
      type: 'success',
      text: 'Sugestões das NRs selecionadas aplicadas à ARPT.',
    });
  };

  const handleAddCustom = (
    rawValue: string,
    clear: () => void,
    field: 'nrsAplicaveis' | 'riscosIdentificados' | 'episObrigatorios' | 'medidasPreventivas'
  ) => {
    const value = rawValue.trim();
    if (!value) return;
    setArpt((prev) => ({
      ...prev,
      [field]: mergeUnique(prev[field], [value]),
    }));
    clear();
  };

  const handleSave = async (shouldPrint: boolean) => {
    if (!arpt.etapasTarefa.trim()) {
      setFeedback({ type: 'error', text: 'Descreva as etapas da tarefa antes de salvar.' });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    const payload: ArptData = {
      ...arpt,
      atualizadoEm: new Date().toISOString(),
    };

    try {
      await MaintenanceService.saveArptData(ticket.id, payload, true);
      onSaved?.(payload);
      if (shouldPrint) {
        printArptDocument(ticket, payload);
        void MaintenanceService.logOperationalEvent({
          acao: 'IMPRESSAO_ARPT',
          modulo: 'DOCUMENTOS',
          entidade: 'service_orders',
          entidadeId: ticket.id,
          entidadeLabel: ticket.numeroOS,
          serviceOrderId: ticket.id,
          severidade: 'INFO',
        });
      }
      setFeedback({
        type: 'success',
        text: shouldPrint
          ? 'ARPT salva e enviada para impressão A4!'
          : 'ARPT salva com sucesso!',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar ARPT.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const allNrChips = mergeUnique(ARPT_NR_OPTIONS, arpt.nrsAplicaveis);
  const allRiskChips = mergeUnique(ARPT_RISK_SUGGESTIONS, arpt.riscosIdentificados);
  const allEpiChips = mergeUnique(ARPT_EPI_SUGGESTIONS, arpt.episObrigatorios);
  const allMeasureChips = mergeUnique(ARPT_MEASURE_SUGGESTIONS, arpt.medidasPreventivas);

  const isSelected = (list: string[], value: string) =>
    list.some((item) => item.trim().toLowerCase() === value.trim().toLowerCase());

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arpt-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <header className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-[#b01020] to-[#8f0d1a] text-white shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-white/15 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="arpt-modal-title" className="text-base sm:text-lg font-bold leading-tight">
                ARPT — Análise de Risco e Permissão de Trabalho
              </h2>
              <p className="text-xs text-red-100 mt-0.5 truncate">
                O.S. <span className="font-semibold">{ticket.numeroOS}</span> •{' '}
                {ticket.ambiente.localNome}
                {ticket.equipamento?.nome ? ` • ${ticket.equipamento.nome}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-lg hover:bg-white/20 transition-colors shrink-0 disabled:opacity-50"
            aria-label="Fechar ARPT"
            title="Fechar (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Corpo com scroll */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium border ${
                feedback.type === 'error'
                  ? 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-200 dark:border-red-900'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-900'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Metadados */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Responsável pela Emissão
              </label>
              <input
                type="text"
                value={arpt.responsavelNome || ''}
                onChange={(e) => setArpt((p) => ({ ...p, responsavelNome: e.target.value }))}
                placeholder="Nome do responsável"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#b01020]/30 focus:border-[#b01020]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Data de Emissão
              </label>
              <input
                type="date"
                value={arpt.dataEmissao || ''}
                onChange={(e) => setArpt((p) => ({ ...p, dataEmissao: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#b01020]/30 focus:border-[#b01020]"
              />
            </div>
          </div>

          {/* NRs Aplicáveis */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4 bg-slate-50/70 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                NRs Aplicáveis ({arpt.nrsAplicaveis.length})
              </h3>
              <button
                type="button"
                onClick={handleApplyNrPresets}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#004B8D] text-white hover:bg-[#003a6e] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Aplicar sugestões das NRs
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {allNrChips.map((nr) => {
                const active = isSelected(arpt.nrsAplicaveis, nr);
                return (
                  <button
                    key={nr}
                    type="button"
                    onClick={() =>
                      setArpt((prev) => ({
                        ...prev,
                        nrsAplicaveis: toggleItem(prev.nrsAplicaveis, nr),
                      }))
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition-colors ${
                      active
                        ? 'bg-[#b01020] text-white border-[#b01020]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:border-[#b01020]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {nr}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customNr}
                onChange={(e) => setCustomNr(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustom(customNr, () => setCustomNr(''), 'nrsAplicaveis');
                  }
                }}
                placeholder="Adicionar outra NR (ex.: NR-20)"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#b01020]/30"
              />
              <button
                type="button"
                onClick={() => handleAddCustom(customNr, () => setCustomNr(''), 'nrsAplicaveis')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold hover:bg-slate-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </button>
            </div>
          </section>

          {/* Etapas da Tarefa */}
          <section>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
              Etapas da Tarefa *
            </label>
            <textarea
              rows={3}
              value={arpt.etapasTarefa}
              onChange={(e) => setArpt((p) => ({ ...p, etapasTarefa: e.target.value }))}
              placeholder="Descreva a sequência segura das etapas de execução..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#b01020]/30 focus:border-[#b01020]"
            />
          </section>

          {/* Riscos Identificados */}
          <ChipSelectorSection
            title="Riscos Identificados"
            accent="amber"
            chips={allRiskChips}
            selected={arpt.riscosIdentificados}
            onToggle={(item) =>
              setArpt((p) => ({
                ...p,
                riscosIdentificados: toggleItem(p.riscosIdentificados, item),
              }))
            }
            customValue={customRisk}
            onCustomChange={setCustomRisk}
            onAddCustom={() =>
              handleAddCustom(customRisk, () => setCustomRisk(''), 'riscosIdentificados')
            }
            placeholder="Adicionar risco identificado..."
          />

          {/* EPIs Obrigatórios */}
          <ChipSelectorSection
            title="EPIs Obrigatórios"
            accent="blue"
            chips={allEpiChips}
            selected={arpt.episObrigatorios}
            onToggle={(item) =>
              setArpt((p) => ({
                ...p,
                episObrigatorios: toggleItem(p.episObrigatorios, item),
              }))
            }
            customValue={customEpi}
            onCustomChange={setCustomEpi}
            onAddCustom={() =>
              handleAddCustom(customEpi, () => setCustomEpi(''), 'episObrigatorios')
            }
            placeholder="Adicionar EPI obrigatório..."
          />

          {/* Medidas Preventivas */}
          <ChipSelectorSection
            title="Medidas Preventivas e de Controle"
            accent="emerald"
            chips={allMeasureChips}
            selected={arpt.medidasPreventivas}
            onToggle={(item) =>
              setArpt((p) => ({
                ...p,
                medidasPreventivas: toggleItem(p.medidasPreventivas, item),
              }))
            }
            customValue={customMeasure}
            onCustomChange={setCustomMeasure}
            onAddCustom={() =>
              handleAddCustom(customMeasure, () => setCustomMeasure(''), 'medidasPreventivas')
            }
            placeholder="Adicionar medida preventiva..."
          />

          {/* Bloqueios de Energia / LOTO */}
          <section className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25 p-3.5">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 mb-1.5">
              <Lock className="w-3.5 h-3.5" />
              Bloqueios de Energia / LOTO
            </label>
            <textarea
              rows={2}
              value={arpt.bloqueiosEnergia || ''}
              onChange={(e) => setArpt((p) => ({ ...p, bloqueiosEnergia: e.target.value }))}
              placeholder="Descreva disjuntores, válvulas, cadeados e etiquetas de bloqueio LOTO..."
              className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </section>

          {/* Observações */}
          <section>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
              Observações / Plano de Emergência
            </label>
            <textarea
              rows={2}
              value={arpt.observacoes || ''}
              onChange={(e) => setArpt((p) => ({ ...p, observacoes: e.target.value }))}
              placeholder="Condições especiais, contatos de emergência, restrições..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#b01020]/30"
            />
          </section>

          {/* Nomes das Assinaturas */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-2.5">
              Nomes para Assinatura (Impresso A4)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Executante
                </label>
                <input
                  type="text"
                  value={arpt.assinaturas?.executor || ''}
                  onChange={(e) =>
                    setArpt((p) => ({
                      ...p,
                      assinaturas: { ...p.assinaturas, executor: e.target.value },
                    }))
                  }
                  placeholder="Nome do executante"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Supervisor / Reserva
                </label>
                <input
                  type="text"
                  value={arpt.assinaturas?.supervisor || ''}
                  onChange={(e) =>
                    setArpt((p) => ({
                      ...p,
                      assinaturas: { ...p.assinaturas, supervisor: e.target.value },
                    }))
                  }
                  placeholder="Nome do supervisor"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Técnico de Segurança / SST
                </label>
                <input
                  type="text"
                  value={arpt.assinaturas?.sst || ''}
                  onChange={(e) =>
                    setArpt((p) => ({
                      ...p,
                      assinaturas: { ...p.assinaturas, sst: e.target.value },
                    }))
                  }
                  placeholder="Nome do técnico SST"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Rodapé de ações */}
        <footer className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/95 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            Fechar
          </button>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#004B8D] text-white text-sm font-semibold hover:bg-[#003a6e] transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Salvando...' : 'Salvar ARPT'}
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#b01020] text-white text-sm font-semibold hover:bg-[#8f0d1a] transition-colors disabled:opacity-60"
            >
              <Printer className="w-4 h-4" />
              Salvar e Imprimir ARPT
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

interface ChipSelectorSectionProps {
  title: string;
  accent: 'amber' | 'blue' | 'emerald';
  chips: string[];
  selected: string[];
  onToggle: (item: string) => void;
  customValue: string;
  onCustomChange: (value: string) => void;
  onAddCustom: () => void;
  placeholder: string;
}

const ACCENT_STYLES = {
  amber: {
    active: 'bg-amber-600 text-white border-amber-600',
    hover: 'hover:border-amber-500',
  },
  blue: {
    active: 'bg-[#004B8D] text-white border-[#004B8D]',
    hover: 'hover:border-[#004B8D]',
  },
  emerald: {
    active: 'bg-emerald-600 text-white border-emerald-600',
    hover: 'hover:border-emerald-500',
  },
};

const ChipSelectorSection: React.FC<ChipSelectorSectionProps> = ({
  title,
  accent,
  chips,
  selected,
  onToggle,
  customValue,
  onCustomChange,
  onAddCustom,
  placeholder,
}) => {
  const styles = ACCENT_STYLES[accent];
  const isSelected = (item: string) =>
    selected.some((v) => v.trim().toLowerCase() === item.trim().toLowerCase());

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          {title} ({selected.length})
        </h3>
      </div>
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {chips.map((item) => {
          const active = isSelected(item);
          return (
            <button
              key={item}
              type="button"
              onClick={() => onToggle(item)}
              className={`inline-flex items-center gap-1 text-left px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                active
                  ? styles.active
                  : `bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 ${styles.hover}`
              }`}
            >
              {active && <Check className="w-3 h-3 shrink-0" />}
              <span>{item}</span>
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={customValue}
          onChange={(e) => onCustomChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAddCustom();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#b01020]/30"
        />
        <button
          type="button"
          onClick={onAddCustom}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold hover:bg-slate-700 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Adicionar
        </button>
      </div>
    </section>
  );
};
