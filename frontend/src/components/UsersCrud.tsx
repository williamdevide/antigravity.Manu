import React, { useMemo, useState } from 'react';
import { Users, Plus, Pencil, Search, X, ShieldAlert } from 'lucide-react';
import { RoleDefinition, UserProfile } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';

interface UsersCrudProps {
  users: UserProfile[];
  roleDefinitions: RoleDefinition[];
}

type EditableRole = 'admin' | 'gestao' | 'supervisor' | 'auxiliar' | 'limpeza';
type UserSortKey = 'nome' | 'cargo' | 'role' | 'email' | 'nif' | 'ativo';

export const UsersCrud: React.FC<UsersCrudProps> = ({ users, roleDefinitions }) => {
  const { currentUser, isAdmin, isGestao, isSupervisor, canManageUsers, refreshCurrentUser } = useAuth();
  const [search, setSearch] = useState('');
  const [roleFiltro, setRoleFiltro] = useState('TODOS');
  const { sortState, toggleSort, sortItems } = useTableSort<UserSortKey>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('');
  const [email, setEmail] = useState('');
  const [nif, setNif] = useState('');
  const [role, setRole] = useState<EditableRole>('auxiliar');
  const [setor, setSetor] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [password, setPassword] = useState('');
  const [ativo, setAtivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Matriz estrita de cargos permitidos para criação/edição
  const allowedRoles: EditableRole[] = useMemo(() => {
    if (isAdmin) return ['admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza'];
    if (isGestao) return ['gestao', 'supervisor', 'auxiliar', 'limpeza'];
    if (isSupervisor) return ['supervisor', 'auxiliar', 'limpeza'];
    return [];
  }, [isAdmin, isGestao, isSupervisor]);

  const getRoleDef = (code: string) => roleDefinitions.find((r) => r.code === code);

  const canEditUser = (target: UserProfile) => {
    if (target.uid === currentUser?.uid) return true;
    if (isAdmin) return true;
    if (isGestao) return target.role !== 'admin';
    if (isSupervisor) return !['admin', 'gestao'].includes(target.role);
    return false;
  };

  // Filtra visibilidade conforme hierarquia (admin fica oculto para outros cargos)
  const visibleUsers = useMemo(() => {
    return users.filter((u) => {
      if (isAdmin) return true;
      if (isGestao) return u.role !== 'admin';
      if (isSupervisor) return !['admin', 'gestao'].includes(u.role);
      return u.uid === currentUser?.uid;
    });
  }, [users, isAdmin, isGestao, isSupervisor, currentUser?.uid]);

  const filtrados = useMemo(() => {
    const q = search.toLowerCase();
    return visibleUsers.filter((u) => {
      const okQ =
        !q ||
        u.nome.toLowerCase().includes(q) ||
        (u.cargo || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.nif.toLowerCase().includes(q);
      const okRole = roleFiltro === 'TODOS' || u.role === roleFiltro;
      return okQ && okRole;
    });
  }, [visibleUsers, search, roleFiltro]);

  const sortedUsers = useMemo(
    () =>
      sortItems(filtrados, {
        nome: (u) => u.nome,
        cargo: (u) => u.cargo || '',
        role: (u) => roleDefinitions.find((r) => r.code === u.role)?.displayName || u.role,
        email: (u) => u.email,
        nif: (u) => u.nif,
        ativo: (u) => (u.ativo !== false ? 'Ativo' : 'Inativo'),
      }),
    [filtrados, roleDefinitions, sortItems],
  );

  const openCreate = () => {
    setEditing(null);
    setNome('');
    setCargo('');
    setEmail('');
    setNif('');
    setRole(allowedRoles.includes('auxiliar') ? 'auxiliar' : allowedRoles[0] || 'auxiliar');
    setSetor('Equipe de Manutenção');
    setEspecialidade('');
    setPassword('');
    setAtivo(true);
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (u: UserProfile) => {
    setEditing(u);
    setNome(u.nome);
    setCargo(u.cargo || '');
    setEmail(u.email);
    setNif(u.nif);
    setRole((u.role === 'solicitante' ? 'auxiliar' : u.role) as EditableRole);
    setSetor(u.setor || '');
    setEspecialidade(u.especialidade || '');
    setPassword('');
    setAtivo(u.ativo !== false);
    setErro(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (nome.trim().length < 2 || nif.trim().length < 2) {
      setErro('Informe Nome completo e NIF.');
      return;
    }
    if (!editing && (!email.includes('@') || password.length < 3)) {
      setErro('Informe um e-mail válido e senha inicial com pelo menos 3 caracteres.');
      return;
    }
    if (editing && password.trim().length > 0 && password.trim().length < 3) {
      setErro('A nova senha deve ter pelo menos 3 caracteres.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await MaintenanceService.updateTeamUser(editing.uid, {
          nome,
          cargo,
          nif,
          role,
          setor,
          especialidade,
          ativo,
          newPassword: password.trim() || undefined,
        });
        if (editing.uid === currentUser?.uid) {
          await refreshCurrentUser();
        }
      } else {
        await MaintenanceService.createTeamUser({
          nome,
          cargo,
          email,
          nif,
          role,
          setor,
          especialidade,
          password,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar usuário.');
    } finally {
      setSaving(false);
    }
  };

  const isSelfOnly = !canManageUsers;

  return (
    <div className="space-y-4">
      {isSelfOnly && (
        <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-300 font-semibold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Modo Meu Perfil: você pode editar apenas suas próprias informações e senha.</span>
        </div>
      )}

      {!isSelfOnly && (
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, e-mail ou NIF..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#b01020]"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <select
              value={roleFiltro}
              onChange={(e) => setRoleFiltro(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
            >
              <option value="TODOS">Todos os Níveis</option>
              {allowedRoles.map((r) => (
                <option key={r} value={r}>
                  {getRoleDef(r)?.displayName || r}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Usuário</span>
            </button>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[#374151] dark:text-slate-300 font-bold uppercase text-[11px] border-b border-[#d8d9e0] dark:border-slate-800">
              <tr>
                <SortableHeader label="Nome" sortKey="nome" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="Cargo" sortKey="cargo" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="Nível de Acesso" sortKey="role" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="E-mail" sortKey="email" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="NIF" sortKey="nif" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="Status" sortKey="ativo" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedUsers.map((u) => {
                const def = getRoleDef(u.role);
                return (
                  <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold whitespace-nowrap">
                      {u.nome}
                      {u.uid === currentUser?.uid && (
                        <span className="ml-1.5 text-[10px] font-bold text-[#004B8D] dark:text-sky-400">
                          (você)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#374151] dark:text-slate-300 whitespace-nowrap">
                      {u.cargo || '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: def?.corHex || '#475569' }}
                      >
                        {def?.displayName || u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#374151] dark:text-slate-300">{u.email}</td>
                    <td className="py-3 px-4 font-mono text-xs">{u.nif}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          u.ativo !== false
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {u.ativo !== false ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canEditUser(u) && (
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#004B8D] dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="bg-[#004B8D] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Users className="w-5 h-5" />
                <span>{editing ? 'Editar Usuário' : 'Novo Usuário da Equipe'}</span>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs sm:text-sm">
              {erro && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-[#b01020] dark:text-red-300 text-xs font-semibold">
                  {erro}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Nome completo *</label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">NIF *</label>
                  <input
                    type="text"
                    required
                    value={nif}
                    onChange={(e) => setNif(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>

              {!editing && (
                <div>
                  <label className="block text-xs font-bold mb-1">E-mail institucional *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@sp.senai.br"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Cargo (identificação)</label>
                  <input
                    type="text"
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    placeholder="Ex: Coordenador, Empresas, Oficial..."
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Nível de Acesso *</label>
                  <select
                    disabled={isSelfOnly}
                    value={role}
                    onChange={(e) => setRole(e.target.value as EditableRole)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-bold disabled:opacity-60"
                  >
                    {(isSelfOnly ? [role] : allowedRoles).map((r) => (
                      <option key={r} value={r}>
                        {getRoleDef(r)?.displayName || r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {editing ? 'Nova senha (opcional)' : 'Senha inicial * (mín. 3)'}
                </label>
                <input
                  type="password"
                  required={!editing}
                  minLength={editing ? undefined : 3}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={editing ? 'Em branco para manter' : 'Ex: 123'}
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Setor</label>
                  <input
                    type="text"
                    value={setor}
                    onChange={(e) => setSetor(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Especialidade</label>
                  <input
                    type="text"
                    value={especialidade}
                    onChange={(e) => setEspecialidade(e.target.value)}
                    placeholder="Ex: Elétrica, Limpeza..."
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {editing && !isSelfOnly && (
                <label className="flex items-center gap-2 pt-1 cursor-pointer text-xs font-semibold">
                  <input type="checkbox" checked={ativo} onChange={() => setAtivo(!ativo)} />
                  <span>Usuário ativo no sistema</span>
                </label>
              )}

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
