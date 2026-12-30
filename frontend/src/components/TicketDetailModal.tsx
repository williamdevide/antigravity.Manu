import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  MapPin,
  Package,
  Plus,
  CheckCircle2,
  Camera,
  ShieldCheck,
  Clock,
  Tag,
  Trash2,
  Building2,
  Wrench,
  Truck,
  Recycle,
  AlertTriangle,
  Play,
  RotateCcw,
  Pause,
  Users,
  ChevronRight,
  AlertCircle,
  Printer,
  ShieldAlert,
  Lock,
  BadgeCheck,
  Calendar,
  Ban,
  Receipt,
  Check,
  ScrollText,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  Ticket,
  StatusMaterial,
  Prioridade,
  TipoAtendimento,
  UrgencyTag,
  UserProfile,
  Certification,
  WasteCollectionSettings,
  AssigneeRole,
  ArptData,
  RoomEnvironment,
  AuditLogEntry,
} from '../types';
import {
  MaintenanceService,
  DEFAULT_URGENCY_TAGS,
  DEFAULT_CERTIFICATIONS,
  DEFAULT_WASTE_COLLECTION_SETTINGS,
  validateExecutorCertifications,
} from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { compressImageFile } from '../utils/imageCompress';
import { printServiceOrderDocument } from '../utils/printOsAndArpt';
import { ArptModal } from './ArptModal';

interface TicketDetailModalProps {
  ticket: Ticket | null;
  isOpen: boolean;
  onClose: () => void;
  teamProfiles: UserProfile[];
  urgencyTags?: UrgencyTag[];
  certifications?: Certification[];
  wasteCollectionSettings?: WasteCollectionSettings;
  rooms?: RoomEnvironment[];
}

type StepId = 1 | 2 | 3 | 4;

const AUDIT_OP_BADGE: Record<string, string> = {
  INSERT: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  UPDATE: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  DELETE: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border-red-200 dark:border-red-800',
  ACTION: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

const AUDIT_SEV_STYLE: Record<string, { badge: string; dot: string }> = {
  CRITICAL: {
    badge: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border-red-300 dark:border-red-800',
    dot: 'bg-[#b01020] ring-red-200 dark:ring-red-900',
  },
  WARN: {
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-800',
    dot: 'bg-amber-500 ring-amber-200 dark:ring-amber-900',
  },
  INFO: {
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    dot: 'bg-[#004B8D] dark:bg-sky-400 ring-sky-200 dark:ring-sky-900',
  },
};

function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

const DAY_LABELS: Record<string, string> = {
  SEG: 'Seg',
  TER: 'Ter',
  QUA: 'Qua',
  QUI: 'Qui',
  SEX: 'Sex',
  SAB: 'Sáb',
  DOM: 'Dom',
};

function getInitials(nome: string): string {
  const parts = (nome || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDateBr(dateStr?: string): string {
  if (!dateStr) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(dateStr);
  return Number.isNaN(dt.getTime()) ? dateStr : dt.toLocaleString('pt-BR');
}

function formatCurrency(val?: number): string {
  return Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatTimer(startIso: string, tick: number): string {
  const sec = Math.max(0, Math.floor((tick - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({
  ticket,
  isOpen,
  onClose,
  teamProfiles,
  urgencyTags = DEFAULT_URGENCY_TAGS,
  certifications = DEFAULT_CERTIFICATIONS,
  wasteCollectionSettings = DEFAULT_WASTE_COLLECTION_SETTINGS,
  rooms = [],
}) => {
  const {
    currentUser,
    isAdmin,
    isGestao,
    isEffectiveSupervisor,
    canTriage: isSupervisor,
    canExecute,
    canApproveEquipment,
    isBackupSupervisor,
  } = useAuth();
  const canViewOsAudit = isAdmin || isGestao || isEffectiveSupervisor;
  const conclusaoFileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<StepId>(1);
  const [tick, setTick] = useState(Date.now());
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showManualHHT, setShowManualHHT] = useState(false);
  const [arptOpen, setArptOpen] = useState(false);
  const [arptLocalSaved, setArptLocalSaved] = useState<ArptData | null>(null);

  // Etapa 1 — Triagem & Designação
  const [necessidadeAvaliada, setNecessidadeAvaliada] = useState('');
  const [prioridade, setPrioridade] = useState<Prioridade>('MEDIA');
  const [tipoAtendimento, setTipoAtendimento] = useState<TipoAtendimento>('INTERNO');
  const [dataPlanejada, setDataPlanejada] = useState('');
  const [planejadoHoraInicio, setPlanejadoHoraInicio] = useState('');
  const [planejadoHoraFim, setPlanejadoHoraFim] = useState('');
  const [exigeArptManual, setExigeArptManual] = useState(false);
  const [etiquetasSelecionadas, setEtiquetasSelecionadas] = useState<string[]>([]);
  const [designados, setDesignados] = useState<
    Array<{ uid: string; nome: string; nif?: string; papel: AssigneeRole; avatarUrl?: string }>
  >([]);
  const [nrBlockError, setNrBlockError] = useState<string | null>(null);

  // Governança de Equipamento & Cotações de Terceiros
  const [authObs, setAuthObs] = useState('');
  const [showThirdPartyPanel, setShowThirdPartyPanel] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [quoteFornecedor, setQuoteFornecedor] = useState('');
  const [quoteCnpj, setQuoteCnpj] = useState('');
  const [quoteValor, setQuoteValor] = useState('');
  const [quotePrazo, setQuotePrazo] = useState('');
  const [quoteObs, setQuoteObs] = useState('');
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | undefined>(undefined);
  const [terceiroEmpresa, setTerceiroEmpresa] = useState('');
  const [terceiroSap, setTerceiroSap] = useState('');
  const [terceiroValorFinal, setTerceiroValorFinal] = useState('');
  const [terceiroInicio, setTerceiroInicio] = useState('');
  const [terceiroFim, setTerceiroFim] = useState('');

  // Etapa 2 — Execução & Materiais
  const [matDesc, setMatDesc] = useState('');
  const [matQtd, setMatQtd] = useState(1);
  const [matStatus, setMatStatus] = useState<StatusMaterial>('SOLICITADO');
  const [wlAuxiliarUid, setWlAuxiliarUid] = useState('');
  const [wlData, setWlData] = useState(new Date().toISOString().split('T')[0]);
  const [wlInicio, setWlInicio] = useState('08:00');
  const [wlTermino, setWlTermino] = useState('09:00');
  const [wlObs, setWlObs] = useState('');
  const [relatoTecnico, setRelatoTecnico] = useState('');
  const [fotosConclusao, setFotosConclusao] = useState<string[]>([]);

  // Etapa 3 — Conferência & Aprovação
  const [observacoesGestor, setObservacoesGestor] = useState('Serviço conferido e aprovado.');
  const [showReturnBox, setShowReturnBox] = useState(false);
  const [motivoDevolucao, setMotivoDevolucao] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Etapa 4 — Auditoria 360° da O.S.
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditLoadedForId, setAuditLoadedForId] = useState<string | null>(null);
  const [expandedAuditIds, setExpandedAuditIds] = useState<Record<string, boolean>>({});

  // Seleciona automaticamente a etapa certa conforme status atual da O.S.
  useEffect(() => {
    if (!ticket || !isOpen) return;
    if (ticket.status === 'aguardando_aprovacao' || ticket.status === 'finalizado' || ticket.status === 'reprovado') {
      setStep(3);
    } else if (ticket.status === 'em_execucao' || ticket.status === 'aguardando_material') {
      setStep(2);
    } else {
      setStep(1);
    }

    setNecessidadeAvaliada(ticket.necessidadeAvaliada || '');
    setPrioridade(ticket.prioridade);
    setTipoAtendimento(
      ticket.autorizacao?.status === 'APROVADO_TERCEIRO'
        ? 'EXTERNO'
        : ticket.autorizacao?.status === 'APROVADO_INTERNO'
        ? 'INTERNO'
        : ticket.tipoAtendimento,
    );
    setDataPlanejada(ticket.planejamento?.dataPlanejada || '');
    setPlanejadoHoraInicio(ticket.planejamento?.planejadoHoraInicio || '');
    setPlanejadoHoraFim(ticket.planejamento?.planejadoHoraFim || '');
    setExigeArptManual(Boolean(ticket.exigeArpt));
    setArptLocalSaved(ticket.arptDados || null);
    setEtiquetasSelecionadas(ticket.etiquetas || []);
    setDesignados(
      (ticket.tecnicosDesignados || []).map((t) => ({
        uid: t.uid,
        nome: t.nome,
        nif: t.nif,
        papel: t.papel || 'EXECUTOR',
        avatarUrl: t.avatarUrl,
      })),
    );
    setNrBlockError(null);
    setAuthObs(ticket.autorizacao?.observacoes || '');
    setShowThirdPartyPanel(ticket.status === 'em_cotacao_terceiro');
    setShowRejectBox(false);
    setRejectReason('');
    setSelectedQuoteId(undefined);
    setTerceiroEmpresa(ticket.autorizacao?.terceiroEmpresa || '');
    setTerceiroSap(ticket.autorizacao?.terceiroSapProcesso || '');
    setTerceiroValorFinal(
      ticket.autorizacao?.terceiroValorFinal ? String(ticket.autorizacao.terceiroValorFinal) : '',
    );
    setTerceiroInicio(ticket.autorizacao?.terceiroPeriodoInicio || '');
    setTerceiroFim(ticket.autorizacao?.terceiroPeriodoFim || '');
    setRelatoTecnico(ticket.execucao?.relatoTecnico || '');
    setFotosConclusao(ticket.execucao?.fotosConclusao || []);
    setShowReturnBox(false);
    setMotivoDevolucao('');
    setErro(null);
    setAuditEntries([]);
    setAuditError(null);
    setAuditLoadedForId(null);
    setExpandedAuditIds({});
    if (currentUser?.uid) setWlAuxiliarUid(currentUser.uid);
    else if (teamProfiles.length > 0) setWlAuxiliarUid(teamProfiles[0].uid);
  }, [ticket?.id, isOpen]);

  useEffect(() => {
    if (!isOpen || !ticket || ticket.status !== 'em_execucao') return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen, ticket?.status]);

  if (!isOpen || !ticket) return null;

  const isWaste = ticket.categoria === 'COLETA_RESIDUOS';
  const isTransporte = ticket.categoria === 'TRANSPORTE';
  const isUnidadeMovel = ticket.categoria === 'UNIDADE_MOVEL';
  const isEquipamento = ticket.categoria === 'EQUIPAMENTO';
  const isEquipmentBlocked =
    isEquipamento &&
    (ticket.status === 'aguardando_autorizacao' || ticket.status === 'em_cotacao_terceiro');
  const isAuthModeLocked =
    isEquipamento &&
    (ticket.autorizacao?.status === 'APROVADO_INTERNO' ||
      ticket.autorizacao?.status === 'APROVADO_TERCEIRO');
  const isClosedOrCanceled = ticket.status === 'finalizado' || ticket.status === 'cancelado';

  const residuos = ticket.residuosTipos || [];
  const hasDescricao = Boolean(ticket.descricao && ticket.descricao.trim().length > 0);
  const fallbackDescricao = isWaste
    ? 'Coleta de resíduos solicitada (sem observações adicionais).'
    : 'Sem descrição adicional registrada.';
  const isRunning = ticket.status === 'em_execucao';
  const activeStart = ticket.execucao?.emAndamentoDesde || ticket.execucao?.dataInicio;
  const horasPreview = MaintenanceService.calculateHours(wlInicio, wlTermino);

  // Calcula NRs obrigatórias e exigência automática de ARPT pelas etiquetas selecionadas
  const matchedTags = urgencyTags.filter((tag) =>
    etiquetasSelecionadas.some(
      (sel) =>
        sel.toLowerCase() === tag.nome.toLowerCase() ||
        sel.toLowerCase() === tag.id.toLowerCase() ||
        sel.toLowerCase() === tag.slug.toLowerCase(),
    ),
  );
  const requiredCertIdSet = new Set<string>();
  matchedTags.forEach((tag) => {
    (tag.requiredCertificationIds || []).forEach((id) => requiredCertIdSet.add(id));
  });
  const requiredNrs = Array.from(requiredCertIdSet).map((id) => {
    const cert = certifications.find((c) => c.id === id);
    return cert ? cert.codigo : id;
  });
  const autoRequiresArpt =
    matchedTags.some((t) => Boolean(t.exigeArpt)) ||
    Array.from(requiredCertIdSet).some((id) =>
      Boolean(certifications.find((c) => c.id === id)?.exigeArpt),
    );
  const effectiveRequiresArpt = Boolean(exigeArptManual || ticket.exigeArpt || autoRequiresArpt);

  // Verifica em tempo real quais EXECUTORes selecionados têm NR faltando/vencida
  const invalidExecutors =
    tipoAtendimento === 'INTERNO'
      ? designados
          .filter((d) => d.papel === 'EXECUTOR')
          .map((d) => {
            const prof = teamProfiles.find((p) => p.uid === d.uid);
            if (!prof) return null;
            const v = validateExecutorCertifications(
              prof,
              etiquetasSelecionadas,
              urgencyTags,
              certifications,
            );
            return v.ok ? null : { nome: d.nome, uid: d.uid, ...v };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
      : [];

  const formatCertIssues = (res: { missing: string[]; expired: string[] }) => {
    const parts: string[] = [];
    if (res.missing.length > 0) parts.push(`Faltam: ${res.missing.join(', ')}`);
    if (res.expired.length > 0) parts.push(`Vencidas: ${res.expired.join(', ')}`);
    return parts.join(' | ');
  };

  const renderResiduosBadges = () =>
    residuos.length > 0 ? (
      <div className="flex flex-wrap gap-1.5 pt-1">
        {residuos.map((resNome) => {
          const hazardous = /contaminad|perigos/i.test(resNome);
          return (
            <span
              key={resNome}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                hazardous
                  ? 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800'
                  : 'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-800'
              }`}
            >
              {hazardous ? (
                <AlertTriangle className="w-3 h-3 shrink-0" />
              ) : (
                <Recycle className="w-3 h-3 shrink-0" />
              )}
              <span>{resNome}</span>
            </span>
          );
        })}
      </div>
    ) : null;

  const toggleEtiqueta = (nome: string) => {
    if (!isSupervisor || isEquipmentBlocked) return;
    setNrBlockError(null);
    setEtiquetasSelecionadas((prev) =>
      prev.includes(nome) ? prev.filter((i) => i !== nome) : [...prev, nome],
    );
  };

  const toggleOficial = (p: UserProfile, forcedRole?: AssigneeRole) => {
    if (!isSupervisor || isEquipmentBlocked) return;
    setNrBlockError(null);
    const exists = designados.some((d) => d.uid === p.uid);
    if (exists && !forcedRole) {
      setDesignados((prev) => prev.filter((d) => d.uid !== p.uid));
      return;
    }

    const validation = validateExecutorCertifications(
      p,
      etiquetasSelecionadas,
      urgencyTags,
      certifications,
    );
    const desiredRole: AssigneeRole = forcedRole || 'EXECUTOR';

    if (desiredRole === 'EXECUTOR' && !validation.ok) {
      setNrBlockError(
        `${p.nome} não pode atuar como Executor (${formatCertIssues(validation)}). Só pode atuar como Auxiliar!`,
      );
      return;
    }

    setDesignados((prev) => {
      const idx = prev.findIndex((d) => d.uid === p.uid);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], papel: desiredRole, avatarUrl: p.avatarUrl };
        return next;
      }
      return [
        ...prev,
        { uid: p.uid, nome: p.nome, nif: p.nif, papel: desiredRole, avatarUrl: p.avatarUrl },
      ];
    });
  };

  const handleSetMemberRole = (p: UserProfile, papel: AssigneeRole) => {
    if (!isSupervisor || isEquipmentBlocked) return;
    setNrBlockError(null);
    if (papel === 'EXECUTOR') {
      const validation = validateExecutorCertifications(
        p,
        etiquetasSelecionadas,
        urgencyTags,
        certifications,
      );
      if (!validation.ok) {
        setNrBlockError(
          `${p.nome} não pode atuar como Executor (${formatCertIssues(validation)}). Só pode atuar como Auxiliar!`,
        );
        return;
      }
    }
    setDesignados((prev) =>
      prev.map((d) => (d.uid === p.uid ? { ...d, papel } : d)),
    );
  };

  const handleSaveTriagem = async () => {
    if (!currentUser || !isSupervisor || isEquipmentBlocked) return;
    setErro(null);
    setNrBlockError(null);

    if (tipoAtendimento === 'INTERNO' && invalidExecutors.length > 0) {
      const msg = invalidExecutors
        .map((ie) => `${ie.nome}: ${formatCertIssues(ie)}`)
        .join(' • ');
      setNrBlockError(
        `Triagem bloqueada! Há Executor(es) sem NR obrigatória válida: ${msg}. Altere para Auxiliar ou remova antes de salvar.`,
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await MaintenanceService.triageAndAssignTicket(
        ticket.id,
        {
          necessidadeAvaliada: necessidadeAvaliada.trim(),
          prioridade,
          tipoAtendimento,
          etiquetas: etiquetasSelecionadas,
          dataPlanejada: dataPlanejada || undefined,
          planejadoHoraInicio: planejadoHoraInicio || undefined,
          planejadoHoraFim: planejadoHoraFim || undefined,
          exigeArpt: exigeArptManual || autoRequiresArpt,
          tecnicos: tipoAtendimento === 'INTERNO' ? designados : [],
        },
        currentUser,
      );
      onClose();
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar triagem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Handlers de Governança de Equipamento ---
  const handleAuthorizeInternal = async () => {
    if (!currentUser || !canApproveEquipment) return;
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.authorizeEquipmentInternal(ticket.id, currentUser, authObs.trim() || undefined);
      setTipoAtendimento('INTERNO');
      onClose();
    } catch (err: any) {
      setErro(err.message || 'Erro ao autorizar manutenção interna.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartQuoting = async () => {
    if (!currentUser || !canApproveEquipment) return;
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.startEquipmentQuoting(ticket.id, currentUser, authObs.trim() || undefined);
      setShowThirdPartyPanel(true);
    } catch (err: any) {
      setErro(err.message || 'Erro ao iniciar cotação com terceiros.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canApproveEquipment) return;
    if (!quoteFornecedor.trim()) {
      setErro('Informe o nome do fornecedor para registrar o orçamento.');
      return;
    }
    const valorNum = Number(String(quoteValor).replace(',', '.'));
    if (Number.isNaN(valorNum) || valorNum < 0) {
      setErro('Informe um valor válido em R$.');
      return;
    }
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.addServiceOrderQuote(
        ticket.id,
        {
          fornecedor: quoteFornecedor.trim(),
          cnpj: quoteCnpj.trim() || undefined,
          valor: valorNum,
          prazoExecucao: quotePrazo.trim() || undefined,
          observacoes: quoteObs.trim() || undefined,
        },
        currentUser || undefined,
      );
      setQuoteFornecedor('');
      setQuoteCnpj('');
      setQuoteValor('');
      setQuotePrazo('');
      setQuoteObs('');
    } catch (err: any) {
      setErro(err.message || 'Erro ao registrar orçamento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteQuote = async (quoteId: string) => {
    if (!canApproveEquipment) return;
    setErro(null);
    try {
      await MaintenanceService.deleteServiceOrderQuote(quoteId, ticket.id);
      if (selectedQuoteId === quoteId) setSelectedQuoteId(undefined);
    } catch (err: any) {
      setErro(err.message || 'Erro ao remover orçamento.');
    }
  };

  const handleFinalizeThirdParty = async () => {
    if (!currentUser || !canApproveEquipment) return;
    if (!terceiroEmpresa.trim() || !terceiroSap.trim() || !terceiroValorFinal.trim() || !terceiroInicio || !terceiroFim) {
      setErro('Preencha Empresa vencedora, Nº Processo SAP, Valor Final e Período previsto (Início e Fim).');
      return;
    }
    const valorNum = Number(String(terceiroValorFinal).replace(',', '.'));
    if (Number.isNaN(valorNum) || valorNum < 0) {
      setErro('Informe um Valor Final válido.');
      return;
    }
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.finalizeEquipmentThirdParty(ticket.id, currentUser, {
        empresa: terceiroEmpresa.trim(),
        sapProcesso: terceiroSap.trim(),
        valorFinal: valorNum,
        periodoInicio: terceiroInicio,
        periodoFim: terceiroFim,
        quoteId: selectedQuoteId,
        observacoes: authObs.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setErro(err.message || 'Erro ao finalizar contratação terceirizada.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectEquipment = async () => {
    if (!currentUser || !canApproveEquipment) return;
    if (!rejectReason.trim()) {
      setErro('Informe o motivo para recusar/cancelar a solicitação.');
      return;
    }
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.rejectEquipmentAuthorization(ticket.id, currentUser, rejectReason.trim());
      onClose();
    } catch (err: any) {
      setErro(err.message || 'Erro ao recusar solicitação.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartExec = async () => {
    if (!currentUser || isEquipmentBlocked) return;
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.startExecutionSession(ticket.id, currentUser);
    } catch (err: any) {
      setErro(err.message || 'Erro ao iniciar execução.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePauseExec = async () => {
    if (!currentUser || isEquipmentBlocked) return;
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.pauseExecutionSession(
        ticket.id,
        'aguardando_material',
        currentUser,
        activeStart,
        'Pausado aguardando peça/material',
      );
    } catch (err: any) {
      setErro(err.message || 'Erro ao pausar execução.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReopenExec = async () => {
    if (!currentUser) return;
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.reopenExecutionSession(ticket.id, currentUser);
      setStep(2);
    } catch (err: any) {
      setErro(err.message || 'Erro ao reabrir O.S.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matDesc.trim()) return;
    await MaintenanceService.addMaterial(ticket.id, {
      descricao: matDesc.trim(),
      quantidade: matQtd,
      statusCompra: matStatus,
    });
    setMatDesc('');
    setMatQtd(1);
  };

  const handleAddWorkLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (horasPreview <= 0) {
      setErro('A hora de término deve ser maior que a hora de início.');
      return;
    }
    const auxProfile =
      teamProfiles.find((p) => p.uid === wlAuxiliarUid) ||
      (currentUser?.uid === wlAuxiliarUid ? currentUser : null);
    try {
      await MaintenanceService.addWorkLog(ticket.id, {
        auxiliarUid: auxProfile?.uid || currentUser?.uid,
        auxiliarNome: auxProfile?.nome || currentUser?.nome || 'Oficial',
        dataExecucao: wlData,
        horaInicio: wlInicio,
        horaTermino: wlTermino,
        observacao: wlObs.trim() || undefined,
      });
      setWlObs('');
    } catch (err: any) {
      setErro(err.message || 'Erro ao lançar HHT.');
    }
  };

  const handleConclusaoPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const next: string[] = [];
      for (const file of files.slice(0, 6 - fotosConclusao.length)) {
        const { dataUrl } = await compressImageFile(file);
        next.push(dataUrl);
      }
      setFotosConclusao((prev) => [...prev, ...next].slice(0, 6));
    } finally {
      if (conclusaoFileRef.current) conclusaoFileRef.current.value = '';
    }
  };

  const handleConcluirExecucao = async () => {
    if (!currentUser || isEquipmentBlocked) return;
    setErro(null);
    // Na coleta de resíduos, apenas a foto de comprovação é obrigatória; relato é opcional
    if (isWaste) {
      if (fotosConclusao.length === 0) {
        setErro('Para encerrar a coleta, anexe pelo menos 1 foto dos resíduos coletados.');
        return;
      }
    } else if (fotosConclusao.length === 0 || relatoTecnico.trim().length < 3) {
      setErro('Para encerrar a execução, anexe pelo menos 1 foto e preencha o relato técnico.');
      return;
    }
    setIsSubmitting(true);
    try {
      await MaintenanceService.completeExecution(
        ticket.id,
        relatoTecnico.trim(),
        fotosConclusao,
        currentUser,
        activeStart,
        { relatoOpcional: isWaste },
      );
      setStep(3);
    } catch (err: any) {
      setErro(err.message || 'Erro ao concluir execução.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAprovar = async () => {
    if (!currentUser || !isSupervisor) return;
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.validateTicket(
        ticket.id,
        'APROVADO',
        observacoesGestor.trim() || 'Serviço conferido e aprovado.',
        currentUser,
      );
      onClose();
    } catch (err: any) {
      setErro(err.message || 'Erro ao aprovar O.S.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDevolver = async () => {
    if (!currentUser || !isSupervisor) return;
    if (!motivoDevolucao.trim()) {
      setErro('Informe o motivo ou ajuste necessário para devolver a O.S.');
      return;
    }
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.validateTicket(
        ticket.id,
        'PENDENCIAS',
        motivoDevolucao.trim(),
        currentUser,
      );
      onClose();
    } catch (err: any) {
      setErro(err.message || 'Erro ao devolver O.S.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const CategoryIcon =
    ticket.categoria === 'EQUIPAMENTO'
      ? Wrench
      : ticket.categoria === 'UNIDADE_MOVEL'
      ? Truck
      : ticket.categoria === 'TRANSPORTE'
      ? Package
      : isWaste
      ? Recycle
      : Building2;

  const categoryLabel = isWaste
    ? 'Coleta Resíduos'
    : isTransporte
    ? 'Transporte'
    : isUnidadeMovel
    ? 'Unid. Móvel'
    : ticket.categoria.replace('_', ' ');

  const loadAuditTrail = async (ticketId: string) => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const data = await MaintenanceService.getServiceOrderAuditTrail(ticketId);
      setAuditEntries(data);
      setAuditLoadedForId(ticketId);
    } catch (err: any) {
      setAuditError(err?.message || 'Erro ao carregar histórico de auditoria.');
    } finally {
      setAuditLoading(false);
    }
  };

  const toggleAuditExpand = (id: string) => {
    setExpandedAuditIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const steps: Array<{ id: StepId; label: string; desc: string }> = [
    { id: 1, label: 'Triagem', desc: isEquipmentBlocked ? 'Aguard. Gestão' : 'Urgência e equipe' },
    { id: 2, label: 'Execução', desc: isRunning ? 'Cronômetro ativo' : 'Tempo e fotos' },
    { id: 3, label: 'Aprovação', desc: 'Antes × Depois' },
    ...(canViewOsAudit ? [{ id: 4 as StepId, label: 'Auditoria', desc: 'Histórico 360°' }] : []),
  ];

  const resolvedSap =
    ticket.ambiente.localizacaoSap ||
    rooms.find(
      (r) => r.id === ticket.ambiente.localId || r.codigo === ticket.ambiente.codigo,
    )?.localizacaoSap;
  const printableTicket = resolvedSap
    ? { ...ticket, ambiente: { ...ticket.ambiente, localizacaoSap: resolvedSap } }
    : ticket;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-[#d8d9e0] dark:border-slate-800 overflow-hidden my-4">
        {/* Cabeçalho Compacto */}
        <div className="bg-[#b01020] px-5 py-3.5 text-white flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-black text-base sm:text-lg font-mono">{ticket.numeroOS}</h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-black/20 px-2 py-0.5 rounded-full">
                <CategoryIcon className="w-3 h-3" />
                {categoryLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-white/15 px-2 py-0.5 rounded-full">
                <Clock className="w-3 h-3" />
                {isRunning && activeStart ? formatTimer(activeStart, tick) : `${(ticket.totalHHT || 0).toFixed(2)}h`}
              </span>
              {effectiveRequiresArpt && (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-400 text-amber-950 px-2 py-0.5 rounded-full">
                  <ShieldAlert className="w-3 h-3" />
                  ARPT
                </span>
              )}
              {isBackupSupervisor && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/90 text-white px-2 py-0.5 rounded-full">
                  <BadgeCheck className="w-3 h-3" />
                  Atuando como Supervisor Reserva
                </span>
              )}
            </div>
            <p className="text-xs text-red-100 truncate mt-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>
                {ticket.ambiente.localNome} • {ticket.ambiente.bloco} • {ticket.solicitante.nome}
              </span>
            </p>
            {resolvedSap && (
              <p className="text-[10px] font-mono text-red-100/90 mt-0.5 truncate" title={resolvedSap}>
                {resolvedSap}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                printServiceOrderDocument(printableTicket, {
                  urgencyTags,
                  wasteConfig: wasteCollectionSettings,
                });
                void MaintenanceService.logOperationalEvent({
                  acao: 'IMPRESSAO_OS',
                  modulo: 'DOCUMENTOS',
                  entidade: 'service_orders',
                  entidadeId: ticket.id,
                  entidadeLabel: ticket.numeroOS,
                  serviceOrderId: ticket.id,
                  severidade: 'INFO',
                });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer transition-colors"
              title="Imprimir Ordem de Serviço"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Imprimir O.S.</span>
            </button>
            {effectiveRequiresArpt && (
              <button
                type="button"
                onClick={() => setArptOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer transition-colors"
                title="Preencher / Imprimir Análise de Risco (ARPT)"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>ARPT</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela"
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Stepper Visual de Etapas */}
        <div
          className={`grid border-b border-[#d8d9e0] dark:border-slate-800 bg-slate-50 dark:bg-slate-900 ${
            steps.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {steps.map((s, idx) => {
            const active = step === s.id;
            return (
              <button
                type="button"
                key={s.id}
                onClick={() => {
                  setStep(s.id);
                  if (s.id === 4 && canViewOsAudit && auditLoadedForId !== ticket.id) {
                    void loadAuditTrail(ticket.id);
                  }
                }}
                className={`relative py-3 px-2 sm:px-4 flex items-center justify-center sm:justify-start gap-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#111827] text-[#b01020] dark:text-red-400 border-b-2 border-[#b01020]'
                    : 'text-[#4b5563] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#b01020] text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.id === 4 ? <ScrollText className="w-3.5 h-3.5" /> : s.id}
                </span>
                <div className="hidden sm:block min-w-0">
                  <div className="text-xs font-extrabold leading-none">{s.label}</div>
                  <div className="text-[10px] opacity-80 mt-0.5 truncate">{s.desc}</div>
                </div>
                <span className="sm:hidden text-[11px] font-extrabold truncate">{s.label}</span>
                {idx < steps.length - 1 && (
                  <ChevronRight className="w-3.5 h-3.5 opacity-30 hidden md:block ml-auto" />
                )}
              </button>
            );
          })}
        </div>

        {/* Conteúdo */}
        <div className="p-4 sm:p-6 max-h-[72vh] overflow-y-auto space-y-4 text-sm">
          {erro && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {/* ETAPA 1: TRIAGEM & DESIGNAÇÃO (Com resumo do problema e fotos visíveis!) */}
          {step === 1 && (
            <div className="space-y-4">
              {/* Resumo rápido da abertura */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-[#d8d9e0] dark:border-slate-700 flex flex-col sm:flex-row gap-3">
                <div className="flex-1 space-y-1.5 text-xs">
                  <div className="font-extrabold uppercase text-[#4b5563] dark:text-slate-400">
                    Solicitação ({ticket.finalidade})
                  </div>
                  {renderResiduosBadges()}
                  <p className="text-sm font-medium text-[#0f172a] dark:text-slate-100 leading-snug">
                    {hasDescricao ? (
                      ticket.descricao
                    ) : (
                      <span className="italic font-normal text-[#64748b] dark:text-slate-400">
                        {fallbackDescricao}
                      </span>
                    )}
                  </p>
                  {ticket.equipamento?.nome && (
                    <div className="text-[#004B8D] dark:text-sky-400 font-semibold">
                      Equipamento: {ticket.equipamento.nome}
                      {ticket.equipamento.patrimonio ? ` (${ticket.equipamento.patrimonio})` : ''}
                    </div>
                  )}
                  <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                    Por {ticket.solicitante.nome} (NIF {ticket.solicitante.nif}) •{' '}
                    {new Date(ticket.criadoEm).toLocaleString('pt-BR')}
                  </div>
                </div>
                {ticket.fotosAvaria.length > 0 && (
                  <div className="flex gap-1.5 shrink-0">
                    {ticket.fotosAvaria.slice(0, 3).map((url, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => setLightboxUrl(url)}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-[#d8d9e0] dark:border-slate-700 cursor-pointer"
                      >
                        <img src={url} alt={`Antes ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Blocos Específicos por Categoria */}
              {isWaste && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                  <Clock className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  <span>
                    <strong>Dias/horários permitidos de coleta:</strong>{' '}
                    {(wasteCollectionSettings.diasSemana || []).map((d) => DAY_LABELS[d.toUpperCase()] || d).join(', ')} •{' '}
                    <strong className="font-mono">
                      {wasteCollectionSettings.horarioInicio}–{wasteCollectionSettings.horarioFim}
                    </strong>
                    {wasteCollectionSettings.janelasExtras ? ` • ${wasteCollectionSettings.janelasExtras}` : ''}
                  </span>
                </div>
              )}

              {isUnidadeMovel && ticket.unidadeMovel && (ticket.unidadeMovel.local || ticket.unidadeMovel.dataChegada || ticket.unidadeMovel.dataInstalacao || ticket.unidadeMovel.dataDesinstalacao || ticket.unidadeMovel.dataSaida) && (
                <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800 text-xs space-y-1">
                  <div className="font-extrabold uppercase text-[#004B8D] dark:text-sky-300 flex items-center gap-1.5">
                    <Truck className="w-4 h-4" />
                    <span>Cronograma Unidade Móvel ({ticket.finalidade})</span>
                  </div>
                  {ticket.unidadeMovel.local && (
                    <div><strong>Local:</strong> {ticket.unidadeMovel.local}</div>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {ticket.unidadeMovel.dataChegada && (
                      <span><strong>Chegada:</strong> {formatDateBr(ticket.unidadeMovel.dataChegada)}</span>
                    )}
                    {ticket.unidadeMovel.dataInstalacao && (
                      <span><strong>Instalação:</strong> {formatDateBr(ticket.unidadeMovel.dataInstalacao)}</span>
                    )}
                    {ticket.unidadeMovel.dataDesinstalacao && (
                      <span><strong>Desinstalação:</strong> {formatDateBr(ticket.unidadeMovel.dataDesinstalacao)}</span>
                    )}
                    {ticket.unidadeMovel.dataSaida && (
                      <span><strong>Saída:</strong> {formatDateBr(ticket.unidadeMovel.dataSaida)}</span>
                    )}
                  </div>
                </div>
              )}

              {isTransporte && ticket.transporte && (
                <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-800 text-xs space-y-1">
                  <div className="font-extrabold uppercase text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                    <Package className="w-4 h-4" />
                    <span>Dados de Transporte — {ticket.transporte.tipoCarga || 'CARGA'}</span>
                  </div>
                  <div>
                    <strong>Descrição:</strong> {ticket.transporte.descricao || '—'}
                    {ticket.transporte.patrimonio ? ` • Patrimônio: ${ticket.transporte.patrimonio}` : ''}
                  </div>
                  <div>
                    <strong>Trajeto:</strong> {ticket.transporte.origem || '—'} → {ticket.transporte.destino || '—'}
                  </div>
                  {ticket.transporte.dataHora && (
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <strong>Previsão de carga:</strong> {formatDateBr(ticket.transporte.dataHora)}
                    </div>
                  )}
                </div>
              )}

              {/* BLOCO DE GOVERNANÇA DE EQUIPAMENTO & ORÇAMENTOS */}
              {isEquipamento && (
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isEquipmentBlocked
                      ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800'
                      : ticket.autorizacao?.status === 'RECUSADO'
                      ? 'bg-red-50/70 dark:bg-red-950/25 border-red-300 dark:border-red-800'
                      : ticket.autorizacao?.status === 'APROVADO_INTERNO' || ticket.autorizacao?.status === 'APROVADO_TERCEIRO'
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-[#d8d9e0] dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase">
                      {isEquipmentBlocked ? (
                        <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      )}
                      <span>Governança de Equipamento</span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900 border border-current/20">
                      {ticket.status === 'em_cotacao_terceiro'
                        ? 'Em Cotação de Terceiros'
                        : ticket.autorizacao?.status === 'APROVADO_INTERNO'
                        ? 'Autorizado: Manutenção Interna'
                        : ticket.autorizacao?.status === 'APROVADO_TERCEIRO'
                        ? 'Finalizado: Empresa Terceira'
                        : ticket.autorizacao?.status === 'RECUSADO'
                        ? 'Recusado pela Gestão'
                        : 'Aguardando Autorização'}
                    </span>
                  </div>

                  {isEquipmentBlocked && !canApproveEquipment && (
                    <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 font-semibold">
                      Aguardando autorização da Gestão responsável para liberar atendimento. Triagem, atribuição e execução ficam bloqueadas até a decisão.
                    </div>
                  )}

                  {/* Decisão da Gestão */}
                  {isEquipmentBlocked && canApproveEquipment && (
                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-bold mb-1">Observações da Gestão (opcional)</label>
                        <input
                          type="text"
                          value={authObs}
                          onChange={(e) => setAuthObs(e.target.value)}
                          placeholder="Justificativa ou orientação para o supervisor..."
                          className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={handleAuthorizeInternal}
                          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Autorizar Manutenção Interna</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => {
                            if (ticket.status !== 'em_cotacao_terceiro') {
                              handleStartQuoting();
                            } else {
                              setShowThirdPartyPanel((v) => !v);
                            }
                          }}
                          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Receipt className="w-4 h-4" />
                          <span>
                            {ticket.status === 'em_cotacao_terceiro'
                              ? 'Gerenciar Orçamentos / Empresa Terceira'
                              : 'Contratação de Empresa Terceira'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setShowRejectBox((v) => !v)}
                          className="px-4 py-2.5 rounded-xl border border-red-300 dark:border-red-800 text-[#b01020] dark:text-red-400 font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Ban className="w-4 h-4" />
                          <span>Recusar / Cancelar</span>
                        </button>
                      </div>

                      {showRejectBox && (
                        <div className="p-3 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900 space-y-2">
                          <textarea
                            rows={2}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Informe o motivo da recusa ou cancelamento..."
                            className="w-full p-2 rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-xs"
                          />
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={handleRejectEquipment}
                            className="px-4 py-2 rounded-lg bg-[#b01020] text-white font-bold cursor-pointer"
                          >
                            Confirmar Recusa / Cancelamento
                          </button>
                        </div>
                      )}

                      {(showThirdPartyPanel || ticket.status === 'em_cotacao_terceiro') && (
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-violet-300 dark:border-violet-800 space-y-3">
                          <div className="font-extrabold uppercase text-violet-800 dark:text-violet-300 flex items-center gap-1.5">
                            <Receipt className="w-4 h-4" />
                            <span>Orçamentos / Cotações ({(ticket.autorizacao?.quotes || []).length})</span>
                          </div>

                          <form onSubmit={handleAddQuote} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                            <div className="sm:col-span-2">
                              <label className="block text-[10px] font-bold mb-0.5">Fornecedor *</label>
                              <input
                                type="text"
                                value={quoteFornecedor}
                                onChange={(e) => setQuoteFornecedor(e.target.value)}
                                placeholder="Nome da empresa"
                                className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold mb-0.5">CNPJ</label>
                              <input
                                type="text"
                                value={quoteCnpj}
                                onChange={(e) => setQuoteCnpj(e.target.value)}
                                placeholder="00.000.000/0001-00"
                                className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold mb-0.5">Valor (R$) *</label>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={quoteValor}
                                onChange={(e) => setQuoteValor(e.target.value)}
                                placeholder="0.00"
                                className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold mb-0.5">Prazo</label>
                              <input
                                type="text"
                                value={quotePrazo}
                                onChange={(e) => setQuotePrazo(e.target.value)}
                                placeholder="Ex: 5 dias"
                                className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={isSubmitting}
                              className="p-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add
                            </button>
                            <div className="sm:col-span-6">
                              <input
                                type="text"
                                value={quoteObs}
                                onChange={(e) => setQuoteObs(e.target.value)}
                                placeholder="Observações da cotação (opcional)..."
                                className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </div>
                          </form>

                          {(ticket.autorizacao?.quotes || []).length > 0 && (
                            <div className="space-y-1.5">
                              {(ticket.autorizacao?.quotes || []).map((q) => {
                                const isChosen = selectedQuoteId === q.id || q.selecionada;
                                return (
                                  <div
                                    key={q.id}
                                    className={`p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                                      isChosen
                                        ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/40'
                                        : 'border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="font-bold">
                                        {q.fornecedor} {q.cnpj ? `• ${q.cnpj}` : ''}
                                      </div>
                                      <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                                        <strong className="font-mono text-violet-700 dark:text-violet-300">{formatCurrency(q.valor)}</strong>
                                        {q.prazoExecucao ? ` • Prazo: ${q.prazoExecucao}` : ''}
                                        {q.observacoes ? ` • ${q.observacoes}` : ''}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedQuoteId(q.id);
                                          setTerceiroEmpresa(q.fornecedor);
                                          setTerceiroValorFinal(String(q.valor));
                                        }}
                                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                                          isChosen
                                            ? 'bg-violet-600 text-white'
                                            : 'border border-violet-300 text-violet-700 dark:text-violet-300'
                                        }`}
                                      >
                                        <Check className="w-3 h-3" />
                                        {isChosen ? 'Selecionada' : 'Usar'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteQuote(q.id)}
                                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                        title="Excluir cotação"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Finalização obrigatória com empresa vencedora + SAP + valor + período */}
                          <div className="pt-2 border-t border-violet-200 dark:border-violet-800 space-y-2">
                            <div className="font-extrabold text-[11px] uppercase text-violet-800 dark:text-violet-300">
                              Aprovar Contratação e Liberar / Finalizar Terceiro
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-bold mb-0.5">Empresa Vencedora *</label>
                                <input
                                  type="text"
                                  value={terceiroEmpresa}
                                  onChange={(e) => setTerceiroEmpresa(e.target.value)}
                                  placeholder="Razão social / nome fantasia"
                                  className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold mb-0.5">Nº Processo de Compra SAP *</label>
                                <input
                                  type="text"
                                  value={terceiroSap}
                                  onChange={(e) => setTerceiroSap(e.target.value)}
                                  placeholder="Ex: 4500123456"
                                  className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold mb-0.5">Valor Final (R$) *</label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={terceiroValorFinal}
                                  onChange={(e) => setTerceiroValorFinal(e.target.value)}
                                  placeholder="0.00"
                                  className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] font-bold mb-0.5">Início Previsto *</label>
                                  <input
                                    type="date"
                                    value={terceiroInicio}
                                    onChange={(e) => setTerceiroInicio(e.target.value)}
                                    className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold mb-0.5">Fim Previsto *</label>
                                  <input
                                    type="date"
                                    value={terceiroFim}
                                    onChange={(e) => setTerceiroFim(e.target.value)}
                                    className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-950"
                                  />
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={handleFinalizeThirdParty}
                              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <ShieldCheck className="w-4 h-4" />
                              <span>Confirmar Contratação Terceira</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Resumo quando já autorizado ou recusado */}
                  {!isEquipmentBlocked && ticket.autorizacao && ticket.autorizacao.status !== 'NAO_APLICAVEL' && ticket.autorizacao.status !== 'PENDENTE' && (
                    <div className="text-xs space-y-1 text-[#374151] dark:text-slate-200">
                      <div>
                        <strong>Decisão por:</strong> {ticket.autorizacao.autorizadoPorNome || 'Gestão'}
                        {ticket.autorizacao.autorizadoEm ? ` em ${formatDateBr(ticket.autorizacao.autorizadoEm)}` : ''}
                      </div>
                      {ticket.autorizacao.status === 'APROVADO_TERCEIRO' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
                          <div><strong>Empresa:</strong> {ticket.autorizacao.terceiroEmpresa || '—'}</div>
                          <div><strong>SAP:</strong> <span className="font-mono">{ticket.autorizacao.terceiroSapProcesso || '—'}</span></div>
                          <div><strong>Valor Final:</strong> <span className="font-mono">{formatCurrency(ticket.autorizacao.terceiroValorFinal)}</span></div>
                          <div>
                            <strong>Período:</strong> {formatDateBr(ticket.autorizacao.terceiroPeriodoInicio)} → {formatDateBr(ticket.autorizacao.terceiroPeriodoFim)}
                          </div>
                        </div>
                      )}
                      {ticket.autorizacao.observacoes && (
                        <div><strong>Observações:</strong> {ticket.autorizacao.observacoes}</div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Prioridade em chips diretos */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold uppercase text-[#4b5563] dark:text-slate-400">
                  Prioridade
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['BAIXA', 'MEDIA', 'ALTA', 'URGENTE', 'EMERGENCIA'] as Prioridade[]).map((p) => {
                    const active = prioridade === p;
                    return (
                      <button
                        type="button"
                        key={p}
                        disabled={!isSupervisor || isEquipmentBlocked}
                        onClick={() => setPrioridade(p)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer disabled:cursor-default ${
                          active
                            ? p === 'URGENTE' || p === 'EMERGENCIA'
                              ? 'bg-[#b01020] text-white border-[#b01020]'
                              : 'bg-[#004B8D] text-white border-[#004B8D]'
                            : 'border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Etiquetas coloridas */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-extrabold uppercase text-[#4b5563] dark:text-slate-400">
                    Etiquetas de Classificação
                  </label>
                  {requiredNrs.length > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                      NRs exigidas: {requiredNrs.join(', ')}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {urgencyTags.map((tag) => {
                    const active = etiquetasSelecionadas.includes(tag.nome);
                    return (
                      <button
                        type="button"
                        key={tag.id}
                        disabled={!isSupervisor || isEquipmentBlocked}
                        onClick={() => toggleEtiqueta(tag.nome)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer disabled:cursor-default ${
                          active
                            ? 'text-white border-transparent shadow-xs'
                            : 'border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300'
                        }`}
                        style={active ? { backgroundColor: tag.corHex } : undefined}
                      >
                        <Tag className="w-3 h-3" />
                        <span>{tag.nome}</span>
                        {tag.exigeArpt && (
                          <span className={`text-[9px] font-black px-1 rounded ${active ? 'bg-black/25' : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'}`}>
                            ARPT
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tipo de Atendimento + Planejamento + ARPT */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="sm:col-span-4">
                  <label className="block font-bold mb-1">Tipo de Atendimento</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['INTERNO', 'EXTERNO'] as TipoAtendimento[]).map((mode) => {
                      const active = tipoAtendimento === mode;
                      return (
                        <button
                          type="button"
                          key={mode}
                          disabled={!isSupervisor || isEquipmentBlocked || isAuthModeLocked}
                          onClick={() => {
                            setTipoAtendimento(mode);
                            setNrBlockError(null);
                          }}
                          className={`py-2 px-3 rounded-xl border font-bold text-xs cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
                            active
                              ? 'bg-[#004B8D] text-white border-[#004B8D]'
                              : 'border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300'
                          }`}
                        >
                          {mode === 'INTERNO' ? 'Equipe Interna' : 'Empresa Externa (Terceiro)'}
                        </button>
                      );
                    })}
                  </div>
                  {isAuthModeLocked && (
                    <p className="text-[10.5px] text-emerald-700 dark:text-emerald-400 mt-1 font-semibold">
                      Definido pela autorização da Gestão responsável (bloqueado para alteração).
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-bold mb-1">Data Planejada</label>
                  <input
                    type="date"
                    disabled={!isSupervisor || isEquipmentBlocked}
                    value={dataPlanejada}
                    onChange={(e) => setDataPlanejada(e.target.value)}
                    className="w-full p-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Hora Início</label>
                  <input
                    type="time"
                    disabled={!isSupervisor || isEquipmentBlocked}
                    value={planejadoHoraInicio}
                    onChange={(e) => setPlanejadoHoraInicio(e.target.value)}
                    className="w-full p-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Hora Fim</label>
                  <input
                    type="time"
                    disabled={!isSupervisor || isEquipmentBlocked}
                    value={planejadoHoraFim}
                    onChange={(e) => setPlanejadoHoraFim(e.target.value)}
                    className="w-full p-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="flex items-end">
                  <label className="w-full p-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-amber-50/50 dark:bg-amber-950/20 flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      disabled={!isSupervisor || isEquipmentBlocked}
                      checked={exigeArptManual || autoRequiresArpt}
                      onChange={(e) => setExigeArptManual(e.target.checked)}
                      className="rounded accent-amber-600"
                    />
                    <span className="font-bold text-amber-900 dark:text-amber-200 leading-tight">
                      Exige ARPT
                      {autoRequiresArpt && (
                        <span className="block text-[9px] font-semibold opacity-80">Auto pela etiqueta/NR</span>
                      )}
                    </span>
                  </label>
                </div>
              </div>

              {/* Oficiais designados (quando INTERNO) */}
              {tipoAtendimento === 'INTERNO' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-extrabold uppercase text-[#4b5563] dark:text-slate-400 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      <span>Designar Equipe (Executor × Auxiliar)</span>
                    </label>
                    <span className="text-[10.5px] text-[#4b5563] dark:text-slate-400">
                      Executores exigem NRs válidas para as etiquetas selecionadas
                    </span>
                  </div>

                  {nrBlockError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-400 dark:border-red-700 text-red-900 dark:text-red-200 text-xs font-bold flex items-start gap-2"
                    >
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#b01020] dark:text-red-400" />
                      <span>{nrBlockError}</span>
                    </div>
                  )}

                  {invalidExecutors.length > 0 && !nrBlockError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-start gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <span>
                        Atenção: {invalidExecutors.map((i) => `${i.nome} (${formatCertIssues(i)})`).join(' • ')}. Só pode atuar como Auxiliar!
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {teamProfiles
                      .filter((p) => ['auxiliar', 'supervisor', 'admin'].includes(p.role))
                      .map((p) => {
                        const assigned = designados.find((d) => d.uid === p.uid);
                        const selected = Boolean(assigned);
                        const certCheck = validateExecutorCertifications(
                          p,
                          etiquetasSelecionadas,
                          urgencyTags,
                          certifications,
                        );
                        const isInvalidSelectedExec = selected && assigned?.papel === 'EXECUTOR' && !certCheck.ok;
                        return (
                          <div
                            key={p.uid}
                            className={`p-2.5 rounded-xl border transition-all space-y-2 ${
                              isInvalidSelectedExec
                                ? 'border-red-500 bg-red-50/80 dark:bg-red-950/40'
                                : selected
                                ? 'border-[#b01020] bg-red-50/50 dark:bg-red-950/25'
                                : 'border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900'
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!isSupervisor || isEquipmentBlocked}
                              onClick={() => toggleOficial(p)}
                              className="w-full text-left flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-8 h-8 rounded-full bg-[#004B8D] text-white text-[10px] font-black flex items-center justify-center overflow-hidden shrink-0">
                                  {p.avatarUrl ? (
                                    <img src={p.avatarUrl} alt={p.nome} className="w-full h-full object-cover" />
                                  ) : (
                                    <span>{getInitials(p.nome)}</span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">{p.nome}</div>
                                  <div className="text-[10px] text-[#4b5563] dark:text-slate-400 truncate">
                                    {p.cargo || p.especialidade || p.setor || `NIF ${p.nif}`}
                                  </div>
                                </div>
                              </div>
                              {selected && (
                                <CheckCircle2 className="w-4 h-4 text-[#b01020] dark:text-red-400 shrink-0" />
                              )}
                            </button>

                            {!certCheck.ok && requiredNrs.length > 0 && (
                              <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-950/50 px-2 py-1 rounded-lg space-y-1">
                                <div>
                                  NR pendente: {formatCertIssues(certCheck)}
                                </div>
                                {!selected && isSupervisor && !isEquipmentBlocked && (
                                  <button
                                    type="button"
                                    onClick={() => toggleOficial(p, 'AUXILIAR')}
                                    className="font-extrabold underline text-[#004B8D] dark:text-sky-300 cursor-pointer"
                                  >
                                    + Adicionar como Auxiliar
                                  </button>
                                )}
                              </div>
                            )}

                            {selected && (
                              <div className="grid grid-cols-2 gap-1 pt-0.5">
                                {(['EXECUTOR', 'AUXILIAR'] as AssigneeRole[]).map((papel) => {
                                  const isRoleActive = assigned?.papel === papel;
                                  return (
                                    <button
                                      type="button"
                                      key={papel}
                                      disabled={!isSupervisor || isEquipmentBlocked}
                                      onClick={() => handleSetMemberRole(p, papel)}
                                      className={`py-1 rounded-lg text-[10px] font-extrabold border transition-all cursor-pointer disabled:cursor-default ${
                                        isRoleActive
                                          ? papel === 'EXECUTOR'
                                            ? certCheck.ok
                                              ? 'bg-emerald-600 text-white border-emerald-600'
                                              : 'bg-red-600 text-white border-red-600'
                                            : 'bg-slate-700 text-white border-slate-700'
                                          : 'border-[#d8d9e0] dark:border-slate-700 text-[#4b5563] dark:text-slate-300'
                                      }`}
                                    >
                                      {papel === 'EXECUTOR' ? 'Executor' : 'Auxiliar'}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Orientação */}
              <div className="text-xs">
                <label className="block font-bold mb-1">Orientação técnica ao oficial (opcional)</label>
                <input
                  type="text"
                  disabled={!isSupervisor || isEquipmentBlocked}
                  value={necessidadeAvaliada}
                  onChange={(e) => setNecessidadeAvaliada(e.target.value)}
                  placeholder="Ex: Verificar disjuntor Q2 antes de substituir o relé..."
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                />
              </div>

              {isSupervisor && !isEquipmentBlocked && !isClosedOrCanceled && (
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#d8d9e0] dark:border-slate-800">
                  <button
                    type="button"
                    disabled={isSubmitting || invalidExecutors.length > 0}
                    onClick={handleSaveTriagem}
                    className="px-6 py-3 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSubmitting ? 'Salvando...' : 'Designar Equipe e Liberar O.S.'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ETAPA 2: EXECUÇÃO, CRONÔMETRO & MATERIAIS */}
          {step === 2 && (
            <div className="space-y-4">
              {isEquipmentBlocked && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                  <span>
                    Execução bloqueada: esta O.S. de Equipamento aguarda autorização da Gestão responsável na etapa 1 (Triagem).
                  </span>
                </div>
              )}
              {/* Barra de controle rápido do cronômetro */}
              <div
                className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                  isRunning
                    ? 'bg-[#004B8D] text-white border-[#004B8D]'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-[#d8d9e0] dark:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Clock className={`w-6 h-6 ${isRunning ? 'animate-pulse text-sky-200' : 'text-[#004B8D] dark:text-sky-400'}`} />
                  <div>
                    <div className={`text-[10px] font-bold uppercase ${isRunning ? 'text-sky-200' : 'text-[#4b5563] dark:text-slate-400'}`}>
                      {isRunning ? 'Cronômetro rodando' : 'HHT acumulada'}
                    </div>
                    <div className="font-mono text-2xl font-black">
                      {isRunning && activeStart
                        ? formatTimer(activeStart, tick)
                        : `${(ticket.totalHHT || 0).toFixed(2)}h`}
                    </div>
                  </div>
                </div>

                {canExecute && !isEquipmentBlocked && !isClosedOrCanceled && (
                  <div className="flex flex-wrap gap-2">
                    {!isRunning ? (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleStartExec}
                        className="px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        <span>Iniciar Execução</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handlePauseExec}
                        className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pause className="w-4 h-4" />
                        <span>Pausar (Aguard. Peça)</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Contexto rápido de resíduos na Etapa 2 */}
              {residuos.length > 0 && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-[#d8d9e0] dark:border-slate-700 space-y-1.5 text-xs">
                  <div className="font-extrabold uppercase text-[#4b5563] dark:text-slate-400">
                    Resíduos desta Coleta
                  </div>
                  {renderResiduosBadges()}
                  {!hasDescricao && (
                    <p className="italic text-[#64748b] dark:text-slate-400">{fallbackDescricao}</p>
                  )}
                </div>
              )}

              {/* Relato e Fotos de Conclusão */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-1">
                    {isWaste ? 'Observações da coleta (opcional)' : 'Relato do Serviço Realizado *'}
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canExecute || ticket.status === 'finalizado'}
                    value={relatoTecnico}
                    onChange={(e) => setRelatoTecnico(e.target.value)}
                    placeholder={
                      isWaste
                        ? 'Opcional: destinação, volume aproximado ou observações de segurança...'
                        : 'Descreva o que foi executado...'
                    }
                    className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
                      {isWaste
                        ? `Fotos dos Resíduos Coletados (${fotosConclusao.length}/6) *`
                        : `Fotos Depois (${fotosConclusao.length}/6) *`}
                    </span>
                    {canExecute && ticket.status !== 'finalizado' && (
                      <>
                        <input
                          ref={conclusaoFileRef}
                          type="file"
                          accept="image/*"
                          multiple
                          capture="environment"
                          onChange={handleConclusaoPhoto}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => conclusaoFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#b01020]" />
                          <span>Adicionar Fotos</span>
                        </button>
                      </>
                    )}
                  </div>
                  {fotosConclusao.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {fotosConclusao.map((src, i) => (
                        <div key={i} className="relative aspect-square rounded-lg overflow-hidden border">
                          <img src={src} alt={`Depois ${i + 1}`} className="w-full h-full object-cover" />
                          {canExecute && ticket.status !== 'finalizado' && (
                            <button
                              type="button"
                              onClick={() => setFotosConclusao((p) => p.filter((_, idx) => idx !== i))}
                              className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/75 text-white rounded-full flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Materiais */}
              <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 p-3.5 space-y-2.5">
                <div className="text-xs font-bold uppercase flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
                  <span>Materiais ({ticket.materiais.length})</span>
                </div>
                {canExecute && ticket.status !== 'finalizado' && (
                  <form onSubmit={handleAddMaterial} className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={matDesc}
                      onChange={(e) => setMatDesc(e.target.value)}
                      placeholder="Adicionar peça/material..."
                      className="flex-1 min-w-[160px] p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <input
                      type="number"
                      min="1"
                      value={matQtd}
                      onChange={(e) => setMatQtd(Number(e.target.value))}
                      className="w-16 p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-center"
                    />
                    <select
                      value={matStatus}
                      onChange={(e) => setMatStatus(e.target.value as StatusMaterial)}
                      className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="SOLICITADO">Solicitado</option>
                      <option value="COMPRADO">Comprado</option>
                      <option value="DISPONIVEL_ESTOQUE">Estoque</option>
                      <option value="UTILIZADO">Utilizado</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg bg-[#004B8D] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </form>
                )}
                {ticket.materiais.length > 0 && (
                  <div className="space-y-1">
                    {ticket.materiais.map((m) => (
                      <div key={m.id} className="text-xs flex justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                        <span>{m.quantidade}x {m.descricao}</span>
                        <span className="font-bold text-[10px] uppercase">{m.statusCompra.replace('_', ' ')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Apontamentos HHT (lista + manual colapsável) */}
              <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase">
                    Histórico de Horas ({ticket.workLogs.length}) • Total {(ticket.totalHHT || 0).toFixed(2)}h
                  </span>
                  {canExecute && ticket.status !== 'finalizado' && (
                    <button
                      type="button"
                      onClick={() => setShowManualHHT((v) => !v)}
                      className="text-xs font-bold text-[#004B8D] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      {showManualHHT ? 'Ocultar manual' : '+ Apontamento manual'}
                    </button>
                  )}
                </div>

                {showManualHHT && canExecute && ticket.status !== 'finalizado' && (
                  <form onSubmit={handleAddWorkLog} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs items-end">
                    <select
                      value={wlAuxiliarUid}
                      onChange={(e) => setWlAuxiliarUid(e.target.value)}
                      className="col-span-2 p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {teamProfiles.map((p) => (
                        <option key={p.uid} value={p.uid}>{p.nome}</option>
                      ))}
                    </select>
                    <input type="date" value={wlData} onChange={(e) => setWlData(e.target.value)} className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900" />
                    <input type="time" value={wlInicio} onChange={(e) => setWlInicio(e.target.value)} className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900" />
                    <input type="time" value={wlTermino} onChange={(e) => setWlTermino(e.target.value)} className="p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900" />
                    <button type="submit" className="p-2 rounded-lg bg-[#004B8D] text-white font-bold cursor-pointer">
                      + {horasPreview > 0 ? `${horasPreview.toFixed(2)}h` : 'Lançar'}
                    </button>
                  </form>
                )}

                {ticket.workLogs.map((wl) => (
                  <div key={wl.id} className="text-xs flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <span>
                      <strong>{wl.auxiliarNome}</strong> • {wl.dataExecucao} ({wl.horaInicio}–{wl.horaTermino})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#b01020] dark:text-red-400">
                        {Number(wl.horasTrabalhadas).toFixed(2)}h
                      </span>
                      {canExecute && ticket.status !== 'finalizado' && (
                        <button
                          type="button"
                          onClick={() => MaintenanceService.removeWorkLog(ticket.id, wl.id)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {canExecute && !isEquipmentBlocked && !isClosedOrCanceled && (
                <div className="flex justify-end pt-2 border-t border-[#d8d9e0] dark:border-slate-800">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConcluirExecucao}
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSubmitting ? 'Concluindo...' : 'Concluir Execução e Ir para Conferência'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ETAPA 3: CONFERÊNCIA & APROVAÇÃO (Antes × Depois) */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl border border-[#d8d9e0] dark:border-slate-700 space-y-2">
                  <div className="font-extrabold uppercase text-amber-700 dark:text-amber-400">
                    Antes — Abertura ({ticket.fotosAvaria.length})
                  </div>
                  {renderResiduosBadges()}
                  <p className="text-[#374151] dark:text-slate-300">
                    {hasDescricao ? (
                      ticket.descricao
                    ) : (
                      <span className="italic text-[#64748b] dark:text-slate-400">
                        {fallbackDescricao}
                      </span>
                    )}
                  </p>
                  <div className="flex gap-2 overflow-x-auto">
                    {ticket.fotosAvaria.map((u, i) => (
                      <button
                        type="button"
                        key={i}
                        onClick={() => setLightboxUrl(u)}
                        className="w-20 h-20 rounded-xl overflow-hidden border shrink-0 cursor-pointer"
                      >
                        <img src={u} alt="Antes" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-2xl border border-emerald-300 dark:border-emerald-900 bg-emerald-50/30 dark:bg-emerald-950/15 space-y-2">
                  <div className="font-extrabold uppercase text-emerald-700 dark:text-emerald-400">
                    Depois — Realizado ({(ticket.execucao?.fotosConclusao || []).length})
                  </div>
                  <p className="text-[#374151] dark:text-slate-300">
                    {ticket.execucao?.relatoTecnico?.trim()
                      ? ticket.execucao.relatoTecnico
                      : isWaste
                      ? 'Coleta concluída sem observações adicionais.'
                      : 'Sem relato técnico registrado.'}
                  </p>
                  <div className="flex gap-2 overflow-x-auto">
                    {(ticket.execucao?.fotosConclusao || []).map((u, i) => (
                      <button
                        type="button"
                        key={i}
                        onClick={() => setLightboxUrl(u)}
                        className="w-20 h-20 rounded-xl overflow-hidden border shrink-0 cursor-pointer"
                      >
                        <img src={u} alt="Depois" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-[#d8d9e0] dark:border-slate-700">
                <span>
                  <strong>HHT Total:</strong>{' '}
                  <span className="font-mono font-bold text-[#004B8D] dark:text-sky-400">
                    {(ticket.totalHHT || 0).toFixed(2)}h
                  </span>
                </span>
                <span>•</span>
                <span>
                  <strong>Equipe:</strong>{' '}
                  {ticket.tecnicosDesignados.map((t) => t.nome).join(', ') || 'Não designada'}
                </span>
                <span>•</span>
                <span>
                  <strong>Materiais:</strong> {ticket.materiais.length}
                </span>
              </div>

              {ticket.avaliacao ? (
                <div className="p-4 rounded-2xl border border-emerald-300 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/25 space-y-2 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-5 h-5" />
                      <span>Parecer: {ticket.avaliacao.status}</span>
                    </div>
                    {isSupervisor && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleReopenExec}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#004B8D] text-[#004B8D] dark:text-sky-400 text-xs font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reabrir O.S.</span>
                      </button>
                    )}
                  </div>
                  <div>
                    <strong>Validado por:</strong> {ticket.avaliacao.validadoPor.nome} (NIF{' '}
                    {ticket.avaliacao.validadoPor.nif}) em{' '}
                    {new Date(ticket.avaliacao.validadoPor.validadoEm).toLocaleString('pt-BR')}
                  </div>
                  <div>
                    <strong>Observações:</strong> {ticket.avaliacao.observacoes}
                  </div>
                </div>
              ) : ticket.status === 'cancelado' ? (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300 text-xs font-semibold text-center space-y-1">
                  <div className="font-extrabold uppercase">O.S. Recusada / Cancelada</div>
                  {ticket.autorizacao?.observacoes && (
                    <div>Motivo: {ticket.autorizacao.observacoes}</div>
                  )}
                </div>
              ) : isEquipmentBlocked ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold text-center">
                  Aguardando autorização da Gestão responsável na etapa de Triagem.
                </div>
              ) : isSupervisor ? (
                <div className="space-y-3 pt-1">
                  <textarea
                    rows={2}
                    value={observacoesGestor}
                    onChange={(e) => setObservacoesGestor(e.target.value)}
                    placeholder="Observações finais para o solicitante e gestão..."
                    className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleAprovar}
                      className="sm:col-span-2 min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-60"
                    >
                      <ShieldCheck className="w-5 h-5" />
                      <span>{isSubmitting ? 'Aprovando...' : 'Aprovar O.S. e Notificar por E-mail'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setShowReturnBox((v) => !v)}
                      className="min-h-[48px] rounded-xl border-2 border-[#b01020]/50 text-[#b01020] dark:text-red-400 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Devolver para Ajustes</span>
                    </button>
                  </div>

                  {showReturnBox && (
                    <div className="p-3 rounded-xl bg-red-50/60 dark:bg-red-950/25 border border-red-200 dark:border-red-900 space-y-2">
                      <textarea
                        rows={2}
                        value={motivoDevolucao}
                        onChange={(e) => setMotivoDevolucao(e.target.value)}
                        placeholder="Explique qual ajuste é necessário..."
                        className="w-full p-2.5 rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-xs"
                      />
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleDevolver}
                        className="px-4 py-2 rounded-lg bg-[#b01020] text-white text-xs font-bold cursor-pointer"
                      >
                        Confirmar Devolução ao Oficial
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold text-center">
                  Aguardando conferência e aprovação final do Supervisor.
                </div>
              )}
            </div>
          )}

          {/* ETAPA 4: TRILHA DE AUDITORIA 360° */}
          {step === 4 && canViewOsAudit && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#d8d9e0] dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <ScrollText className="w-4 h-4 text-[#b01020] dark:text-red-400 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide truncate">
                    Trilha de Auditoria 360° — {ticket.numeroOS}
                  </h3>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[#4b5563] dark:text-slate-300">
                    {auditEntries.length} evento(s)
                  </span>
                </div>
                <button
                  type="button"
                  disabled={auditLoading}
                  onClick={() => void loadAuditTrail(ticket.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
                  <span>Atualizar</span>
                </button>
              </div>

              {auditError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-bold text-red-800 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{auditError}</span>
                </div>
              )}

              {auditLoading && auditEntries.length === 0 ? (
                <div className="p-8 text-center text-xs font-bold text-[#4b5563] dark:text-slate-400">
                  Carregando histórico auditável da O.S....
                </div>
              ) : auditEntries.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-[#d8d9e0] dark:border-slate-700 text-center text-xs text-[#4b5563] dark:text-slate-400">
                  Nenhum evento de auditoria registrado para esta O.S. até o momento.
                </div>
              ) : (
                <ol className="relative border-l-2 border-slate-200 dark:border-slate-700 ml-2.5 space-y-3">
                  {auditEntries.map((entry) => {
                    const sevStyle = AUDIT_SEV_STYLE[entry.severidade] || AUDIT_SEV_STYLE.INFO;
                    const opStyle = AUDIT_OP_BADGE[entry.operacao] || AUDIT_OP_BADGE.ACTION;
                    const beforeObj =
                      entry.dadosAnteriores && typeof entry.dadosAnteriores === 'object'
                        ? entry.dadosAnteriores
                        : null;
                    const afterObj =
                      entry.dadosNovos && typeof entry.dadosNovos === 'object'
                        ? entry.dadosNovos
                        : null;
                    const diffKeys = Array.from(
                      new Set([
                        ...Object.keys(beforeObj || {}),
                        ...Object.keys(afterObj || {}),
                      ]),
                    ).filter((k) => k !== 'updated_at');
                    const hasDetails =
                      entry.detalhes && Object.keys(entry.detalhes).length > 0;
                    const hasExpandable = diffKeys.length > 0 || Boolean(hasDetails);
                    const isExpanded = Boolean(expandedAuditIds[entry.id]);

                    return (
                      <li key={entry.id} className="pl-5 relative">
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[7px] top-3 w-3 h-3 rounded-full ring-4 ${sevStyle.dot}`}
                        />
                        <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900/70 p-3 space-y-2 text-xs">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-extrabold text-[#0f172a] dark:text-slate-100">
                                  {entry.acao}
                                </span>
                                <span
                                  className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded border ${opStyle}`}
                                >
                                  {entry.operacao}
                                </span>
                                <span
                                  className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded border ${sevStyle.badge}`}
                                >
                                  {entry.severidade}
                                </span>
                                {entry.origem && (
                                  <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                    {entry.origem}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                                <strong className="text-[#374151] dark:text-slate-200">
                                  {entry.actorNome}
                                </strong>{' '}
                                ({entry.actorRole}) •{' '}
                                <span className="font-mono">
                                  {new Date(entry.criadoEm).toLocaleString('pt-BR')}
                                </span>
                                {entry.entidade && (
                                  <span className="ml-1.5 text-[10px] font-mono opacity-80">
                                    [{entry.entidade}]
                                  </span>
                                )}
                              </div>
                            </div>

                            {hasExpandable && (
                              <button
                                type="button"
                                onClick={() => toggleAuditExpand(entry.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#d8d9e0] dark:border-slate-700 text-[10.5px] font-bold text-[#004B8D] dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                              >
                                <span>{isExpanded ? 'Ocultar diff' : 'Ver diff'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>

                          {entry.camposAlterados && entry.camposAlterados.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mr-0.5">
                                Campos:
                              </span>
                              {entry.camposAlterados.map((campo) => (
                                <span
                                  key={campo}
                                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300"
                                >
                                  {campo}
                                </span>
                              ))}
                            </div>
                          )}

                          {isExpanded && (
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                              {diffKeys.length > 0 && (
                                <div className="overflow-x-auto rounded-lg border border-[#d8d9e0] dark:border-slate-700">
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr className="bg-slate-50 dark:bg-slate-800/80 text-left">
                                        <th className="px-2.5 py-1.5 font-bold text-[#4b5563] dark:text-slate-300 border-b border-[#d8d9e0] dark:border-slate-700">
                                          Campo
                                        </th>
                                        <th className="px-2.5 py-1.5 font-bold text-amber-800 dark:text-amber-300 border-b border-[#d8d9e0] dark:border-slate-700">
                                          Antes
                                        </th>
                                        <th className="px-2.5 py-1.5 font-bold text-emerald-800 dark:text-emerald-300 border-b border-[#d8d9e0] dark:border-slate-700">
                                          Depois
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                      {diffKeys.map((key) => {
                                        const beforeVal = formatAuditValue(beforeObj?.[key]);
                                        const afterVal = formatAuditValue(afterObj?.[key]);
                                        const changed = beforeVal !== afterVal;
                                        return (
                                          <tr
                                            key={key}
                                            className={
                                              changed
                                                ? 'bg-amber-50/40 dark:bg-amber-950/15'
                                                : ''
                                            }
                                          >
                                            <td className="px-2.5 py-1.5 font-mono font-bold align-top whitespace-nowrap">
                                              {key}
                                            </td>
                                            <td className="px-2.5 py-1.5 font-mono text-amber-900 dark:text-amber-200 align-top whitespace-pre-wrap break-words max-w-[200px]">
                                              {beforeVal}
                                            </td>
                                            <td className="px-2.5 py-1.5 font-mono text-emerald-900 dark:text-emerald-200 align-top whitespace-pre-wrap break-words max-w-[200px]">
                                              {afterVal}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}

                              {hasDetails && (
                                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1">
                                  <div className="text-[10px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
                                    Detalhes Adicionais
                                  </div>
                                  <pre className="text-[10.5px] font-mono whitespace-pre-wrap break-words text-[#374151] dark:text-slate-200">
                                    {JSON.stringify(entry.detalhes, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          )}
        </div>
      </div>

      <ArptModal
        ticket={{ ...ticket, arptDados: arptLocalSaved || ticket.arptDados }}
        isOpen={arptOpen}
        onClose={() => setArptOpen(false)}
        requiredNrs={requiredNrs}
        onSaved={(arpt) => setArptLocalSaved(arpt)}
      />

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="Foto ampliada"
            className="max-w-full max-h-[90vh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
