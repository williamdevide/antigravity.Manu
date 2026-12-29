import React, { useMemo, useState } from 'react';
import { Recycle, Plus, Pencil, Trash2, X, Power, AlertTriangle } from 'lucide-react';
import { WasteType } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortPillButton } from './SortableHeader';

interface WasteTypesCrudProps {
  wasteTypes: WasteType[];
}

type WasteSortKey = 'nome' | 'ordem' | 'perigoso' | 'ativo';

// Paleta industrial SENAI sem tons de roxo/violeta
const PRESET_COLORS = [
  '#b01020',
  '#b45309',
  '#9a3412',
  '#d97706',
  '#ca8a04',
  '#78350f',
  '#059669',
  '#0d9488',
  '#0284c7',
  '#004B8D',
  '#475569',
  '#334155',
];

export const WasteTypesCrud: React.FC<WasteTypesCrudProps> = ({ wasteTypes }) => {
  const { canManageEnvsAndTags: isSupervisor } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WasteType | null>(null);
  const [nome, setNome] = useState('');
  const [corHex, setCorHex] = useState('#0d9488');
  const [ordem, setOrdem] = useState<string>('10');
  const [perigoso, setPerigoso] = useState(false);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const { sortState, toggleSort, sortItems } = useTableSort<WasteSortKey>();

  const sortedWasteTypes = useMemo(
    () =>
      sortItems(wasteTypes, {
        nome: (w) => w.nome,
        ordem: (w) => w.ordem,
        perigoso: (w) => (w.perigoso ? 1 : 0),
        ativo: (w) => (w.ativo !== false ? 'Ativo' : 'Inativo'),
      }),
    [wasteTypes, sortItems],
  );

  const nextOrder = useMemo(() => {
    const maxOrdem = wasteTypes.reduce((max, item) => Math.max(max, Number(item.ordem) || 0), 0);
    return maxOrdem + 1;
  }, [wasteTypes]);

  const openCreate = () => {
    setEditing(null);
    setNome('');
    setCorHex('#0d9488');
    setOrdem(String(nextOrder));
    setPerigoso(false);
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (item: WasteType) => {
    setEditing(item);
    setNome(item.nome);
    setCorHex(item.corHex || '#0d9488');
    setOrdem(String(item.ordem ?? 10));
    setPerigoso(Boolean(item.perigoso));
    setErro(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    const trimmed = nome.trim();
    if (trimmed.length < 2) {
      setErro('Informe o nome do tipo de resíduo (mínimo 2 caracteres).');
      return;
    }

    const parsedOrdem = Number.parseInt(ordem, 10);
    const ordemFinal = Number.isNaN(parsedOrdem) ? nextOrder : Math.max(0, parsedOrdem);

    setSaving(true);
    try {
      if (editing) {
        await MaintenanceService.updateWasteType(editing.id, {
          nome: trimmed,
          corHex,
          ordem: ordemFinal,
          perigoso,
        });
      } else {
        await MaintenanceService.createWasteType({
          nome: trimmed,
          corHex,
          ordem: ordemFinal,
          perigoso,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar tipo de resíduo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: WasteType) => {
    if (!window.confirm(`Excluir o tipo de resíduo "${item.nome}"?`)) return;
    try {
      await MaintenanceService.deleteWasteType(item.id);
    } catch (err: any) {
      alert(err?.message || 'Não foi possível excluir o tipo de resíduo.');
    }
  };

  const handleToggleActive = async (item: WasteType) => {
    try {
      await MaintenanceService.updateWasteType(item.id, { ativo: item.ativo === false });
    } catch (err: any) {
      alert(err?.message || 'Não foi possível atualizar o status.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-sm sm:text-base">
            Tipos de Resíduos para Coleta
          </h2>
          <p className="text-xs text-[#4b5563] dark:text-slate-400">
            Configure nomes, cores, ordem de exibição e sinalização de periculosidade disponíveis no formulário QR Code e no Painel de Resíduos.
          </p>
        </div>
        {isSupervisor && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Tipo</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#4b5563] dark:text-slate-400 mr-1">Ordenar por:</span>
        <SortPillButton label="Nome" sortKey="nome" sortState={sortState} onToggle={toggleSort} />
        <SortPillButton label="Ordem" sortKey="ordem" sortState={sortState} onToggle={toggleSort} />
        <SortPillButton
          label="Periculosidade"
          sortKey="perigoso"
          sortState={sortState}
          onToggle={toggleSort}
        />
        <SortPillButton label="Status" sortKey="ativo" sortState={sortState} onToggle={toggleSort} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {sortedWasteTypes.length === 0 ? (
          <div className="col-span-full bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-[#4b5563] dark:text-slate-400">
            Nenhum tipo de resíduo cadastrado.
          </div>
        ) : (
          sortedWasteTypes.map((item) => (
            <div
              key={item.id}
              className={`bg-white dark:bg-[#111827] border rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                item.perigoso
                  ? 'border-[#b01020]/35 dark:border-red-900/70'
                  : 'border-[#d8d9e0] dark:border-slate-800'
              } ${item.ativo === false ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: item.corHex || '#0d9488' }}
                >
                  {item.perigoso ? (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Recycle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{item.nome}</span>
                </span>
                <span className="font-mono text-xs font-bold text-[#4b5563] dark:text-slate-400 whitespace-nowrap">
                  Ordem {item.ordem}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800 gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[#4b5563] dark:text-slate-400">
                  <span className="font-mono uppercase">{item.corHex}</span>
                  {item.perigoso && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/70 text-[#b01020] dark:text-red-300 text-[10px] font-bold">
                      <AlertTriangle className="w-3 h-3" />
                      Perigoso
                    </span>
                  )}
                  {item.ativo === false && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                      Inativo
                    </span>
                  )}
                </div>

                {isSupervisor && (
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Editar"
                      onClick={() => openEdit(item)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={item.ativo === false ? 'Ativar' : 'Desativar'}
                      onClick={() => handleToggleActive(item)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-[#d97706] cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Excluir"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-[#b01020] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="bg-[#0f172a] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Recycle className="w-5 h-5 text-teal-400" />
                <span>{editing ? 'Editar Tipo de Resíduo' : 'Novo Tipo de Resíduo'}</span>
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

              {/* Pré-visualização ao vivo */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#4b5563] dark:text-slate-400">
                  Pré-visualização:
                </span>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: corHex }}
                  >
                    {perigoso ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Recycle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{nome.trim() || 'Tipo de Resíduo'}</span>
                  </span>
                  {perigoso && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/70 text-[#b01020] dark:text-red-300 text-[10px] font-bold">
                      <AlertTriangle className="w-3 h-3" />
                      Perigoso
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Cobre, Cavaco de alumínio, Disco de corte..."
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold">Cor do Badge</label>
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

              <div>
                <label className="block text-xs font-bold mb-1">Ordem de exibição</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={ordem}
                  onChange={(e) => setOrdem(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer hover:border-[#b01020]/50 transition-colors">
                <input
                  type="checkbox"
                  checked={perigoso}
                  onChange={(e) => setPerigoso(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#b01020] cursor-pointer"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-bold flex items-center gap-1.5 text-[#b01020] dark:text-red-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Resíduo perigoso / contaminado</span>
                  </div>
                  <p className="text-[11px] text-[#4b5563] dark:text-slate-400 leading-snug">
                    Exibe alerta visual no formulário QR Code, nos cards e no Painel Executivo de Resíduos.
                  </p>
                </div>
              </label>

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
                  className="px-5 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : 'Salvar Tipo'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default WasteTypesCrud;
