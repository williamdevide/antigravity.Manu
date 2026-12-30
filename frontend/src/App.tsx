import { useState, useEffect, lazy, Suspense } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Database,
  Bell,
  Camera,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { KanbanBoard } from './components/KanbanBoard';
import { AuxiliarMobileView } from './components/AuxiliarMobileView';
import { CleaningMobileView } from './components/CleaningMobileView';
import { PublicQRForm } from './components/PublicQRForm';
import { TicketDetailModal } from './components/TicketDetailModal';
import { SettingsModal } from './components/SettingsModal';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { DemoDataModal } from './components/DemoDataModal';
import { SplashScreen } from './components/SplashScreen';
import { MamutLogo, SenaiBadge } from './components/MamutLogo';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';

// Code-splitting: módulos administrativos, BI, calendário e PDF carregam sob demanda
const BiHubView = lazy(() =>
  import('./components/BiHubView').then((m) => ({ default: m.BiHubView })),
);
const CalendarCrmView = lazy(() =>
  import('./components/CalendarCrmView').then((m) => ({ default: m.CalendarCrmView })),
);
const CertificationsCrud = lazy(() =>
  import('./components/CertificationsCrud').then((m) => ({ default: m.CertificationsCrud })),
);
const WasteCollectionConfigCrud = lazy(() =>
  import('./components/WasteCollectionConfigCrud').then((m) => ({
    default: m.WasteCollectionConfigCrud,
  })),
);
const WasteTypesCrud = lazy(() =>
  import('./components/WasteTypesCrud').then((m) => ({ default: m.WasteTypesCrud })),
);
const ExecutedServicesReport = lazy(() =>
  import('./components/ExecutedServicesReport').then((m) => ({ default: m.ExecutedServicesReport })),
);
const QRCodeCenter = lazy(() =>
  import('./components/QRCodeCenter').then((m) => ({ default: m.QRCodeCenter })),
);
const EnvironmentsCrud = lazy(() =>
  import('./components/EnvironmentsCrud').then((m) => ({ default: m.EnvironmentsCrud })),
);
const UrgencyTagsCrud = lazy(() =>
  import('./components/UrgencyTagsCrud').then((m) => ({ default: m.UrgencyTagsCrud })),
);
const UsersCrud = lazy(() =>
  import('./components/UsersCrud').then((m) => ({ default: m.UsersCrud })),
);
const RolesCrud = lazy(() =>
  import('./components/RolesCrud').then((m) => ({ default: m.RolesCrud })),
);
const AuditLogsView = lazy(() =>
  import('./components/AuditLogsView').then((m) => ({ default: m.AuditLogsView })),
);
import type { BiHubTab } from './components/BiHubView';
import {
  MaintenanceService,
  DEFAULT_URGENCY_TAGS,
  DEFAULT_ROLE_DEFINITIONS,
  DEFAULT_WASTE_TYPES,
  DEFAULT_CERTIFICATIONS,
  DEFAULT_WASTE_COLLECTION_SETTINGS,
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
  WasteType,
  Certification,
  WasteCollectionSettings,
} from './types';
import { useAuth } from './contexts/AuthContext';
import { usePwaInstall } from './hooks/usePwaInstall';
import { usePushNotifications } from './hooks/usePushNotifications';

export function App() {
  const {
    currentUser,
    isDemoMode,
    isLoadingAuth,
    isLimpeza,
    isAuxiliar,
    canManageDemoData,
    signIn,
  } = useAuth();

  const [splashDone, setSplashDone] = useState(false);
  const [currentSection, setCurrentSection] = useState<AppSection>('kanban');
  const [biInitialTab, setBiInitialTab] = useState<BiHubTab>('manutencao');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [rooms, setRooms] = useState<RoomEnvironment[]>([]);
  const [allRooms, setAllRooms] = useState<RoomEnvironment[]>([]);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [urgencyTags, setUrgencyTags] = useState<UrgencyTag[]>(DEFAULT_URGENCY_TAGS);
  const [wasteTypes, setWasteTypes] = useState<WasteType[]>(DEFAULT_WASTE_TYPES);
  const [certifications, setCertifications] = useState<Certification[]>(DEFAULT_CERTIFICATIONS);
  const [wasteCollectionSettings, setWasteCollectionSettings] =
    useState<WasteCollectionSettings>(DEFAULT_WASTE_COLLECTION_SETTINGS);
  const [teamProfiles, setTeamProfiles] = useState<UserProfile[]>([]);
  const [roleDefinitions, setRoleDefinitions] = useState<RoleDefinition[]>(DEFAULT_ROLE_DEFINITIONS);
  const [cleaningLogs, setCleaningLogs] = useState<CleaningLog[]>([]);

  // Página pública QR Code / abertura de O.S.
  const [isQRView, setIsQRView] = useState(false);
  const [qrForceMaintenance, setQrForceMaintenance] = useState(false);
  const [qrRoomCode, setQrRoomCode] = useState<string | null>(null);

  // Modais
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [demoAction, setDemoAction] = useState<'reset' | 'seed' | null>(null);
  const [demoToast, setDemoToast] = useState<string | null>(null);

  // Login
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // PWA Install + Push Notifications
  const pwa = usePwaInstall();
  const push = usePushNotifications(currentUser, notifications);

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
    } else if (
      ['limpeza_painel', 'minhas_os'].includes(currentSection) &&
      currentUser.role !== 'admin'
    ) {
      setCurrentSection('kanban');
    }
  }, [currentUser?.uid, currentUser?.role]);

  // Subscriptions Realtime: re-subscreve automaticamente ao autenticar/trocar perfil
  useEffect(() => {
    const unsubRooms = MaintenanceService.subscribeRooms(setRooms);
    const unsubTags = MaintenanceService.subscribeUrgencyTags(setUrgencyTags);
    // Inscreve antes do guard de auth porque o formulário público (QR Code anônimo) exibe tipos e horários
    const unsubWasteTypes = MaintenanceService.subscribeWasteTypes(setWasteTypes);
    const unsubWasteSettings =
      MaintenanceService.subscribeWasteCollectionSettings(setWasteCollectionSettings);

    if (!isDemoMode && !currentUser) {
      return () => {
        unsubRooms();
        unsubTags();
        unsubWasteTypes();
        unsubWasteSettings();
      };
    }

    const shouldLoadTickets = currentUser?.role !== 'limpeza';
    const unsubTickets = shouldLoadTickets ? MaintenanceService.subscribeTickets(setTickets) : () => {};
    const unsubAllRooms = MaintenanceService.subscribeAllRooms(setAllRooms);
    const unsubNotifs = MaintenanceService.subscribeNotifications(setNotifications);
    const unsubUsers = MaintenanceService.subscribeTeamProfiles(setTeamProfiles);
    const unsubRoles = MaintenanceService.subscribeRoleDefinitions(setRoleDefinitions);
    const unsubCleanings = MaintenanceService.subscribeCleaningLogs(setCleaningLogs);
    const unsubCerts = MaintenanceService.subscribeCertifications(setCertifications);

    return () => {
      unsubRooms();
      unsubTags();
      unsubWasteTypes();
      unsubWasteSettings();
      unsubTickets();
      unsubAllRooms();
      unsubNotifs();
      unsubUsers();
      unsubRoles();
      unsubCleanings();
      unsubCerts();
    };
  }, [isDemoMode, currentUser?.uid, currentUser?.role]);

  // Redireciona rotas legadas de BI para a Central de BI na aba correspondente
  const handleSelectSection = (section: AppSection) => {
    if (section === 'indicadores') {
      setBiInitialTab('manutencao');
      setCurrentSection('bi_central');
      return;
    }
    if (section === 'limpeza_dash') {
      setBiInitialTab('limpeza');
      setCurrentSection('bi_central');
      return;
    }
    if (section === 'residuos_dash') {
      setBiInitialTab('residuos');
      setCurrentSection('bi_central');
      return;
    }
    setCurrentSection(section);
  };

  useEffect(() => {
    if (currentSection === 'indicadores') {
      setBiInitialTab('manutencao');
      setCurrentSection('bi_central');
    } else if (currentSection === 'limpeza_dash') {
      setBiInitialTab('limpeza');
      setCurrentSection('bi_central');
    } else if (currentSection === 'residuos_dash') {
      setBiInitialTab('residuos');
      setCurrentSection('bi_central');
    }
  }, [currentSection]);

  useEffect(() => {
    if (selectedTicket) {
      const updated = tickets.find((t) => t.id === selectedTicket.id);
      if (updated) setSelectedTicket(updated);
    }
  }, [tickets]);

  useEffect(() => {
    if (!demoToast) return;
    const timer = window.setTimeout(() => setDemoToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [demoToast]);

  const openMaintenanceOS = (roomCodigo?: string) => {
    setQrRoomCode(roomCodigo || null);
    setQrForceMaintenance(true);
    setIsQRView(true);
  };

  const exitQRPage = () => {
    setIsQRView(false);
    setQrForceMaintenance(false);
    setQrRoomCode(null);
    if (typeof window !== 'undefined' && window.location.search.includes('localId')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // Renderização global da Splash Screen na abertura
  const splashOverlay = !splashDone ? (
    <SplashScreen
      user={currentUser}
      roleDefinitions={roleDefinitions}
      isLoadingAuth={isLoadingAuth}
      isQRMode={isQRView}
      onFinish={() => setSplashDone(true)}
    />
  ) : null;

  // Borda vermelha pulsante global quando chega push/notificação crítica
  const flashingBorderOverlay = push.isFlashingAlert ? (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[85] pointer-events-none ring-4 ring-inset ring-[#b01020] animate-pulse print:hidden"
    />
  ) : null;

  // Toast flutuante pulsante para novas notificações em tempo real
  const liveToastOverlay = push.liveToast ? (
    <div
      role="alert"
      className={`fixed top-4 right-4 z-[90] w-[calc(100vw-2rem)] max-w-sm bg-[#0f172a] text-white border-2 border-[#b01020] rounded-2xl shadow-2xl p-4 flex items-start gap-3 print:hidden ${
        push.isFlashingAlert ? 'ring-4 ring-[#b01020]/50 animate-pulse' : ''
      }`}
    >
      <div className="w-9 h-9 rounded-xl bg-[#b01020] flex items-center justify-center shrink-0">
        <Bell className={`w-5 h-5 ${push.isFlashingAlert ? 'animate-bounce' : ''}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-extrabold text-xs leading-snug">{push.liveToast.title}</div>
        <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{push.liveToast.body}</div>
      </div>
      <button
        type="button"
        onClick={push.clearToast}
        aria-label="Fechar alerta"
        className="text-slate-400 hover:text-white cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  ) : null;

  // Convite automático de instalação PWA no celular quando ainda não instalado
  const pwaPromptOverlay = (
    <PwaInstallPrompt
      visible={splashDone && pwa.shouldAutoShow}
      isIos={pwa.isIos}
      hasNativePrompt={pwa.hasNativePrompt}
      onInstall={() => {
        pwa.triggerInstall();
      }}
      onDismiss={pwa.dismissPrompt}
    />
  );

  // Fluxo QR Code para funcionária de Limpeza: pode escolher Atendimento de Limpeza OU Abrir O.S.
  if (isQRView && isLimpeza && currentUser && !qrForceMaintenance) {
    return (
      <>
        {splashOverlay}
        {flashingBorderOverlay}
        {liveToastOverlay}
        <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] p-4">
          <CleaningMobileView
            rooms={rooms}
            cleaningLogs={cleaningLogs}
            initialRoomCode={qrRoomCode}
            onOpenMaintenanceQR={(code) => openMaintenanceOS(code)}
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
        {pwaPromptOverlay}
      </>
    );
  }

  // Página de abertura de O.S. (pública via QR Code ou acionada por colaborador logado)
  if (isQRView) {
    return (
      <>
        {splashOverlay}
        <PublicQRForm
          rooms={rooms}
          wasteTypes={wasteTypes.filter((w) => w.ativo !== false)}
          wasteCollectionSettings={wasteCollectionSettings}
          initialRoomCode={qrRoomCode}
          prefillUser={currentUser}
          backLabel={currentUser ? 'Voltar' : 'Painel'}
          onExitToDashboard={exitQRPage}
        />
        {pwaPromptOverlay}
      </>
    );
  }

  // Tela de Login vendável e institucional SIG-Manut (2 colunas no desktop)
  if (!isDemoMode && !isLoadingAuth && !currentUser) {
    return (
      <>
        {splashOverlay}
        <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
            {/* Lado Marca (Psicologia Comportamental: JTBD + Proposta Clara + Autoridade) */}
            <div className="bg-gradient-to-br from-[#0B0F19] via-[#111827] to-[#3a0a11] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <SenaiBadge inverted />
                <MamutLogo size="lg" showText showSubtitle version="v4.2" inverted />
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-medium">
                  <strong className="text-white">Força e agilidade</strong> na gestão de manutenção
                  predial, equipamentos e unidades móveis. Do QR Code na sala até a aprovação final
                  em poucos toques.
                </p>

                <ul className="space-y-2.5 text-xs text-slate-200">
                  <li className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-[#b01020]/30 border border-red-400/30 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-red-300" />
                    </span>
                    <span>Cronômetro automático de HHT ao iniciar e encerrar a O.S.</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-[#b01020]/30 border border-red-400/30 flex items-center justify-center shrink-0">
                      <Camera className="w-4 h-4 text-red-300" />
                    </span>
                    <span>Relatório visual Antes × Depois pronto para conferência e PDF.</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-[#b01020]/30 border border-red-400/30 flex items-center justify-center shrink-0">
                      <Bell className="w-4 h-4 text-red-300" />
                    </span>
                    <span>Alertas sonoros no celular e e-mail automático na finalização.</span>
                  </li>
                </ul>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-300 border-t border-white/10 pt-4">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Conformidade PSI v.05 & LGPD • Norma FR.7.94-36</span>
              </div>
            </div>

            {/* Lado Formulário (1 ação principal clara — Lei de Hick) */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setLoginError(null);
                setLoggingIn(true);
                try {
                  const res = await signIn(loginEmail, loginPassword);
                  if (res.error) setLoginError(res.error);
                } finally {
                  setLoggingIn(false);
                }
              }}
              className="p-6 sm:p-8 flex flex-col justify-center space-y-4"
            >
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-[#0f172a] dark:text-white">
                  Acessar o Painel
                </h1>
                <p className="text-xs text-[#4b5563] dark:text-slate-400 mt-1">
                  Entre com seu nome de usuário ou e-mail institucional para acompanhar ordens de serviço ou limpeza.
                </p>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-[#b01020] dark:text-red-300 font-semibold"
                >
                  {loginError}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold mb-1 text-[#374151] dark:text-slate-300">
                    Usuário ou E-mail
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Ex.: william, luis.andre ou nome@sp.senai.br"
                    className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#b01020]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1 text-[#374151] dark:text-slate-300">
                    Senha
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#b01020]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full min-h-[48px] rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white font-extrabold text-sm cursor-pointer shadow-sm disabled:opacity-60"
              >
                {loggingIn ? 'Entrando...' : 'Entrar no SIG-Manut'}
              </button>

              <div className="relative py-1">
                <div className="border-t border-[#d8d9e0] dark:border-slate-800" />
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-[#111827] px-2 text-[10px] font-bold uppercase text-[#4b5563] dark:text-slate-500">
                  ou sem login
                </span>
              </div>

              <button
                type="button"
                onClick={() => openMaintenanceOS(qrRoomCode || undefined)}
                className="w-full min-h-[44px] rounded-xl border border-[#d8d9e0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <QrCode className="w-4 h-4 text-[#b01020] dark:text-red-400" />
                <span>Abrir O.S. Pública via QR Code</span>
              </button>
            </form>
          </div>
        </div>
        {pwaPromptOverlay}
      </>
    );
  }

  const totalAbertos = tickets.filter((t) => t.status !== 'finalizado').length;
  const aguardandoAprovacao = tickets.filter((t) => t.status === 'aguardando_aprovacao').length;
  const finalizados = tickets.filter((t) => t.status === 'finalizado').length;
  const hhtTotal = tickets.reduce((acc, t) => acc + (t.totalHHT || 0), 0);
  const conferenciaCount = tickets.filter(
    (t) => t.status === 'aguardando_aprovacao' || t.status === 'finalizado',
  ).length;
  const minhasOsCount = tickets.filter(
    (t) =>
      t.status !== 'finalizado' &&
      (isAuxiliar
        ? t.tecnicosDesignados.some((d) => d.uid === currentUser?.uid)
        : true),
  ).length;
  const limpezasAtivasCount = cleaningLogs.filter(
    (c) =>
      c.status === 'em_andamento' &&
      (currentUser?.role === 'admin' || c.profissionalId === currentUser?.uid),
  ).length;
  const residuosAbertos = tickets.filter(
    (t) => t.categoria === 'COLETA_RESIDUOS' && t.status !== 'finalizado',
  ).length;

  const showQuickKpis = currentSection === 'kanban' || currentSection === 'tabela';

  return (
    <>
      {splashOverlay}
      {flashingBorderOverlay}
      {liveToastOverlay}

      <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] text-[#0f172a] dark:text-[#F1F5F9] flex transition-colors">
        <Sidebar
          currentSection={currentSection}
          onSelectSection={handleSelectSection}
          onOpenNewOS={() => openMaintenanceOS()}
          isOpen={sidebarOpen}
          onCloseMobile={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setSidebarOpen(false);
            }
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
          onOpenDemoAction={(mode) => {
            setIsSettingsOpen(false);
            setDemoAction(mode);
          }}
          roleDefinitions={roleDefinitions}
          canInstallPwa={pwa.canInstall}
          onInstallPwa={() => {
            if (pwa.hasNativePrompt) {
              pwa.triggerInstall();
            } else if (pwa.isIos) {
              alert('No Safari do iPhone/iPad: toque em Compartilhar e depois em "Adicionar à Tela de Início".');
            }
          }}
          counts={{
            osAtivas: totalAbertos,
            minhasOs: minhasOsCount,
            conferencia: conferenciaCount,
            rooms: rooms.length,
            tags: urgencyTags.filter((t) => t.ativo !== false).length,
            users: teamProfiles.filter((u) => u.ativo !== false).length,
            limpezasAtivas: limpezasAtivasCount,
            residuosAbertos,
            wasteTypes: wasteTypes.filter((w) => w.ativo !== false).length,
            certifications: certifications.filter((c) => c.ativo !== false).length,
          }}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <Navbar
            currentSection={currentSection}
            onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
            onOpenNewQR={() => openMaintenanceOS()}
            notifications={notifications}
            pushDeviceRegistered={push.supported ? push.deviceRegisteredInDb : undefined}
            isFlashingAlert={push.isFlashingAlert}
            onEnablePush={
              push.supported && push.permission !== 'denied'
                ? () => {
                    push.enablePush();
                  }
                : undefined
            }
            onOpenChangePassword={() => setIsChangePasswordOpen(true)}
            pushPrompt={{
              show: push.supported && push.permission === 'default',
              busy: push.busy,
              onEnable: () => {
                push.enablePush();
              },
            }}
          />

          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
            {/* Banner leve no mobile quando alertas push ainda não foram ativados */}
            {push.supported && push.permission === 'default' && (
              <div className="bg-[#004B8D] text-white rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden shadow-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bell className="w-5 h-5 text-sky-200 shrink-0" />
                  <span className="font-semibold">
                    Ative os alertas sonoros para receber novas notificações mesmo com o app fechado.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={push.busy}
                  onClick={() => push.enablePush()}
                  className="px-4 py-2 rounded-xl bg-white text-[#004B8D] font-extrabold cursor-pointer shrink-0"
                >
                  {push.busy ? 'Ativando...' : 'Ativar Alertas'}
                </button>
              </div>
            )}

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
              <AuxiliarMobileView
                tickets={tickets}
                onSelectTicket={setSelectedTicket}
                wasteCollectionSettings={wasteCollectionSettings}
                urgencyTags={urgencyTags.filter((t) => t.ativo !== false)}
                certifications={certifications}
              />
            )}
            {currentSection === 'kanban' && (
              <KanbanBoard tickets={tickets} onSelectTicket={setSelectedTicket} viewMode="kanban" />
            )}
            {currentSection === 'tabela' && (
              <KanbanBoard tickets={tickets} onSelectTicket={setSelectedTicket} viewMode="tabela" />
            )}
            {currentSection === 'limpeza_painel' && (
              <CleaningMobileView
                rooms={rooms}
                cleaningLogs={cleaningLogs}
                initialRoomCode={qrRoomCode}
                onOpenMaintenanceQR={(code) => openMaintenanceOS(code)}
              />
            )}
            <Suspense
              fallback={
                <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-10 text-center text-xs font-bold text-[#4b5563] dark:text-slate-400">
                  Carregando módulo...
                </div>
              }
            >
              {currentSection === 'conferencia' && (
                <ExecutedServicesReport
                  tickets={tickets}
                  rooms={allRooms}
                  teamProfiles={teamProfiles}
                  urgencyTags={urgencyTags}
                  wasteTypes={wasteTypes}
                  onSelectTicket={setSelectedTicket}
                />
              )}
              {currentSection === 'bi_central' && (
                <BiHubView
                  initialTab={biInitialTab}
                  tickets={tickets}
                  cleaningLogs={cleaningLogs}
                  rooms={allRooms}
                  wasteTypes={wasteTypes}
                  urgencyTags={urgencyTags}
                  teamProfiles={teamProfiles}
                  onSelectTicket={setSelectedTicket}
                />
              )}
              {currentSection === 'calendario' && (
                <CalendarCrmView
                  tickets={tickets}
                  teamProfiles={teamProfiles}
                  urgencyTags={urgencyTags}
                  onSelectTicket={setSelectedTicket}
                />
              )}
              {currentSection === 'certificacoes' && (
                <CertificationsCrud certifications={certifications} />
              )}
              {currentSection === 'residuos_tipos' && <WasteTypesCrud wasteTypes={wasteTypes} />}
              {currentSection === 'residuos_config' && (
                <WasteCollectionConfigCrud settings={wasteCollectionSettings} />
              )}
              {currentSection === 'qrcodes' && (
                <QRCodeCenter rooms={rooms} onOpenQRPageForRoom={(code) => openMaintenanceOS(code)} />
              )}
              {currentSection === 'ambientes' && (
                <EnvironmentsCrud
                  rooms={allRooms}
                  onOpenQRPageForRoom={(code) => openMaintenanceOS(code)}
                />
              )}
              {currentSection === 'etiquetas' && (
                <UrgencyTagsCrud tags={urgencyTags} certifications={certifications} />
              )}
              {currentSection === 'usuarios' && (
                <UsersCrud
                  users={teamProfiles}
                  roleDefinitions={roleDefinitions}
                  certifications={certifications}
                />
              )}
              {currentSection === 'cargos' && <RolesCrud roles={roleDefinitions} />}
              {currentSection === 'auditoria' && (
                <AuditLogsView
                  users={teamProfiles}
                  onSelectTicketId={(id) => {
                    const found = tickets.find((t) => t.id === id);
                    if (found) setSelectedTicket(found);
                  }}
                />
              )}
            </Suspense>
          </main>

          <footer className="bg-white dark:bg-[#0F172A] border-t border-[#d8d9e0] dark:border-slate-800 py-3 px-6 text-xs text-[#4b5563] dark:text-slate-400 print:hidden">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1">
              <span>
                <strong>SIG-Manut v4.2</strong> • Sistema Interno de Gestão - Manutenção • SENAI
                Ourinhos (7.94)
              </span>
              <span>PSI v.05 & LGPD • Norma FR.7.94-36</span>
            </div>
          </footer>
        </div>

        <TicketDetailModal
          isOpen={Boolean(selectedTicket)}
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          teamProfiles={teamProfiles.filter((u) => u.ativo !== false)}
          urgencyTags={urgencyTags.filter((t) => t.ativo !== false)}
          certifications={certifications}
          wasteCollectionSettings={wasteCollectionSettings}
          rooms={allRooms}
        />

        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          onOpenDemoAction={(mode) => {
            setIsSettingsOpen(false);
            setDemoAction(mode);
          }}
          pushDeviceRegistered={push.deviceRegisteredInDb}
          onSendServerTestPush={push.sendServerTestPush}
          pushState={{
            supported: push.supported,
            permission: push.permission,
            isSubscribed: push.isSubscribed,
            busy: push.busy,
            onEnable: push.enablePush,
            onTest: push.sendLocalTestNotification,
          }}
        />

        <ChangePasswordModal
          isOpen={isChangePasswordOpen}
          onClose={() => setIsChangePasswordOpen(false)}
          onSuccess={(msg) => setDemoToast(msg)}
        />

        <DemoDataModal
          mode={canManageDemoData ? demoAction : null}
          onClose={() => setDemoAction(null)}
          onCompleted={(msg) => setDemoToast(msg)}
        />
      </div>

      {/* Toast verde de confirmação do Modo Apresentação (posicionado à esquerda p/ não colidir com liveToastOverlay) */}
      {demoToast && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-[90] w-[calc(100vw-2rem)] max-w-sm bg-emerald-700 text-white border border-emerald-500 rounded-2xl shadow-2xl p-4 flex items-start gap-3 print:hidden"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-100 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 text-xs font-bold leading-snug">{demoToast}</div>
          <button
            type="button"
            onClick={() => setDemoToast(null)}
            aria-label="Fechar aviso"
            className="text-emerald-100 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {pwaPromptOverlay}
    </>
  );
}

export default App;
