import { useState, useEffect } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Database,
} from 'lucide-react';
import { Navbar, AppTab } from './components/Navbar';
import { KanbanBoard } from './components/KanbanBoard';
import { RoomQRManager } from './components/RoomQRManager';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { PublicQRForm } from './components/PublicQRForm';
import { TicketDetailModal } from './components/TicketDetailModal';
import { SettingsModal } from './components/SettingsModal';
import { MaintenanceService, DEFAULT_URGENCY_TAGS } from './services/maintenanceService';
import { Ticket, RoomEnvironment, InAppNotification, UrgencyTag, UserProfile } from './types';
import { useAuth } from './contexts/AuthContext';

export function App() {
  const { currentUser, isDemoMode, isLoadingAuth, signIn } = useAuth();

  const [currentTab, setCurrentTab] = useState<AppTab>('kanban');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [rooms, setRooms] = useState<RoomEnvironment[]>([]);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [urgencyTags, setUrgencyTags] = useState<UrgencyTag[]>(DEFAULT_URGENCY_TAGS);
  const [teamProfiles, setTeamProfiles] = useState<UserProfile[]>([]);

  // Página pública QR Code
  const [isQRView, setIsQRView] = useState(false);
  const [qrRoomCode, setQrRoomCode] = useState<string | null>(null);

  // Modais
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Login (usado apenas quando Supabase Auth estiver configurado)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    const unsubTickets = MaintenanceService.subscribeTickets(setTickets);
    const unsubRooms = MaintenanceService.subscribeRooms(setRooms);
    const unsubNotifs = MaintenanceService.subscribeNotifications(setNotifications);

    MaintenanceService.getUrgencyTags().then(setUrgencyTags);
    MaintenanceService.getTeamProfiles().then(setTeamProfiles);

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const localId = params.get('localId');
      if (localId) {
        setQrRoomCode(localId);
        setIsQRView(true);
      }
    }

    return () => {
      unsubTickets();
      unsubRooms();
      unsubNotifs();
    };
  }, []);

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

  // Se acessado via QR Code, exibe página pública mobile-first sem exigir login
  if (isQRView) {
    return (
      <PublicQRForm
        rooms={rooms}
        initialRoomCode={qrRoomCode}
        onExitToDashboard={exitQRPage}
      />
    );
  }

  // Se Supabase estiver ativo e não houver sessão, exige login para painel interno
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
              Acesso exclusivo para Supervisão, Auxiliares e Gestão.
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
            onClick={() => openQRPage()}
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

  return (
    <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] text-[#0f172a] dark:text-[#F1F5F9] flex flex-col transition-colors">
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenNewQR={() => openQRPage()}
        onOpenSettings={() => setIsSettingsOpen(true)}
        notifications={notifications}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
        {/* KPIs rápidos */}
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

        {/* Barra de status do banco */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs print:hidden">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 font-semibold">
            <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {MaintenanceService.isUsingSupabase
                ? 'Supabase conectado (Tempo Real)'
                : 'Modo Demonstração Local (configure VITE_SUPABASE_URL no .env para conectar)'}
            </span>
          </span>
          <span className="text-[#4b5563] dark:text-slate-400 font-medium">
            Perfil ativo: <strong>{currentUser?.nome}</strong> ({currentUser?.role})
          </span>
        </div>

        {currentTab === 'kanban' && (
          <KanbanBoard tickets={tickets} onSelectTicket={setSelectedTicket} viewMode="kanban" />
        )}
        {currentTab === 'tabela' && (
          <KanbanBoard tickets={tickets} onSelectTicket={setSelectedTicket} viewMode="tabela" />
        )}
        {currentTab === 'indicadores' && <AnalyticsDashboard tickets={tickets} />}
        {currentTab === 'qrcodes' && (
          <RoomQRManager rooms={rooms} onOpenQRPageForRoom={openQRPage} />
        )}
      </main>

      <TicketDetailModal
        isOpen={Boolean(selectedTicket)}
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
        teamProfiles={teamProfiles}
        urgencyTags={urgencyTags}
      />

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

      <footer className="bg-white dark:bg-[#0F172A] border-t border-[#d8d9e0] dark:border-slate-800 py-3.5 text-center text-xs text-[#4b5563] dark:text-slate-400 print:hidden">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-1">
          <span>
            <strong>SIG-Manu v2.0</strong> • Escola SENAI de Ourinhos (Norma FR.7.94-36)
          </span>
          <span>Conformidade PSI v.05 & LGPD • Supabase Ready</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
