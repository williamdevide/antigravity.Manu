import { useState, useEffect } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Database,
} from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { KanbanBoard } from './components/KanbanBoard';
import { AuxiliarMobileView } from './components/AuxiliarMobileView';
import { CleaningMobileView } from './components/CleaningMobileView';
import { CleaningDashboard } from './components/CleaningDashboard';
import { QRCodeCenter } from './components/QRCodeCenter';
import { EnvironmentsCrud } from './components/EnvironmentsCrud';
import { UrgencyTagsCrud } from './components/UrgencyTagsCrud';
import { UsersCrud } from './components/UsersCrud';
import { RolesCrud } from './components/RolesCrud';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ExecutedServicesReport } from './components/ExecutedServicesReport';
import { PublicQRForm } from './components/PublicQRForm';
import { TicketDetailModal } from './components/TicketDetailModal';
import { SettingsModal } from './components/SettingsModal';
import {
  MaintenanceService,
  DEFAULT_URGENCY_TAGS,
  DEFAULT_ROLE_DEFINITIONS,
} from './services/maintenanceService';
import {
  AppSection,
  Ticket,
  RoomEnvironment,
  InAppNotification,
  UrgencyTag,
  UserProfile,
  RoleDefinition,
  CleaningLog,
} from './types';
import { useAuth } from './contexts/AuthContext';

export function App() {
  const { currentUser, isDemoMode, isLoadingAuth, isLimpeza, isAuxiliar, signIn } = useAuth();

  const [currentSection, setCurrentSection] = useState<AppSection>('kanban');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [rooms, setRooms] = useState<RoomEnvironment[]>([]);
  const [allRooms, setAllRooms] = useState<RoomEnvironment[]>([]);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [urgencyTags, setUrgencyTags] = useState<UrgencyTag[]>(DEFAULT_URGENCY_TAGS);
  const [teamProfiles, setTeamProfiles] = useState<UserProfile[]>([]);
  const [roleDefinitions, setRoleDefinitions] = useState<RoleDefinition[]>(DEFAULT_ROLE_DEFINITIONS);
  const [cleaningLogs, setCleaningLogs] = useState<CleaningLog[]>([]);

  // Página pública QR Code
  const [isQRView, setIsQRView] = useState(false);
  const [qrRoomCode, setQrRoomCode] = useState<string | null>(null);

  // Modais
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Login (Supabase Auth)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Detecta QR Code inicial na URL
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const localId = params.get('localId');
      if (localId) {
        setQrRoomCode(localId);
        setIsQRView(true);
      }
    }
  }, []);

  // Ajusta tela inicial mobile-first conforme perfil ao logar
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'limpeza') {
      setCurrentSection('limpeza_painel');
    } else if (currentUser.role === 'auxiliar') {
      setCurrentSection('minhas_os');
    } else if (['limpeza_painel', 'minhas_os'].includes(currentSection) && currentUser.role !== 'admin') {
      setCurrentSection('kanban');
    }
  }, [currentUser?.uid, currentUser?.role]);

  // Subscriptions Realtime: re-subscreve automaticamente ao autenticar/trocar perfil (sem F5)
  useEffect(() => {
    const unsubRooms = MaintenanceService.subscribeRooms(setRooms);
    const unsubTags = MaintenanceService.subscribeUrgencyTags(setUrgencyTags);

    if (!isDemoMode && !currentUser) {
      return () => {
        unsubRooms();
        unsubTags();
      };
    }

    const unsubTickets = MaintenanceService.subscribeTickets(setTickets);
    const unsubAllRooms = MaintenanceService.subscribeAllRooms(setAllRooms);
    const unsubNotifs = MaintenanceService.subscribeNotifications(setNotifications);
    const unsubUsers = MaintenanceService.subscribeTeamProfiles(setTeamProfiles);
    const unsubRoles = MaintenanceService.subscribeRoleDefinitions(setRoleDefinitions);
    const unsubCleanings = MaintenanceService.subscribeCleaningLogs(setCleaningLogs);

    return () => {
      unsubRooms();
      unsubTags();
      unsubTickets();
      unsubAllRooms();
      unsubNotifs();
      unsubUsers();
      unsubRoles();
      unsubCleanings();
    };
  }, [isDemoMode, currentUser?.uid, currentUser?.role]);

  useEffect(() => {
    if (selectedTicket) {
      const updated = tickets.find((t) => t.id === selectedTicket.id);
      if (updated) setSelectedTicket(updated);
    }
  }, [tickets]);

  const openQRPage = (roomCodigo?: string) => {
    setQrRoomCode(roomCodigo || null);
    setIsQRView(true);
  };

  const exitQRPage = () => {
    setIsQRView(false);
    setQrRoomCode(null);
    if (typeof window !== 'undefined' && window.location.search.includes('localId')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // Se acessado via QR Code por profissional de Limpeza autenticado -> fluxo de Limpeza
  if (isQRView && isLimpeza && currentUser) {
    return (
      <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] p-4">
        <CleaningMobileView
          rooms={rooms}
          cleaningLogs={cleaningLogs}
          initialRoomCode={qrRoomCode}
          onOpenMaintenanceQR={exitQRPage}
        />
        <div className="max-w-xl mx-auto mt-3 text-center">
          <button
            type="button"
            onClick={exitQRPage}
            className="text-xs font-bold text-[#004B8D] dark:text-sky-400 hover:underline cursor-pointer"
          >
            Ir para o Painel Interno
          </button>
        </div>
      </div>
    );
  }

  // Página pública mobile-first para professores/usuários (sem login)
  if (isQRView) {
    return (
      <PublicQRForm
        rooms={rooms}
        initialRoomCode={qrRoomCode}
        onExitToDashboard={() => setIsQRView(false)}
      />
    );
  }

  // Tela de login quando Supabase Auth está configurado
  if (!isDemoMode && !isLoadingAuth && !currentUser) {
    return (
      <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] flex items-center justify-center p-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setLoginError(null);
            const res = await signIn(loginEmail, loginPassword);
            if (res.error) setLoginError(res.error);
          }}
          className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-6 shadow-xl space-y-4"
        >
          <div className="text-center space-y-1">
            <span className="inline-block bg-[#b01020] text-white font-black px-3 py-1 rounded-lg text-sm">
              SENAI Ourinhos
            </span>
            <h1 className="text-xl font-black mt-2">SIG-Manu — Painel Interno</h1>
            <p className="text-xs text-[#4b5563] dark:text-slate-400">
              Acesso para Admin, Gestão, Supervisão, Auxiliares e Limpeza.
            </p>
          </div>
          {loginError && (
            <p className="text-xs text-red-600 font-semibold text-center">{loginError}</p>
          )}
          <input
            type="email"
            required
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            placeholder="nome@sp.senai.br"
            className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
          <input
            type="password"
            required
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            placeholder="Senha"
            className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white font-bold text-sm cursor-pointer"
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => openQRPage(qrRoomCode || undefined)}
            className="w-full py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            Abrir O.S. pública via QR Code
          </button>
        </form>
      </div>
    );
  }

  const totalAbertos = tickets.filter((t) => t.status !== 'finalizado').length;
  const aguardandoAprovacao = tickets.filter((t) => t.status === 'aguardando_aprovacao').length;
  const finalizados = tickets.filter((t) => t.status === 'finalizado').length;
  const hhtTotal = tickets.reduce((acc, t) => acc + (t.totalHHT || 0), 0);
  const conferenciaCount = tickets.filter(
    (t) => t.status === 'aguardando_aprovacao' || t.status === 'finalizado'
  ).length;
  const minhasOsCount = tickets.filter(
    (t) =>
      t.status !== 'finalizado' &&
      (isAuxiliar
        ? t.tecnicosDesignados.some((d) => d.uid === currentUser?.uid)
        : true)
  ).length;
  const limpezasAtivasCount = cleaningLogs.filter(
    (c) => c.status === 'em_andamento' && (currentUser?.role === 'admin' || c.profissionalId === currentUser?.uid)
  ).length;

  const showQuickKpis = currentSection === 'kanban' || currentSection === 'tabela';

  return (
    <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] text-[#0f172a] dark:text-[#F1F5F9] flex transition-colors">
      <Sidebar
        currentSection={currentSection}
        onSelectSection={setCurrentSection}
        isOpen={sidebarOpen}
        onCloseMobile={() => {
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setSidebarOpen(false);
          }
        }}
        onOpenSettings={() => setIsSettingsOpen(true)}
        roleDefinitions={roleDefinitions}
        counts={{
          osAtivas: totalAbertos,
          minhasOs: minhasOsCount,
          conferencia: conferenciaCount,
          rooms: rooms.length,
          tags: urgencyTags.filter((t) => t.ativo !== false).length,
          users: teamProfiles.filter((u) => u.ativo !== false).length,
          limpezasAtivas: limpezasAtivasCount,
        }}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          currentSection={currentSection}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onOpenNewQR={() => openQRPage()}
          notifications={notifications}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
          {showQuickKpis && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
                <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-[#d8d9e0] dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400 uppercase block">
                      O.S. Ativas
                    </span>
                    <span className="text-xl sm:text-2xl font-black font-mono">{totalAbertos}</span>
                  </div>
                  <Activity className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                </div>

                <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-[#d8d9e0] dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400 uppercase block">
                      HHT Acumulada
                    </span>
                    <span className="text-xl sm:text-2xl font-black font-mono text-[#004B8D] dark:text-sky-400">
                      {hhtTotal.toFixed(1)}h
                    </span>
                  </div>
                  <Clock className="w-6 h-6 text-[#004B8D] dark:text-sky-400" />
                </div>

                <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-[#d8d9e0] dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400 uppercase block">
                      Aguard. Aprovação
                    </span>
                    <span className="text-xl sm:text-2xl font-black font-mono text-purple-700 dark:text-purple-400">
                      {aguardandoAprovacao}
                    </span>
                  </div>
                  <AlertTriangle className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                </div>

                <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-[#d8d9e0] dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400 uppercase block">
                      Aprovadas
                    </span>
                    <span className="text-xl sm:text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400">
                      {finalizados}
                    </span>
                  </div>
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs print:hidden">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 font-semibold">
                  <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {MaintenanceService.isUsingSupabase
                      ? 'Supabase Realtime Ativo'
                      : 'Modo Demonstração Local'}
                  </span>
                </span>
                <span className="text-[#4b5563] dark:text-slate-400 font-medium">
                  {currentUser?.nome}
                </span>
              </div>
            </>
          )}

          {currentSection === 'minhas_os' && (
            <AuxiliarMobileView tickets={tickets} onSelectTicket={setSelectedTicket} />
          )}
          {currentSection === 'kanban' && (
            <KanbanBoard tickets={tickets} onSelectTicket={setSelectedTicket} viewMode="kanban" />
          )}
          {currentSection === 'tabela' && (
            <KanbanBoard tickets={tickets} onSelectTicket={setSelectedTicket} viewMode="tabela" />
          )}
          {currentSection === 'conferencia' && (
            <ExecutedServicesReport tickets={tickets} onSelectTicket={setSelectedTicket} />
          )}
          {currentSection === 'indicadores' && <AnalyticsDashboard tickets={tickets} />}
          {currentSection === 'limpeza_painel' && (
            <CleaningMobileView
              rooms={rooms}
              cleaningLogs={cleaningLogs}
              initialRoomCode={qrRoomCode}
              onOpenMaintenanceQR={openQRPage}
            />
          )}
          {currentSection === 'limpeza_dash' && <CleaningDashboard logs={cleaningLogs} />}
          {currentSection === 'qrcodes' && (
            <QRCodeCenter rooms={rooms} onOpenQRPageForRoom={openQRPage} />
          )}
          {currentSection === 'ambientes' && (
            <EnvironmentsCrud rooms={allRooms} onOpenQRPageForRoom={openQRPage} />
          )}
          {currentSection === 'etiquetas' && <UrgencyTagsCrud tags={urgencyTags} />}
          {currentSection === 'usuarios' && (
            <UsersCrud users={teamProfiles} roleDefinitions={roleDefinitions} />
          )}
          {currentSection === 'cargos' && <RolesCrud roles={roleDefinitions} />}
        </main>

        <footer className="bg-white dark:bg-[#0F172A] border-t border-[#d8d9e0] dark:border-slate-800 py-3 px-6 text-xs text-[#4b5563] dark:text-slate-400 print:hidden">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1">
            <span>
              <strong>SIG-Manu v2.2</strong> • Escola SENAI de Ourinhos (Norma FR.7.94-36)
            </span>
            <span>PSI v.05 & LGPD • Supabase Realtime</span>
          </div>
        </footer>
      </div>

      <TicketDetailModal
        isOpen={Boolean(selectedTicket)}
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
        teamProfiles={teamProfiles.filter((u) => u.ativo !== false)}
        urgencyTags={urgencyTags.filter((t) => t.ativo !== false)}
      />

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );
}

export default App;
