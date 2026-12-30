import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Table,
  Calendar,
  Smartphone,
  BarChart3,
  FileCheck2,
  Sparkles,
  QrCode,
  Building2,
  Tags,
  Award,
  CalendarClock,
  Users,
  ShieldCheck,
  Settings,
  KeyRound,
  LogOut,
  X,
  ChevronDown,
  PlusCircle,
  Download,
  Wrench,
  FolderCog,
  Recycle,
  Database,
  Trash2,
  ScrollText,
} from 'lucide-react';
import { AppSection, RoleDefinition } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { MamutLogo } from './MamutLogo';

interface SidebarProps {
  currentSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenNewOS: () => void;
  isOpen: boolean;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
  onOpenChangePassword?: () => void;
  onOpenDemoAction?: (mode: 'reset' | 'seed') => void;
  roleDefinitions: RoleDefinition[];
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  counts: {
    osAtivas: number;
    minhasOs: number;
    conferencia: number;
    rooms: number;
    tags: number;
    users: number;
    limpezasAtivas: number;
    residuosAbertos?: number;
    wasteTypes?: number;
    certifications?: number;
  };
}

interface MenuItem {
  id: string;
  section?: AppSection;
  label: string;
  Icon: any;
  badge?: number;
  show: boolean;
  onClick?: () => void;
}

interface MenuArea {
  id: string;
  title: string;
  Icon: any;
  items: MenuItem[];
}

const EXPANDED_KEY = 'sigmanut_sidebar_areas';

export const Sidebar: React.FC<SidebarProps> = ({
  currentSection,
  onSelectSection,
  onOpenNewOS,
  isOpen,
  onCloseMobile,
  onOpenSettings,
  onOpenChangePassword,
  onOpenDemoAction,
  roleDefinitions,
  canInstallPwa = false,
  onInstallPwa,
  counts,
}) => {
  const {
    currentUser,
    currentRole,
    isAdmin,
    isLimpeza,
    isAuxiliar,
    isBackupSupervisor,
    canApproveEquipment,
    canViewAnalytics,
    canViewAudit,
    canManageDemoData,
    signOut,
  } = useAuth();

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(EXPANDED_KEY);
        if (saved) return JSON.parse(saved);
      } catch {
        // ignora
      }
    }
    return {
      manutencao: true,
      limpeza: true,
      relatorios: false,
      qrcodes: false,
      cadastros: false,
    };
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCloseMobile]);

  const areas: MenuArea[] = [
    {
      id: 'manutencao',
      title: 'Manutenção',
      Icon: Wrench,
      items: [
        {
          id: 'minhas_os',
          section: 'minhas_os',
          label: 'Minhas O.S. (Direto)',
          Icon: Smartphone,
          badge: counts.minhasOs,
          show: isAuxiliar || isAdmin || canViewAnalytics,
        },
        {
          id: 'kanban',
          section: 'kanban',
          label: 'Quadro Kanban',
          Icon: LayoutDashboard,
          badge: counts.osAtivas,
          show: !isLimpeza,
        },
        {
          id: 'tabela',
          section: 'tabela',
          label: 'Visão Tabela',
          Icon: Table,
          show: !isLimpeza,
        },
        {
          id: 'calendario',
          section: 'calendario',
          label: 'Agenda / Calendário CRM',
          Icon: Calendar,
          show: !isLimpeza,
        },
        {
          id: 'abrir_os',
          label: 'Abrir Nova O.S.',
          Icon: PlusCircle,
          show: true,
          onClick: () => {
            onOpenNewOS();
            onCloseMobile();
          },
        },
      ],
    },
    {
      id: 'limpeza',
      title: 'Limpeza',
      Icon: Sparkles,
      items: [
        {
          id: 'limpeza_painel',
          section: 'limpeza_painel',
          label: 'Atendimento de Limpeza',
          Icon: Sparkles,
          badge: counts.limpezasAtivas,
          show: isLimpeza || isAdmin,
        },
      ],
    },
    {
      id: 'relatorios',
      title: 'Relatórios & BI',
      Icon: BarChart3,
      items: [
        {
          id: 'conferencia',
          section: 'conferencia',
          label: 'Conferência de Serviços',
          Icon: FileCheck2,
          badge: counts.conferencia,
          show: canViewAnalytics,
        },
        {
          id: 'bi_central',
          section: 'bi_central',
          label: 'Central de BI',
          Icon: BarChart3,
          show: canViewAnalytics,
        },
        {
          id: 'auditoria',
          section: 'auditoria',
          label: 'Auditoria Operacional',
          Icon: ScrollText,
          show: canViewAudit,
        },
      ],
    },
    {
      id: 'qrcodes',
      title: 'QR Codes',
      Icon: QrCode,
      items: [
        {
          id: 'qrcodes',
          section: 'qrcodes',
          label: 'Central de QR Codes',
          Icon: QrCode,
          badge: counts.rooms,
          show: !isLimpeza && !isAuxiliar,
        },
      ],
    },
    {
      id: 'cadastros',
      title: 'Cadastros & Sistema',
      Icon: FolderCog,
      items: [
        {
          id: 'ambientes',
          section: 'ambientes',
          label: 'Ambientes & Salas',
          Icon: Building2,
          badge: counts.rooms,
          show: canViewAnalytics,
        },
        {
          id: 'etiquetas',
          section: 'etiquetas',
          label: 'Etiquetas de Classificação',
          Icon: Tags,
          badge: counts.tags,
          show: canViewAnalytics,
        },
        {
          id: 'certificacoes',
          section: 'certificacoes',
          label: 'NRs & Certificados',
          Icon: Award,
          badge: counts.certifications,
          show: canViewAnalytics,
        },
        {
          id: 'residuos_tipos',
          section: 'residuos_tipos',
          label: 'Tipos de Resíduos',
          Icon: Recycle,
          badge: counts.wasteTypes,
          show: canViewAnalytics,
        },
        {
          id: 'residuos_config',
          section: 'residuos_config',
          label: 'Config. Coleta de Resíduos',
          Icon: CalendarClock,
          show: canViewAnalytics,
        },
        {
          id: 'usuarios',
          section: 'usuarios',
          label: isAuxiliar || isLimpeza ? 'Meu Perfil' : 'Usuários',
          Icon: Users,
          badge: isAuxiliar || isLimpeza ? undefined : counts.users,
          show: true,
        },
        {
          id: 'cargos',
          section: 'cargos',
          label: 'Níveis de Acesso',
          Icon: ShieldCheck,
          show: isAdmin,
        },
        {
          id: 'config_notif',
          label: 'Notificações & E-mail',
          Icon: Settings,
          show: canViewAnalytics,
          onClick: () => {
            onOpenSettings();
            onCloseMobile();
          },
        },
      ],
    },
  ];

  // Auto-expande a área da seção ativa
  useEffect(() => {
    const activeArea = areas.find((a) => a.items.some((i) => i.section === currentSection));
    if (activeArea && !expanded[activeArea.id]) {
      setExpanded((prev) => ({ ...prev, [activeArea.id]: true }));
    }
  }, [currentSection]);

  const toggleArea = (id: string) => {
    setExpanded((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(EXPANDED_KEY, JSON.stringify(next));
      } catch {
        // ignora
      }
      return next;
    });
  };

  const currentRoleDef = roleDefinitions.find((r) => r.code === currentRole);
  const userInitials = (currentUser?.nome || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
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
            ? 'w-72 translate-x-0'
            : 'w-72 -translate-x-full lg:w-0 lg:translate-x-0 lg:overflow-hidden lg:border-r-0'
        }`}
      >
        {/* Cabeçalho com Logo Mamute + SIG-Manut */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#d8d9e0] dark:border-slate-800 shrink-0">
          <MamutLogo size="sm" showText showSubtitle version="v4.2" />
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar menu lateral"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Áreas com sub-menus expansíveis */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
          {areas.map((area) => {
            const visibleItems = area.items.filter((i) => i.show);
            if (visibleItems.length === 0) return null;

            const isAreaOpen = Boolean(expanded[area.id]);
            const hasActive = visibleItems.some((i) => i.section === currentSection);
            const areaBadge = visibleItems.reduce((acc, i) => acc + (i.badge || 0), 0);
            const AreaIcon = area.Icon;

            return (
              <div key={area.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleArea(area.id)}
                  aria-expanded={isAreaOpen}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    hasActive && !isAreaOpen
                      ? 'bg-[#b01020]/10 text-[#b01020] dark:text-red-400'
                      : 'text-[#374151] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <AreaIcon className="w-4 h-4 shrink-0 text-[#b01020] dark:text-red-400" />
                    <span className="truncate uppercase tracking-wider text-[11px]">
                      {area.title}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {!isAreaOpen && areaBadge > 0 && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[#4b5563] dark:text-slate-300">
                        {areaBadge}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isAreaOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {isAreaOpen && (
                  <div className="pl-3 ml-2 border-l-2 border-slate-200 dark:border-slate-700/80 space-y-0.5">
                    {visibleItems.map(({ id, section, label, Icon, badge, onClick }) => {
                      const active = section !== undefined && currentSection === section;
                      return (
                        <button
                          type="button"
                          key={id}
                          onClick={() => {
                            if (onClick) {
                              onClick();
                            } else if (section) {
                              onSelectSection(section);
                              onCloseMobile();
                            }
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer min-h-[38px] ${
                            active
                              ? 'bg-[#b01020] text-white shadow-xs'
                              : 'text-[#374151] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0f172a] dark:hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{label}</span>
                          </span>
                          {typeof badge === 'number' && badge > 0 && (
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
                )}
              </div>
            );
          })}

          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              onClick={() => {
                onInstallPwa();
                onCloseMobile();
              }}
              className="w-full mt-2 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#004B8D] hover:bg-[#003a6e] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Instalar Aplicativo</span>
            </button>
          )}
        </nav>

        {/* Rodapé do usuário */}
        <div className="p-3 border-t border-[#d8d9e0] dark:border-slate-800 space-y-2 shrink-0">
          {/* Bloco exclusivo do administrador autorizado para reset/seed de apresentação */}
          {canManageDemoData && (
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#4b5563] dark:text-slate-400">
                Modo Apresentação
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onOpenDemoAction?.('seed');
                    onCloseMobile();
                  }}
                  className="min-h-[38px] px-2 rounded-lg bg-[#004B8D] hover:bg-[#003a6e] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Inserir Exemplo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenDemoAction?.('reset');
                    onCloseMobile();
                  }}
                  className="min-h-[38px] px-2 rounded-lg border border-red-300 dark:border-red-900 text-[#b01020] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Zerar Dados</span>
                </button>
              </div>
            </div>
          )}

          <div className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700/70">
            <div className="flex items-center gap-2.5 min-w-0">
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.nome || 'Avatar do usuário'}
                  className="w-8 h-8 rounded-full object-cover border border-[#d8d9e0] dark:border-slate-600 shrink-0"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0"
                  style={{ backgroundColor: currentRoleDef?.corHex || '#475569' }}
                >
                  {userInitials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold truncate">{currentUser?.nome || 'Usuário'}</div>
                <div className="text-[11px] text-[#4b5563] dark:text-slate-400 flex items-center justify-between mt-0.5 gap-1">
                  <span
                    className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full text-white truncate"
                    style={{ backgroundColor: currentRoleDef?.corHex || '#475569' }}
                  >
                    {currentRoleDef?.displayName || currentRole}
                  </span>
                  <span className="font-mono shrink-0 text-[10px]">NIF {currentUser?.nif || '-'}</span>
                </div>
              </div>
            </div>
            {(isBackupSupervisor || (canApproveEquipment && !isAdmin)) && (
              <div className="flex flex-wrap gap-1 mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70">
                {isBackupSupervisor && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                    Sup. Reserva
                  </span>
                )}
                {canApproveEquipment && !isAdmin && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    Aprov. Equip.
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenChangePassword?.();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-[#004B8D]/30 dark:border-sky-800/70 text-[#004B8D] dark:text-sky-300 text-[11px] font-bold hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Alterar Senha</span>
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-red-200 dark:border-red-900/60 text-[#b01020] dark:text-red-400 text-[11px] font-bold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
