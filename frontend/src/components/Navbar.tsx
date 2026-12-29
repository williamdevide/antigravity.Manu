import React, { useState } from 'react';
import {
  Menu,
  Sun,
  Moon,
  PlusCircle,
  Bell,
  BellRing,
  CheckCheck,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { AppSection, InAppNotification } from '../types';
import { MaintenanceService } from '../services/maintenanceService';

interface NavbarProps {
  currentSection: AppSection;
  onToggleSidebar: () => void;
  onOpenNewQR: () => void;
  notifications: InAppNotification[];
  pushPrompt?: {
    show: boolean;
    busy: boolean;
    onEnable: () => void;
  };
}

const SECTION_TITLES: Record<AppSection, { title: string; subtitle: string }> = {
  kanban: { title: 'Quadro Kanban', subtitle: 'Gestão visual do fluxo de Ordens de Serviço' },
  tabela: { title: 'Visão Tabela', subtitle: 'Consulta rápida e filtros detalhados' },
  minhas_os: { title: 'Minhas O.S.', subtitle: 'Execução direta com cronômetro e fotos' },
  conferencia: { title: 'Conferência de Serviços', subtitle: 'Relatório FR.7.94-36 com histórico e fotos Antes × Depois' },
  indicadores: { title: 'Indicadores & HHT', subtitle: 'Métricas de atendimento e hora-homem trabalhada' },
  limpeza_painel: { title: 'Limpeza & O.S.', subtitle: 'Atendimento de limpeza ou abertura de manutenção' },
  limpeza_dash: { title: 'Painel de Limpezas', subtitle: 'Limpezas por ambiente, profissional e tempo médio' },
  residuos_dash: { title: 'Painel de Resíduos', subtitle: 'Análise de coletas de resíduos por tipo, ambiente e período' },
  residuos_tipos: { title: 'Tipos de Resíduos', subtitle: 'Cadastro dos tipos de resíduos disponíveis para coleta via QR Code' },
  qrcodes: { title: 'Central de QR Codes', subtitle: 'Visualização em grade e exportação em PDF A4' },
  ambientes: { title: 'Ambientes & Salas', subtitle: 'Cadastro de salas, oficinas, laboratórios e unidades móveis' },
  etiquetas: { title: 'Grau de Necessidade', subtitle: 'Etiquetas de urgência com cor, nível e SLA' },
  usuarios: { title: 'Usuários', subtitle: 'Gestão hierárquica da equipe e perfis' },
  cargos: { title: 'Níveis de Acesso', subtitle: 'Configuração de nomes e cores dos níveis (Admin)' },
};

export const Navbar: React.FC<NavbarProps> = ({
  currentSection,
  onToggleSidebar,
  onOpenNewQR,
  notifications,
  pushPrompt,
}) => {
  const { theme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.lida).length;
  const info = SECTION_TITLES[currentSection];

  return (
    <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-[#d8d9e0] dark:border-slate-800 print:hidden">
      <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Esquerda: Botão Hambúrguer + Título da Seção */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Abrir ou recolher menu lateral"
            className="w-10 h-10 rounded-xl border border-[#d8d9e0] dark:border-slate-700 flex items-center justify-center text-[#0f172a] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-extrabold text-sm sm:text-base leading-tight truncate">
              {info.title}
            </h1>
            <p className="text-[11px] text-[#4b5563] dark:text-slate-400 truncate hidden sm:block">
              {info.subtitle}
            </p>
          </div>
        </div>

        {/* Direita: Ações Rápidas */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {pushPrompt?.show && (
            <button
              type="button"
              disabled={pushPrompt.busy}
              onClick={pushPrompt.onEnable}
              title="Ativar alertas sonoros no celular"
              className="flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-bold rounded-xl bg-[#004B8D] hover:bg-[#003a6e] text-white cursor-pointer whitespace-nowrap min-h-[40px]"
            >
              <BellRing className="w-4 h-4 animate-pulse" />
              <span className="hidden md:inline">Ativar Alertas</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewQR}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white shadow-xs cursor-pointer whitespace-nowrap min-h-[40px]"
          >
            <PlusCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Abrir O.S.</span>
          </button>

          {/* Notificações In-App */}
          <div className="relative">
            <button
              type="button"
              aria-label="Notificações"
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#374151] dark:text-slate-300 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#b01020] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden z-50">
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
            onClick={toggleTheme}
            aria-label="Alternar tema claro ou escuro"
            className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-[#374151] dark:text-slate-300 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
