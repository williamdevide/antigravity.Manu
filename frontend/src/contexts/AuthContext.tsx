import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { MaintenanceService } from '../services/maintenanceService';
import { UserProfile, UserRole } from '../types';

export const DEMO_OWNER_EMAIL = 'williamdevide@gmail.com';

interface AuthContextType {
  currentUser: UserProfile | null;
  currentRole: UserRole;
  isDemoMode: boolean;
  isLoadingAuth: boolean;
  switchRole: (role: UserRole) => void;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshCurrentUser: () => Promise<void>;
  isAdmin: boolean;
  isGestao: boolean;
  isSupervisor: boolean;
  isBackupSupervisor: boolean;
  isEffectiveSupervisor: boolean;
  canApproveEquipment: boolean;
  isAuxiliar: boolean;
  isLimpeza: boolean;
  canManageUsers: boolean;
  canManageEnvsAndTags: boolean;
  canManageDemoData: boolean;
  canTriage: boolean;
  canExecute: boolean;
  canViewAnalytics: boolean;
  canViewAudit: boolean;
}

const makeDemoAvatar = (initials: string, bg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="34" font-weight="700">${initials}</text></svg>`
  )}`;

const DEMO_USERS: Record<Exclude<UserRole, 'solicitante'>, UserProfile> = {
  admin: {
    uid: 'adm_01',
    nome: 'Administrador Demo',
    email: 'admin.exemplo@sp.senai.br',
    nif: '10000',
    role: 'admin',
    setor: 'Administração do Sistema',
    avatarUrl: makeDemoAvatar('AD', '#111827'),
    podeAprovarEquipamento: true,
    supervisorReserva: false,
  },
  gestao: {
    uid: 'gest_01',
    nome: 'Gestão Escolar',
    email: 'direcao.ourinhos@sp.senai.br',
    nif: '30001',
    role: 'gestao',
    setor: 'Direção / Coordenação',
    avatarUrl: makeDemoAvatar('GE', '#059669'),
    podeAprovarEquipamento: true,
    supervisorReserva: true,
  },
  supervisor: {
    uid: 'sup_01',
    nome: 'Supervisor de Manutenção',
    email: 'manutencao.ourinhos@sp.senai.br',
    nif: '10002',
    role: 'supervisor',
    setor: 'Supervisão de Manutenção',
    avatarUrl: makeDemoAvatar('SP', '#b01020'),
    podeAprovarEquipamento: false,
    supervisorReserva: false,
  },
  auxiliar: {
    uid: 'aux_01',
    nome: 'Oficial Manutenção A',
    cargo: 'Oficial de Manutenção',
    email: 'auxiliar.a@sp.senai.br',
    nif: '20001',
    role: 'auxiliar',
    setor: 'Equipe de Manutenção',
    avatarUrl: makeDemoAvatar('OA', '#004B8D'),
    podeAprovarEquipamento: false,
    supervisorReserva: false,
  },
  limpeza: {
    uid: 'limp_01',
    nome: 'Equipe Limpeza 01',
    email: 'limpeza.ourinhos@sp.senai.br',
    nif: '40001',
    role: 'limpeza',
    setor: 'Conservação e Limpeza',
    avatarUrl: makeDemoAvatar('LP', '#0891b2'),
    podeAprovarEquipamento: false,
    supervisorReserva: false,
  },
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoadingAuth, setIsLoadingAuth] = useState(isSupabaseConfigured);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    if (isSupabaseConfigured) return null;
    const saved = localStorage.getItem('sigmanu_v2_user');
    if (saved) {
      try {
        return JSON.parse(saved) as UserProfile;
      } catch {
        // ignora
      }
    }
    return DEMO_USERS.admin;
  });

  const loadProfile = async (userId: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data || data.ativo === false) {
      // Nunca concede role fallback quando o perfil está ausente ou inativo
      await supabase.auth.signOut().catch(() => {});
      setCurrentUser(null);
      setIsLoadingAuth(false);
      return;
    }

    setCurrentUser({
      uid: data.id,
      nome: data.nome,
      username: data.username || undefined,
      cargo: data.cargo || undefined,
      email: data.email,
      nif: data.nif,
      role: data.role as UserRole,
      setor: data.setor || undefined,
      especialidade: data.especialidade || undefined,
      avatarUrl: data.avatar_url || undefined,
      podeAprovarEquipamento: Boolean(data.pode_aprovar_equipamento),
      supervisorReserva: Boolean(data.supervisor_reserva),
      ativo: Boolean(data.ativo),
    });
    setIsLoadingAuth(false);
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        loadProfile(data.session.user.id);
      } else {
        setCurrentUser(null);
        setIsLoadingAuth(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadProfile(session.user.id);
      } else {
        setCurrentUser(null);
        setIsLoadingAuth(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Mantém o perfil logado sincronizado em tempo real (sem F5)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !currentUser?.uid) return;
    const userId = currentUser.uid;

    const rt = supabase
      .channel(`sigmanu_self_profile_${userId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` },
        () => loadProfile(userId)
      )
      .subscribe();

    const onLocalRefresh = () => loadProfile(userId);
    window.addEventListener('sigmanu:refresh:users', onLocalRefresh);

    return () => {
      supabase!.removeChannel(rt);
      window.removeEventListener('sigmanu:refresh:users', onLocalRefresh);
    };
  }, [currentUser?.uid]);

  useEffect(() => {
    if (!isSupabaseConfigured && currentUser) {
      localStorage.setItem('sigmanu_v2_user', JSON.stringify(currentUser));
    }
  }, [currentUser]);

  const switchRole = (role: UserRole) => {
    if (isSupabaseConfigured || role === 'solicitante') return;
    setCurrentUser(DEMO_USERS[role]);
  };

  const signIn = async (identifier: string, password: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      setCurrentUser(DEMO_USERS.admin);
      return {};
    }
    const clean = identifier.trim();
    if (!clean) return { error: 'Informe seu nome de usuário ou e-mail.' };

    let resolvedEmail = clean.toLowerCase();
    if (!clean.includes('@')) {
      const { data: resolved, error: resolveErr } = await supabase.rpc('resolve_login_email', {
        p_identifier: clean,
      });
      if (resolveErr) return { error: resolveErr.message };
      if (resolved?.status === 'ambiguous') {
        return {
          error:
            'Mais de um usuário encontrado com este nome. Entre usando seu nome de usuário completo ou e-mail.',
        };
      }
      if (resolved?.status !== 'ok' || !resolved?.email) {
        return { error: 'Usuário/e-mail ou senha inválidos.' };
      }
      resolvedEmail = String(resolved.email);
    }

    const { error } = await supabase.auth.signInWithPassword({ email: resolvedEmail, password });
    if (error) {
      const msg = /invalid login credentials/i.test(error.message)
        ? 'Usuário/e-mail ou senha inválidos.'
        : error.message;
      return { error: msg };
    }
    void MaintenanceService.logOperationalEvent({
      acao: 'LOGIN_SUCESSO',
      modulo: 'SEGURANCA',
      entidade: 'auth',
      entidadeLabel: resolvedEmail,
      severidade: 'INFO',
      detalhes: { via: clean.includes('@') ? 'email' : 'username' },
    });
    return {};
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await MaintenanceService.logOperationalEvent({
        acao: 'LOGOUT',
        modulo: 'SEGURANCA',
        entidade: 'auth',
        entidadeId: currentUser?.uid,
        entidadeLabel: currentUser?.email,
        severidade: 'INFO',
      }).catch(() => {});
      await supabase.auth.signOut();
      setCurrentUser(null);
    } else {
      setCurrentUser(DEMO_USERS.admin);
    }
  };

  const refreshCurrentUser = async () => {
    if (isSupabaseConfigured && supabase && currentUser?.uid) {
      await loadProfile(currentUser.uid);
    }
  };

  const currentRole: UserRole = currentUser?.role || 'solicitante';
  const isAdmin = currentRole === 'admin';
  const isGestao = currentRole === 'gestao';
  const isSupervisor = currentRole === 'supervisor';
  const isBackupSupervisor = isGestao && Boolean(currentUser?.supervisorReserva);
  const isEffectiveSupervisor = isSupervisor || isAdmin || isBackupSupervisor;
  const canApproveEquipment =
    isAdmin || (isGestao && Boolean(currentUser?.podeAprovarEquipamento));
  const isAuxiliar = currentRole === 'auxiliar';
  const isLimpeza = currentRole === 'limpeza';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentRole,
        isDemoMode: !isSupabaseConfigured,
        isLoadingAuth,
        switchRole,
        signIn,
        signOut,
        refreshCurrentUser,
        isAdmin,
        isGestao,
        isSupervisor,
        isBackupSupervisor,
        isEffectiveSupervisor,
        canApproveEquipment,
        isAuxiliar,
        isLimpeza,
        canManageUsers: isAdmin || isGestao || isSupervisor,
        canManageEnvsAndTags: isAdmin || isGestao || isEffectiveSupervisor,
        // Restringe controles de reset/seed de apresentação apenas ao admin autorizado
        canManageDemoData: Boolean(
          currentUser &&
            currentUser.role === 'admin' &&
            currentUser.email.trim().toLowerCase() === DEMO_OWNER_EMAIL
        ),
        canTriage: isEffectiveSupervisor,
        canExecute: isAdmin || isSupervisor || isAuxiliar,
        canViewAnalytics: isAdmin || isGestao || isSupervisor,
        canViewAudit: isAdmin || isGestao,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  return ctx;
};
