import React, { useState } from 'react';
import {
  Wrench,
  Sun,
  Moon,
  QrCode,
  PlusCircle,
  LayoutDashboard,
  Settings,
  Menu,
  X,
  Table,
  BarChart3,
  Bell,
  CheckCheck,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { InAppNotification, UserRole } from '../types';
import { MaintenanceService } from '../services/maintenanceService';

export type AppTab = 'kanban' | 'tabela' | 'indicadores' | 'qrcodes';

interface NavbarProps {
  currentTab: AppTab;
  setCurrentTab: (tab: AppTab) => void;
  onOpenNewQR: () => void;
  onOpenSettings: () => void;
  notifications: InAppNotification[];
}

const ROLE_LABELS: Record<Exclude<UserRole, 'solicitante'>, string> = {
  supervisor: 'Supervisor',
  auxiliar: 'Auxiliar',
  gestao: 'Gestão',
};

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onOpenNewQR,
  onOpenSettings,
  notifications,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { currentRole, switchRole, isDemoMode } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.lida).length;

  const navItems: Array<{ id: AppTab; label: string; Icon: any }> = [
    { id: 'kanban', label: 'Kanban', Icon: LayoutDashboard },
    { id: 'tabela', label: 'Tabela', Icon: Table },
    { id: 'indicadores', label: 'Indicadores & HHT', Icon: BarChart3 },
    { id: 'qrcodes', label: 'QR Codes', Icon: QrCode },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-[#d8d9e0] dark:border-slate-800 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Logo SENAI */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#b01020] flex items-center justify-center text-white shadow-sm">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg tracking-tight">
                  SIG<span className="text-[#b01020] dark:text-red-400">Manu</span>
                </span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/70 text-[#b01020] dark:text-red-400 border border-red-200 dark:border-red-900">
                  v2.0
                </span>
              </div>
              <p className="text-[11px] text-[#4b5563] dark:text-slate-400 hidden sm:block leading-none">
                SENAI Ourinhos • 7.94
              </p>
            </div>
          </div>

          {/* Navegação Desktop */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800/70 p-1 rounded-xl border border-[#d8d9e0] dark:border-slate-700">
            {navItems.map(({ id, label, Icon }) => (
              <button
                type="button"
                key={id}
                onClick={() => setCurrentTab(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  currentTab === id
                    ? 'bg-white dark:bg-slate-700 text-[#b01020] dark:text-white shadow-xs'
                    : 'text-[#374151] dark:text-slate-300 hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          {/* Ações */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenNewQR}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white shadow-xs cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Abrir O.S. (QR)</span>
            </button>

            {isDemoMode && (
              <div className="hidden xl:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-[11px]">
                {(['supervisor', 'auxiliar', 'gestao'] as const).map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => switchRole(r)}
                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                      currentRole === r
                        ? r === 'supervisor'
                          ? 'bg-[#b01020] text-white'
                          : r === 'auxiliar'
                          ? 'bg-[#004B8D] text-white'
                          : 'bg-emerald-700 text-white'
                        : 'text-[#374151] dark:text-slate-300'
                    }`}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            )}

            {/* Sino de Notificações In-App */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notificações"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-[#374151] dark:text-slate-300 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#b01020] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-2.5 border-b border-[#d8d9e0] dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold">Notificações</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => MaintenanceService.markAllNotificationsRead()}
                        className="text-[11px] font-bold text-[#004B8D] dark:text-sky-400 flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Marcar lidas
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-center text-[#4b5563] dark:text-slate-400">
                        Nenhuma notificação recente.
                      </p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          type="button"
                          key={n.id}
                          onClick={() => MaintenanceService.markNotificationRead(n.id)}
                          className={`w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer ${
                            n.lida ? 'opacity-65' : 'bg-red-50/40 dark:bg-red-950/20'
                          }`}
                        >
                          <div className="text-xs font-bold">{n.titulo}</div>
                          <div className="text-[11px] text-[#4b5563] dark:text-slate-400 mt-0.5">
                            {n.mensagem}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Configurações de notificação"
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-[#374151] dark:text-slate-300 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema claro ou escuro"
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-[#374151] dark:text-slate-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              aria-label="Abrir menu mobile"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Menu Mobile */}
        {mobileMenuOpen && (
          <div className="md:hidden py-3 border-t border-[#d8d9e0] dark:border-slate-800 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map(({ id, label, Icon }) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    setCurrentTab(id);
                    setMobileMenuOpen(false);
                  }}
                  className={`p-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                    currentTab === id
                      ? 'bg-red-50 text-[#b01020] dark:bg-red-950 dark:text-red-400'
                      : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            {isDemoMode && (
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(['supervisor', 'auxiliar', 'gestao'] as const).map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => switchRole(r)}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      currentRole === r ? 'bg-[#b01020] text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
