import React, { useMemo, useState } from 'react';
import { Tags, Plus, Pencil, Trash2, X, Power, Clock, ShieldAlert, Award } from 'lucide-react';
import { Certification, UrgencyTag } from '../types';
import { DEFAULT_CERTIFICATIONS, MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortPillButton } from './SortableHeader';

interface UrgencyTagsCrudProps {
  tags: UrgencyTag[];
  certifications?: Certification[];
}

type TagSortKey = 'nome' | 'nivel' | 'slaHoras' | 'ativo';

const PRESET_COLORS = [
  '#b01020',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#65a30d',
  '#059669',
  '#0891b2',
  '#004B8D',
  '#4f46e5',
  '#475569',
];

export const UrgencyTagsCrud: React.FC<UrgencyTagsCrudProps> = ({ tags, certifications }) => {
  const { canManageEnvsAndTags: isSupervisor } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UrgencyTag | null>(null);
  const [nome, setNome] = useState('');
  const [corHex, setCorHex] = useState('#b01020');
  const [nivel, setNivel] = useState(3);
  const [slaHoras, setSlaHoras] = useState<string>('');
  const [exigeArpt, setExigeArpt] = useState(false);
  const [requiredCertificationIds, setRequiredCertificationIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { sortState, toggleSort, sortItems } = useTableSort<TagSortKey>();

  const catalogCerts = useMemo(
    () => (certifications && certifications.length > 0 ? certifications : DEFAULT_CERTIFICATIONS),
    [certifications],
  );

  const certById = useMemo(
    () => new Map<string, Certification>(catalogCerts.map((c) => [c.id, c])),
    [catalogCerts],
  );

  const modalCerts = useMemo(() => {
    const selectedSet = new Set(requiredCertificationIds);
    return catalogCerts.filter((c) => c.ativo !== false || selectedSet.has(c.id));
  }, [catalogCerts, requiredCertificationIds]);

  const sortedTags = useMemo(
    () =>
      sortItems(tags, {
        nome: (t) => t.nome,
        nivel: (t) => t.nivel,
        slaHoras: (t) => t.slaHoras ?? null,
        ativo: (t) => (t.ativo !== false ? 'Ativo' : 'Inativo'),
      }),
    [tags, sortItems],
  );

  const openCreate = () => {
    setEditing(null);
    setNome('');
    setCorHex('#b01020');
    setNivel(3);
    setSlaHoras('24');
    setExigeArpt(false);
    setRequiredCertificationIds([]);
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (tag: UrgencyTag) => {
    setEditing(tag);
    setNome(tag.nome);
    setCorHex(tag.corHex);
    setNivel(tag.nivel);
    setSlaHoras(tag.slaHoras ? String(tag.slaHoras) : '');
    setExigeArpt(Boolean(tag.exigeArpt));
    setRequiredCertificationIds(Array.isArray(tag.requiredCertificationIds) ? [...tag.requiredCertificationIds] : []);
    setErro(null);
    setModalOpen(true);
  };

  const toggleCertification = (certId: string) => {
    setRequiredCertificationIds((prev) =>
      prev.includes(certId) ? prev.filter((id) => id !== certId) : [...prev, certId],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (nome.trim().length < 2) {
      setErro('Informe o nome da etiqueta de classificação.');
      return;
    }

    setSaving(true);
    try {
      const sla = slaHoras.trim() ? Number(slaHoras) : null;
      if (editing) {
        await MaintenanceService.updateUrgencyTag(editing.id, {
          nome: nome.trim(),
          corHex,
          nivel,
          slaHoras: sla,
          exigeArpt,
          requiredCertificationIds,
        });
      } else {
        await MaintenanceService.createUrgencyTag({
          nome: nome.trim(),
          corHex,
          nivel,
          slaHoras: sla,
          exigeArpt,
          requiredCertificationIds,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar etiqueta de classificação.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tag: UrgencyTag) => {
    if (!window.confirm(`Excluir a etiqueta de classificação "${tag.nome}"?`)) return;
    try {
      await MaintenanceService.deleteUrgencyTag(tag.id);
    } catch (err: any) {
      alert(err.message || 'Não foi possível excluir.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-sm sm:text-base">
            Etiquetas de Classificação
          </h2>
          <p className="text-xs text-[#4b5563] dark:text-slate-400">
            Configure nomes, cores, nível de prioridade (1–5), SLA, exigência de ARPT e NRs obrigatórias usados na triagem pelo Supervisor.
          </p>
        </div>
        {isSupervisor && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Etiqueta de Classificação</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#4b5563] dark:text-slate-400 mr-1">Ordenar por:</span>
        <SortPillButton label="Nome" sortKey="nome" sortState={sortState} onToggle={toggleSort} />
        <SortPillButton label="Nível" sortKey="nivel" sortState={sortState} onToggle={toggleSort} />
        <SortPillButton label="SLA" sortKey="slaHoras" sortState={sortState} onToggle={toggleSort} />
        <SortPillButton label="Status" sortKey="ativo" sortState={sortState} onToggle={toggleSort} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {sortedTags.map((tag) => {
          const reqIds = tag.requiredCertificationIds || [];
          return (
            <div
              key={tag.id}
              className={`bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                tag.ativo === false ? 'opacity-60' : ''
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: tag.corHex }}
                  >
                    <Tags className="w-3.5 h-3.5 shrink-0" />
                    <span>{tag.nome}</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-[#4b5563] dark:text-slate-400 whitespace-nowrap">
                    Nível {tag.nivel}/5
                  </span>
                </div>

                {(tag.exigeArpt || reqIds.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {tag.exigeArpt && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-[#b01020] dark:text-amber-300 text-[10px] font-extrabold uppercase">
                        <ShieldAlert className="w-3 h-3 shrink-0" />
                        ARPT
                      </span>
                    )}
                    {reqIds.map((cid) => {
                      const cert = certById.get(cid);
                      return (
                        <span
                          key={cid}
                          title={cert ? `${cert.codigo} — ${cert.nome}` : cid}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#004B8D]/10 dark:bg-sky-950/60 border border-[#004B8D]/25 dark:border-sky-800 text-[#004B8D] dark:text-sky-300 font-mono text-[10px] font-bold"
                        >
                          <Award className="w-2.5 h-2.5 shrink-0" />
                          {cert?.codigo || cid}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3 text-[#4b5563] dark:text-slate-400">
                  <span className="font-mono uppercase">{tag.corHex}</span>
                  {tag.slaHoras ? (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      SLA {tag.slaHoras}h
                    </span>
                  ) : (
                    <span>Sem SLA</span>
                  )}
                </div>

                {isSupervisor && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      title="Editar"
                      onClick={() => openEdit(tag)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={tag.ativo === false ? 'Ativar' : 'Desativar'}
                      onClick={() =>
                        MaintenanceService.updateUrgencyTag(tag.id, { ativo: tag.ativo === false })
                      }
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Excluir"
                      onClick={() => handleDelete(tag)}
                      className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-[#b01020] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="bg-[#0f172a] px-5 py-4 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 font-bold">
                <Tags className="w-5 h-5 text-red-400" />
                <span>
                  {editing
                    ? 'Editar Etiqueta de Classificação'
                    : 'Nova Etiqueta de Classificação'}
                </span>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm overflow-y-auto flex-1">
              {erro && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-[#b01020] dark:text-red-300 text-xs font-semibold">
                  {erro}
                </div>
              )}

              {/* Preview */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400">
                  Pré-visualização:
                </span>
                <div className="flex flex-wrap items-center gap-1.5 justify-end">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: corHex }}
                  >
                    <Tags className="w-3.5 h-3.5" />
                    {nome.trim() || 'Nome da Etiqueta'}
                  </span>
                  {exigeArpt && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-[#b01020] dark:text-amber-300 text-[10px] font-extrabold uppercase">
                      <ShieldAlert className="w-3 h-3" />
                      ARPT
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Risco Elétrico, Trabalho em Altura..."
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold">Cor da Etiqueta</label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      type="button"
                      key={hex}
                      onClick={() => setCorHex(hex)}
                      aria-label={`Selecionar cor ${hex}`}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                        corHex.toLowerCase() === hex.toLowerCase()
                          ? 'scale-110 border-[#0f172a] dark:border-white'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={corHex}
                    onChange={(e) => setCorHex(e.target.value)}
                    aria-label="Cor personalizada"
                    className="w-9 h-7 rounded cursor-pointer border border-[#d8d9e0]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Nível (1 a 5)</label>
                  <select
                    value={nivel}
                    onChange={(e) => setNivel(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value={1}>1 — Baixo</option>
                    <option value={2}>2 — Normal</option>
                    <option value={3}>3 — Moderado</option>
                    <option value={4}>4 — Alto</option>
                    <option value={5}>5 — Crítico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">SLA (horas, opcional)</label>
                  <input
                    type="number"
                    min="1"
                    value={slaHoras}
                    onChange={(e) => setSlaHoras(e.target.value)}
                    placeholder="Ex: 24"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>

              {/* Toggle Exige ARPT */}
              <label
                className={`flex items-start justify-between gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                  exigeArpt
                    ? 'border-[#b01020]/60 bg-amber-50 dark:bg-amber-950/35 dark:border-amber-600/70'
                    : 'border-[#d8d9e0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-amber-400'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold flex items-center gap-1.5 text-[#b01020] dark:text-amber-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Exige ARPT</span>
                  </div>
                  <p className="text-[11px] text-[#4b5563] dark:text-slate-400 leading-snug">
                    Exige Análise de Risco para Permissão de Trabalho nas O.S. classificadas com esta etiqueta.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={exigeArpt}
                  onChange={(e) => setExigeArpt(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#b01020] shrink-0 cursor-pointer"
                />
              </label>

              {/* Multi-select de NRs & Certificados obrigatórios */}
              <div className="space-y-2 border border-[#d8d9e0] dark:border-slate-700 rounded-xl p-3 bg-slate-50/50 dark:bg-slate-900/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#004B8D] dark:text-sky-300 flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>NRs &amp; Certificados Obrigatórios</span>
                  </span>
                  <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400">
                    {requiredCertificationIds.length} selecionada(s)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {modalCerts.map((cert) => {
                    const selected = requiredCertificationIds.includes(cert.id);
                    return (
                      <button
                        key={cert.id}
                        type="button"
                        aria-pressed={selected}
                        title={cert.nome}
                        onClick={() => toggleCertification(cert.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#004B8D] border-[#004B8D] text-white'
                            : 'bg-white dark:bg-slate-900 border-[#d8d9e0] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#004B8D]/60'
                        }`}
                      >
                        <Award className="w-3 h-3 shrink-0" />
                        <span className="font-mono">{cert.codigo}</span>
                        {cert.exigeArpt && (
                          <span
                            className={`text-[9px] font-extrabold px-1 rounded ${
                              selected
                                ? 'bg-amber-300 text-slate-900'
                                : 'bg-amber-100 dark:bg-amber-950/70 text-[#b01020] dark:text-amber-300'
                            }`}
                          >
                            ARPT
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-[#d8d9e0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 shrink-0">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Salvar Etiqueta'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default UrgencyTagsCrud;
