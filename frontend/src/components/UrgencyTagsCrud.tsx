import React, { useMemo, useState } from 'react';
import { Tags, Plus, Pencil, Trash2, X, Power, Clock } from 'lucide-react';
import { UrgencyTag } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortPillButton } from './SortableHeader';

interface UrgencyTagsCrudProps {
  tags: UrgencyTag[];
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

export const UrgencyTagsCrud: React.FC<UrgencyTagsCrudProps> = ({ tags }) => {
  const { canManageEnvsAndTags: isSupervisor } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UrgencyTag | null>(null);
  const [nome, setNome] = useState('');
  const [corHex, setCorHex] = useState('#b01020');
  const [nivel, setNivel] = useState(3);
  const [slaHoras, setSlaHoras] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { sortState, toggleSort, sortItems } = useTableSort<TagSortKey>();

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
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (tag: UrgencyTag) => {
    setEditing(tag);
    setNome(tag.nome);
    setCorHex(tag.corHex);
    setNivel(tag.nivel);
    setSlaHoras(tag.slaHoras ? String(tag.slaHoras) : '');
    setErro(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (nome.trim().length < 2) {
      setErro('Informe o nome da etiqueta.');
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
        });
      } else {
        await MaintenanceService.createUrgencyTag({
          nome: nome.trim(),
          corHex,
          nivel,
          slaHoras: sla,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar etiqueta.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tag: UrgencyTag) => {
    if (!window.confirm(`Excluir a etiqueta "${tag.nome}"?`)) return;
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
            Etiquetas de Grau de Necessidade
          </h2>
          <p className="text-xs text-[#4b5563] dark:text-slate-400">
            Configure nomes, cores, nível de prioridade (1–5) e SLA opcional usados na triagem pelo Supervisor.
          </p>
        </div>
        {isSupervisor && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Etiqueta</span>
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
        {sortedTags.map((tag) => (
          <div
            key={tag.id}
            className={`bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3 ${
              tag.ativo === false ? 'opacity-60' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: tag.corHex }}
              >
                <Tags className="w-3.5 h-3.5" />
                {tag.nome}
              </span>
              <span className="font-mono text-xs font-bold text-[#4b5563] dark:text-slate-400">
                Nível {tag.nivel}/5
              </span>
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
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="bg-[#0f172a] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Tags className="w-5 h-5 text-red-400" />
                <span>{editing ? 'Editar Etiqueta' : 'Nova Etiqueta de Necessidade'}</span>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm">
              {erro && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-[#b01020] dark:text-red-300 text-xs font-semibold">
                  {erro}
                </div>
              )}

              {/* Preview */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400">
                  Pré-visualização:
                </span>
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: corHex }}
                >
                  <Tags className="w-3.5 h-3.5" />
                  {nome.trim() || 'Nome da Etiqueta'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Risco Elétrico, Prioridade Máxima..."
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

              <div className="flex justify-end gap-2 pt-3 border-t border-[#d8d9e0] dark:border-slate-800">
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
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
