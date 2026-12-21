import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  Table,
  BarChart3,
  QrCode,
  Building2,
  Tags,
  Users,
  Settings,
  LogOut,
  X,
  Wrench,
} from 'lucide-react';
import { AppSection, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';

interface SidebarProps {
  currentSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  isOpen: boolean;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
  counts: {
    osAtivas: number;
    rooms: number;
    tags: number;
    users: number;
  };
}

const ROLE_LABELS: Record<Exclude<UserRole, 'solicitante'>, string> = {
  supervisor: 'Supervisor',
  auxiliar: 'Auxiliar',
  gestao: 'Gestão',
};

export const Sidebar: React.FC<SidebarProps> = ({
  currentSection,
  onSelectSection,
  isOpen,
  onCloseMobile,
  onOpenSettings,
  counts,
}) => {
  const { currentUser, currentRole, isDemoMode, switchRole, signOut } = useAuth();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCloseMobile]);

  const groups: Array<{
    title: string;
    items: Array<{ id: AppSection; label: string; Icon: any; badge?: number }>;
  }> = [
    {
      title: 'Operação',
      items: [
        { id: 'kanban', label: 'Quadro Kanban', Icon: LayoutDashboard, badge: counts.osAtivas },
        { id: 'tabela', label: 'Visão Tabela', Icon: Table },
      ],
    },
    {
      title: 'Análise',
      items: [{ id: 'indicadores', label: 'Indicadores & HHT', Icon: BarChart3 }],
    },
    {
      title: 'QR Codes',
      items: [{ id: 'qrcodes', label: 'Central de QR Codes', Icon: QrCode, badge: counts.rooms }],
    },
    {
      title: 'Cadastros',
      items: [
        { id: 'ambientes', label: 'Ambientes & Salas', Icon: Building2, badge: counts.rooms },
        { id: 'etiquetas', label: 'Grau de Necessidade', Icon: Tags, badge: counts.tags },
        { id: 'usuarios', label: 'Usuários', Icon: Users, badge: counts.users },
      ],
    },
  ];

  const handleSelect = (id: AppSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  return (
    <>
      {/* Overlay mobile */}
      {isOpen && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[1px] lg:hidden print:hidden"
        />
      )}

      <aside
        aria-label="Menu lateral do sistema"
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-30 h-screen bg-white dark:bg-[#0F172A] border-r border-[#d8d9e0] dark:border-slate-800 flex flex-col transition-all duration-200 ease-out print:hidden shrink-0 ${
          isOpen
            ? 'w-64 translate-x-0'
            : 'w-64 -translate-x-full lg:w-0 lg:translate-x-0 lg:overflow-hidden lg:border-r-0'
        }`}
      >
        {/* Cabeçalho da Sidebar */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#d8d9e0] dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#b01020] flex items-center justify-center text-white shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-base tracking-tight leading-none truncate">
                SIG<span className="text-[#b01020] dark:text-red-400">Manu</span>
                <span className="ml-1.5 text-[10px] font-mono font-bold text-[#4b5563] dark:text-slate-400">
                  v2.1
                </span>
              </div>
              <div className="text-[11px] text-[#4b5563] dark:text-slate-400 truncate mt-0.5">
                SENAI Ourinhos • 7.94
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar menu lateral"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navegação agrupada */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#4b5563] dark:text-slate-500">
                {group.title}
              </div>
              {group.items.map(({ id, label, Icon, badge }) => {
                const active = currentSection === id;
                return (
                  <button
                    type="button"
                    key={id}
                    onClick={() => handleSelect(id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer min-h-[40px] ${
                      active
                        ? 'bg-[#b01020] text-white shadow-xs'
                        : 'text-[#374151] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0f172a] dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    {typeof badge === 'number' && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-[#4b5563] dark:text-slate-400'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Alternador de perfil apenas em modo demo */}
          {isDemoMode && (
            <div className="pt-3 border-t border-[#d8d9e0] dark:border-slate-800 space-y-1.5">
              <div className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#4b5563] dark:text-slate-500">
                Simular Perfil
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['supervisor', 'auxiliar', 'gestao'] as const).map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => switchRole(r)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                      currentRole === r
                        ? 'bg-[#004B8D] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-[#374151] dark:text-slate-300'
                    }`}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>

        {/* Rodapé / Sistema */}
        <div className="p-3 border-t border-[#d8d9e0] dark:border-slate-800 space-y-2 shrink-0">
          <div className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700/70">
            <div className="text-xs font-bold truncate">{currentUser?.nome || 'Usuário'}</div>
            <div className="text-[11px] text-[#4b5563] dark:text-slate-400 flex items-center justify-between mt-0.5">
              <span className="capitalize font-semibold">{currentRole}</span>
              <span className="font-mono">NIF {currentUser?.nif || '-'}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Config</span>
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-[#b01020] dark:text-red-400 text-[11px] font-bold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
