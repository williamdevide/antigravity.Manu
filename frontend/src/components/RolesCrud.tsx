import React, { useMemo, useState } from 'react';
import { ShieldCheck, Pencil, Plus, X, Lock } from 'lucide-react';
import { RoleDefinition } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortPillButton } from './SortableHeader';

interface RolesCrudProps {
  roles: RoleDefinition[];
}

type RoleSortKey = 'displayName' | 'code' | 'hierarchyLevel';

const PRESETS = ['#111827', '#059669', '#b01020', '#004B8D', '#0891b2', '#7c3aed', '#ea580c', '#475569'];

export const RolesCrud: React.FC<RolesCrudProps> = ({ roles }) => {
  const { isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoleDefinition | null>(null);
  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [description, setDescription] = useState('');
  const [corHex, setCorHex] = useState('#004B8D');
  const [hierarchyLevel, setHierarchyLevel] = useState(40);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { sortState, toggleSort, sortItems } = useTableSort<RoleSortKey>();

  const sortedRoles = useMemo(
    () =>
      sortItems(roles, {
        displayName: (r) => r.displayName,
        code: (r) => r.code,
        hierarchyLevel: (r) => r.hierarchyLevel,
      }),
    [roles, sortItems],
  );

  if (!isAdmin) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-red-200 dark:border-red-900 rounded-2xl p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-[#b01020] mx-auto" />
        <h2 className="font-bold text-base">Acesso Restrito ao Administrador</h2>
        <p className="text-xs text-[#4b5563] dark:text-slate-400">
          Somente o perfil Administrador pode visualizar e editar os nomes e definições de cargos.
        </p>
      </div>
    );
  }

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setDisplayName('');
    setDescription('');
    setCorHex('#004B8D');
    setHierarchyLevel(30);
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (r: RoleDefinition) => {
    setEditing(r);
    setCode(r.code);
    setDisplayName(r.displayName);
    setDescription(r.description || '');
    setCorHex(r.corHex);
    setHierarchyLevel(r.hierarchyLevel);
    setErro(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setSaving(true);
    try {
      if (editing) {
        await MaintenanceService.updateRoleDefinition(editing.code, {
          displayName,
          description,
          corHex,
          hierarchyLevel,
        });
      } else {
        await MaintenanceService.createRoleDefinition({
          code,
          displayName,
          description,
          corHex,
          hierarchyLevel,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar cargo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-base">Níveis de Acesso do Sistema</h2>
          <p className="text-xs text-[#4b5563] dark:text-slate-400">
            Personalize o nome de exibição e a cor dos níveis (Admin, Gestão, Supervisor, Oficial, Limpeza).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Cargo</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#4b5563] dark:text-slate-400 mr-1">Ordenar por:</span>
        <SortPillButton label="Nome" sortKey="displayName" sortState={sortState} onToggle={toggleSort} />
        <SortPillButton label="Código" sortKey="code" sortState={sortState} onToggle={toggleSort} />
        <SortPillButton label="Nível" sortKey="hierarchyLevel" sortState={sortState} onToggle={toggleSort} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {sortedRoles.map((r) => (
          <div
            key={r.code}
            className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: r.corHex }}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {r.displayName}
                </span>
                <span className="font-mono text-[11px] text-[#4b5563] dark:text-slate-400">
                  {r.code}
                </span>
              </div>
              <p className="text-xs text-[#4b5563] dark:text-slate-400 leading-relaxed">
                {r.description || 'Sem descrição.'}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="font-mono text-[11px] text-[#4b5563] dark:text-slate-400">
                Nível {r.hierarchyLevel} {r.isSystem ? '• Sistema' : ''}
              </span>
              <button
                type="button"
                onClick={() => openEdit(r)}
                className="inline-flex items-center gap-1 font-bold text-[#004B8D] dark:text-sky-400 hover:underline cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>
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
            <div className="bg-[#111827] px-5 py-4 text-white flex items-center justify-between">
              <span className="font-bold">{editing ? `Editar Cargo (${editing.code})` : 'Novo Cargo'}</span>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs sm:text-sm">
              {erro && (
                <div className="p-2.5 rounded-lg bg-red-50 text-[#b01020] text-xs font-semibold">
                  {erro}
                </div>
              )}
              {!editing && (
                <div>
                  <label className="block text-xs font-bold mb-1">Código interno *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="ex: coordenacao"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">Nome de Exibição *</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold">Cor</label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESETS.map((hex) => (
                    <button
                      type="button"
                      key={hex}
                      onClick={() => setCorHex(hex)}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        corHex === hex ? 'border-[#0f172a] dark:border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={corHex}
                    onChange={(e) => setCorHex(e.target.value)}
                    className="w-8 h-6 rounded cursor-pointer"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#d8d9e0] dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#b01020] text-white text-xs font-bold cursor-pointer"
                >
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
