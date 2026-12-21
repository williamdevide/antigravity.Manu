import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: UserProfile | null;
  currentRole: UserRole;
  isDemoMode: boolean;
  isLoadingAuth: boolean;
  switchRole: (role: UserRole) => void;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  isSupervisor: boolean;
  isAuxiliar: boolean;
  isGestao: boolean;
  canTriage: boolean;
  canExecute: boolean;
  canViewAnalytics: boolean;
}

const DEMO_USERS: Record<Exclude<UserRole, 'solicitante'>, UserProfile> = {
  supervisor: {
    uid: 'sup_01',
    nome: 'Supervisor de Manutenção',
    email: 'manutencao.ourinhos@sp.senai.br',
    nif: '11001',
    role: 'supervisor',
    setor: 'Supervisão de Manutenção',
  },
  auxiliar: {
    uid: 'aux_01',
    nome: 'Auxiliar Manutenção A',
    email: 'auxiliar.a@sp.senai.br',
    nif: '90011',
    role: 'auxiliar',
    setor: 'Equipe de Manutenção',
  },
  gestao: {
    uid: 'gest_01',
    nome: 'Gestão Escolar',
    email: 'direcao.ourinhos@sp.senai.br',
    nif: '10001',
    role: 'gestao',
    setor: 'Direção / Coordenação',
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
        // ignora valor inválido
      }
    }
    return DEMO_USERS.supervisor;
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const loadProfile = async (userId: string, fallbackEmail?: string) => {
      const { data } = await supabase!
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (data) {
        setCurrentUser({
          uid: data.id,
          nome: data.nome,
          email: data.email,
          nif: data.nif,
          role: (data.role === 'admin' ? 'supervisor' : data.role) as UserRole,
          setor: data.setor || undefined,
          especialidade: data.especialidade || undefined,
        });
      } else {
        setCurrentUser({
          uid: userId,
          nome: fallbackEmail || 'Usuário SENAI',
          email: fallbackEmail || '',
          nif: '00000',
          role: 'gestao',
        });
      }
      setIsLoadingAuth(false);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        loadProfile(data.session.user.id, data.session.user.email);
      } else {
        setCurrentUser(null);
        setIsLoadingAuth(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadProfile(session.user.id, session.user.email);
      } else {
        setCurrentUser(null);
        setIsLoadingAuth(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured && currentUser) {
      localStorage.setItem('sigmanu_v2_user', JSON.stringify(currentUser));
    }
  }, [currentUser]);

  const switchRole = (role: UserRole) => {
    if (isSupabaseConfigured || role === 'solicitante') return;
    setCurrentUser(DEMO_USERS[role]);
  };

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      setCurrentUser(DEMO_USERS.supervisor);
      return {};
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
      setCurrentUser(null);
    } else {
      setCurrentUser(DEMO_USERS.supervisor);
    }
  };

  const currentRole: UserRole = currentUser?.role || 'solicitante';
  const isSupervisor = currentRole === 'supervisor';
  const isAuxiliar = currentRole === 'auxiliar';
  const isGestao = currentRole === 'gestao';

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
        isSupervisor,
        isAuxiliar,
        isGestao,
        canTriage: isSupervisor,
        canExecute: isAuxiliar || isSupervisor,
        canViewAnalytics: isSupervisor || isGestao,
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
