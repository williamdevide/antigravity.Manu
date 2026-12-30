import React, { useMemo, useRef, useState } from 'react';
import {
  Users,
  Plus,
  Pencil,
  Search,
  X,
  ShieldAlert,
  Camera,
  Award,
  ShieldCheck,
  UserCheck,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import { Certification, RoleDefinition, UserProfile } from '../types';
import { DEFAULT_CERTIFICATIONS, MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';

interface UsersCrudProps {
  users: UserProfile[];
  roleDefinitions: RoleDefinition[];
  certifications?: Certification[];
}

type EditableRole = 'admin' | 'gestao' | 'supervisor' | 'auxiliar' | 'limpeza';
type UserSortKey = 'nome' | 'cargo' | 'role' | 'email' | 'nif' | 'ativo';

interface SelectedCertEntry {
  validade: string;
  numeroRegistro: string;
}

function getInitials(nome: string): string {
  const parts = String(nome || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isExpiredDate(validade?: string | null): boolean {
  if (!validade) return false;
  const normalized = String(validade).slice(0, 10);
  if (!normalized) return false;
  return normalized < getTodayLocalIso();
}

export const UsersCrud: React.FC<UsersCrudProps> = ({
  users,
  roleDefinitions,
  certifications,
}) => {
  const {
    currentUser,
    isAdmin,
    isGestao,
    isSupervisor,
    isEffectiveSupervisor,
    canManageUsers,
    refreshCurrentUser,
  } = useAuth();
  const [search, setSearch] = useState('');
  const [roleFiltro, setRoleFiltro] = useState('TODOS');
  const { sortState, toggleSort, sortItems } = useTableSort<UserSortKey>();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [nome, setNome] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [cargo, setCargo] = useState('');
  const [email, setEmail] = useState('');
  const [nif, setNif] = useState('');
  const [role, setRole] = useState<EditableRole>('auxiliar');
  const [setor, setSetor] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [password, setPassword] = useState('');
  const [ativo, setAtivo] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [podeAprovarEquipamento, setPodeAprovarEquipamento] = useState(false);
  const [supervisorReserva, setSupervisorReserva] = useState(false);
  const [selectedCerts, setSelectedCerts] = useState<Record<string, SelectedCertEntry>>({});
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const catalogCerts = useMemo(
    () => (certifications && certifications.length > 0 ? certifications : DEFAULT_CERTIFICATIONS),
    [certifications],
  );

  // Lista exibida no modal: todas as NRs ativas + qualquer NR já vinculada ao usuário em edição
  const modalCerts = useMemo(() => {
    const linkedIds = new Set(Object.keys(selectedCerts));
    return catalogCerts.filter((c) => c.ativo !== false || linkedIds.has(c.id));
  }, [catalogCerts, selectedCerts]);

  // Matriz estrita de cargos permitidos para criação/edição
  const allowedRoles: EditableRole[] = useMemo(() => {
    if (isAdmin) return ['admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza'];
    if (isGestao) return ['gestao', 'supervisor', 'auxiliar', 'limpeza'];
    if (isSupervisor) return ['supervisor', 'auxiliar', 'limpeza'];
    return [];
  }, [isAdmin, isGestao, isSupervisor]);

  const canEditUserCerts = isAdmin || isGestao || isEffectiveSupervisor;
  // Apenas admin pode alterar flags especiais de gestão (ninguém concede para si próprio, exceto admin)
  const canEditGestaoFlags = isAdmin;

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
        (u.username || '').toLowerCase().includes(q) ||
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
    setUsername('');
    setUsernameTouched(false);
    setCargo('');
    setEmail('');
    setNif('');
    setRole(allowedRoles.includes('auxiliar') ? 'auxiliar' : allowedRoles[0] || 'auxiliar');
    setSetor('Equipe de Manutenção');
    setEspecialidade('');
    setPassword('');
    setAtivo(true);
    setAvatarUrl('');
    setPodeAprovarEquipamento(false);
    setSupervisorReserva(false);
    setSelectedCerts({});
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (u: UserProfile) => {
    setEditing(u);
    setNome(u.nome);
    setUsername(u.username || '');
    setUsernameTouched(true);
    setCargo(u.cargo || '');
    setEmail(u.email);
    setNif(u.nif);
    setRole((u.role === 'solicitante' ? 'auxiliar' : u.role) as EditableRole);
    setSetor(u.setor || '');
    setEspecialidade(u.especialidade || '');
    setPassword('');
    setAtivo(u.ativo !== false);
    setAvatarUrl(u.avatarUrl || '');
    setPodeAprovarEquipamento(Boolean(u.podeAprovarEquipamento));
    setSupervisorReserva(Boolean(u.supervisorReserva));
    const initialCerts: Record<string, SelectedCertEntry> = {};
    (u.certifications || []).forEach((uc) => {
      if (uc.certificationId) {
        initialCerts[uc.certificationId] = {
          validade: uc.validade ? String(uc.validade).slice(0, 10) : '',
          numeroRegistro: uc.numeroRegistro || '',
        };
      }
    });
    setSelectedCerts(initialCerts);
    setErro(null);
    setModalOpen(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErro(null);
    setUploadingAvatar(true);
    try {
      const url = await MaintenanceService.uploadUserAvatar(file, editing?.uid || 'novo');
      setAvatarUrl(url);
    } catch (err: any) {
      setErro(err?.message || 'Erro ao enviar foto do usuário.');
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const toggleCert = (certId: string) => {
    if (!canEditUserCerts) return;
    setSelectedCerts((prev) => {
      const next = { ...prev };
      if (next[certId]) {
        delete next[certId];
      } else {
        next[certId] = { validade: '', numeroRegistro: '' };
      }
      return next;
    });
  };

  const updateCertField = (certId: string, field: keyof SelectedCertEntry, value: string) => {
    if (!canEditUserCerts) return;
    setSelectedCerts((prev) => ({
      ...prev,
      [certId]: {
        validade: prev[certId]?.validade || '',
        numeroRegistro: prev[certId]?.numeroRegistro || '',
        [field]: value,
      },
    }));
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
    if (!editing && username.trim().length < 2) {
      setErro('Informe um nome de usuário com pelo menos 2 caracteres.');
      return;
    }
    if (editing && password.trim().length > 0 && password.trim().length < 3) {
      setErro('A nova senha deve ter pelo menos 3 caracteres.');
      return;
    }

    const certsPayload = Object.entries(selectedCerts).map(([certificationId, entry]) => ({
      certificationId,
      validade: entry.validade.trim() || null,
      numeroRegistro: entry.numeroRegistro.trim() || null,
    }));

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
          avatarUrl: avatarUrl || '',
          ...(canEditGestaoFlags
            ? {
                podeAprovarEquipamento: role === 'gestao' ? podeAprovarEquipamento : false,
                supervisorReserva: role === 'gestao' ? supervisorReserva : false,
              }
            : {}),
        });

        if (canEditUserCerts) {
          await MaintenanceService.saveUserCertifications(editing.uid, certsPayload);
        }

        if (editing.uid === currentUser?.uid) {
          await refreshCurrentUser();
        }
      } else {
        await MaintenanceService.createTeamUser({
          nome,
          username,
          cargo,
          email,
          nif,
          role,
          setor,
          especialidade,
          password,
          avatarUrl: avatarUrl || undefined,
          podeAprovarEquipamento:
            canEditGestaoFlags && role === 'gestao' ? podeAprovarEquipamento : false,
          supervisorReserva: canEditGestaoFlags && role === 'gestao' ? supervisorReserva : false,
        });

        if (canEditUserCerts && certsPayload.length > 0) {
          const allProfiles = await MaintenanceService.listTeamProfiles(false);
          const created = allProfiles.find(
            (p) => p.email.trim().toLowerCase() === email.trim().toLowerCase(),
          );
          if (created?.uid) {
            await MaintenanceService.saveUserCertifications(created.uid, certsPayload);
          }
        }
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar usuário.');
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
          <span>Modo Meu Perfil: você pode editar apenas suas próprias informações, foto e senha.</span>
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
                const userCerts = u.certifications || [];
                const expiredCount = userCerts.filter((uc) => isExpiredDate(uc.validade)).length;
                return (
                  <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.nome}
                            className="w-8 h-8 rounded-full object-cover border border-[#d8d9e0] dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-full text-white text-[11px] font-extrabold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: def?.corHex || '#004B8D' }}
                          >
                            {getInitials(u.nome)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold flex items-center gap-1.5">
                            <span>{u.nome}</span>
                            {u.uid === currentUser?.uid && (
                              <span className="text-[10px] font-bold text-[#004B8D] dark:text-sky-400">
                                (você)
                              </span>
                            )}
                          </div>
                          {u.username && (
                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                              @{u.username}
                            </div>
                          )}
                          {userCerts.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#004B8D] dark:text-sky-300">
                                <Award className="w-3 h-3" />
                                {userCerts.length} NR(s)
                              </span>
                              {expiredCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-red-100 dark:bg-red-950/70 text-[#b01020] dark:text-red-300 text-[9px] font-extrabold uppercase">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  {expiredCount} vencida(s)
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#374151] dark:text-slate-300 whitespace-nowrap">
                      {u.cargo || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full text-white whitespace-nowrap"
                          style={{ backgroundColor: def?.corHex || '#475569' }}
                        >
                          {def?.displayName || u.role}
                        </span>
                        {u.role === 'gestao' && (u.podeAprovarEquipamento || u.supervisorReserva) && (
                          <div className="flex flex-wrap items-center gap-1">
                            {u.podeAprovarEquipamento && (
                              <span
                                title="Pode aprovar Manutenção / Contratação de Equipamentos"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[9px] font-bold whitespace-nowrap"
                              >
                                <ShieldCheck className="w-2.5 h-2.5" />
                                Aprova Equip.
                              </span>
                            )}
                            {u.supervisorReserva && (
                              <span
                                title="Supervisor Reserva (pode assumir fluxo de supervisão)"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-[9px] font-bold whitespace-nowrap"
                              >
                                <UserCheck className="w-2.5 h-2.5" />
                                Sup. Reserva
                              </span>
                            )}
                          </div>
                        )}
                      </div>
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
            className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="bg-[#004B8D] px-5 py-4 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 font-bold">
                <Users className="w-5 h-5" />
                <span>{editing ? 'Editar Usuário' : 'Novo Usuário da Equipe'}</span>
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

              {/* Avatar / Foto */}
              <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-[#d8d9e0] dark:border-slate-700">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={nome || 'Avatar'}
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#004B8D] shrink-0"
                  />
                ) : (
                  <div
                    className="w-16 h-16 rounded-full text-white text-lg font-extrabold flex items-center justify-center shrink-0 border-2 border-white dark:border-slate-700 shadow-xs"
                    style={{ backgroundColor: getRoleDef(role)?.corHex || '#004B8D' }}
                  >
                    {getInitials(nome || editing?.nome || 'U')}
                  </div>
                )}
                <div className="space-y-1.5 flex-1 min-w-[200px]">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Foto / Avatar do Usuário
                  </div>
                  <p className="text-[11px] text-[#4b5563] dark:text-slate-400">
                    Exibido na tabela de usuários e nos cards de O.S. designadas.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#004B8D] hover:bg-[#003a6d] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{uploadingAvatar ? 'Enviando...' : avatarUrl ? 'Trocar foto' : 'Enviar foto'}</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/30 text-[#b01020] dark:text-red-300 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Nome completo *</label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNome(val);
                      if (!editing && !usernameTouched) {
                        const slug = val
                          .normalize('NFD')
                          .replace(/[\u0300-\u036f]/g, '')
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '.')
                          .replace(/^\.+|\.+$/g, '');
                        setUsername(slug);
                      }
                    }}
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

              {!editing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  <div>
                    <label className="block text-xs font-bold mb-1">Nome de usuário *</label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => {
                        setUsernameTouched(true);
                        setUsername(e.target.value.toLowerCase().replace(/\s+/g, '.'));
                      }}
                      placeholder="Ex.: luis.andre"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      E-mail e nome de usuário são definitivos após o cadastro.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-500 dark:text-slate-400">
                        E-mail institucional (definitivo)
                      </label>
                      <input
                        type="email"
                        disabled
                        value={email}
                        className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-500 dark:text-slate-400">
                        Nome de usuário (definitivo)
                      </label>
                      <input
                        type="text"
                        disabled
                        value={username}
                        className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 font-mono text-xs cursor-not-allowed"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Definitivos após o cadastro — apenas a senha pode ser alterada como credencial de acesso.
                  </p>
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

              {/* Permissões especiais de Gestão */}
              {role === 'gestao' && (
                <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Permissões Especiais de Gestão</span>
                    </div>
                    {!canEditGestaoFlags && (
                      <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-full">
                        Somente Administrador pode alterar
                      </span>
                    )}
                  </div>

                  <label
                    className={`flex items-start gap-2.5 text-xs ${
                      canEditGestaoFlags ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canEditGestaoFlags}
                      checked={podeAprovarEquipamento}
                      onChange={(e) => setPodeAprovarEquipamento(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-700"
                    />
                    <span>
                      <strong className="block text-slate-900 dark:text-white">
                        Pode aprovar Manutenção / Contratação de Equipamentos
                      </strong>
                      <span className="text-[11px] text-[#4b5563] dark:text-slate-400">
                        Autoriza liberar O.S. de equipamentos para execução interna, cotação ou terceiro.
                      </span>
                    </span>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 text-xs ${
                      canEditGestaoFlags ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canEditGestaoFlags}
                      checked={supervisorReserva}
                      onChange={(e) => setSupervisorReserva(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-amber-600"
                    />
                    <span>
                      <strong className="block text-slate-900 dark:text-white">
                        Supervisor Reserva (pode assumir fluxo de supervisão)
                      </strong>
                      <span className="text-[11px] text-[#4b5563] dark:text-slate-400">
                        Permite realizar triagem, designar técnicos e homologar O.S. na ausência do Supervisor.
                      </span>
                    </span>
                  </label>
                </div>
              )}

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

              {/* Subcadastro interativo de NRs & Certificados */}
              <div className="border border-[#d8d9e0] dark:border-slate-700 rounded-xl p-3.5 space-y-2.5 bg-slate-50/50 dark:bg-slate-900/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-[#004B8D] dark:text-sky-300 flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>NRs &amp; Certificados do Profissional</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400">
                    {Object.keys(selectedCerts).length} selecionada(s)
                  </span>
                </div>

                {!canEditUserCerts && (
                  <p className="text-[11px] text-[#4b5563] dark:text-slate-400">
                    Visualização apenas. Somente Supervisor, Gestão ou Administrador podem atualizar certificações.
                  </p>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {modalCerts.map((cert) => {
                    const entry = selectedCerts[cert.id];
                    const checked = Boolean(entry);
                    const vencida = checked && isExpiredDate(entry?.validade);
                    return (
                      <div
                        key={cert.id}
                        className={`rounded-xl border p-2.5 transition-colors ${
                          vencida
                            ? 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30'
                            : checked
                            ? 'border-[#004B8D]/40 dark:border-sky-700 bg-white dark:bg-[#111827]'
                            : 'border-[#d8d9e0] dark:border-slate-800 bg-white/70 dark:bg-slate-900/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            className={`flex items-center gap-2 text-xs flex-1 min-w-[200px] ${
                              canEditUserCerts ? 'cursor-pointer' : 'cursor-default'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!canEditUserCerts}
                              checked={checked}
                              onChange={() => toggleCert(cert.id)}
                              className="w-4 h-4 accent-[#004B8D]"
                            />
                            <span className="font-mono font-extrabold text-[#004B8D] dark:text-sky-300">
                              {cert.codigo}
                            </span>
                            <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                              {cert.nome}
                            </span>
                          </label>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {cert.exigeArpt && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-[#b01020] dark:text-amber-300 text-[9px] font-extrabold uppercase">
                                ARPT
                              </span>
                            )}
                            {vencida && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#b01020] text-white text-[9px] font-extrabold uppercase">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                VENCIDA
                              </span>
                            )}
                          </div>
                        </div>

                        {checked && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 pl-6">
                            <div>
                              <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                                Validade (opcional)
                              </label>
                              <input
                                type="date"
                                disabled={!canEditUserCerts}
                                value={entry.validade}
                                onChange={(e) => updateCertField(cert.id, 'validade', e.target.value)}
                                className={`w-full px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-900 font-mono disabled:opacity-60 ${
                                  vencida
                                    ? 'border-[#b01020] text-[#b01020] dark:text-red-300'
                                    : 'border-[#d8d9e0] dark:border-slate-700'
                                }`}
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                                Nº de Registro (opcional)
                              </label>
                              <input
                                type="text"
                                disabled={!canEditUserCerts}
                                value={entry.numeroRegistro}
                                onChange={(e) =>
                                  updateCertField(cert.id, 'numeroRegistro', e.target.value)
                                }
                                placeholder="Ex: REG-2026-001"
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-60"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {editing && !isSelfOnly && (
                <label className="flex items-center gap-2 pt-1 cursor-pointer text-xs font-semibold">
                  <input type="checkbox" checked={ativo} onChange={() => setAtivo(!ativo)} />
                  <span>Usuário ativo no sistema</span>
                </label>
              )}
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
                disabled={saving || uploadingAvatar}
                className="px-5 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
