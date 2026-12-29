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
} from 'lucide-react';
import {
  Ticket,
  StatusMaterial,
  Prioridade,
  TipoAtendimento,
  UrgencyTag,
  UserProfile,
} from '../types';
import { MaintenanceService, DEFAULT_URGENCY_TAGS } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { compressImageFile } from '../utils/imageCompress';

interface TicketDetailModalProps {
  ticket: Ticket | null;
  isOpen: boolean;
  onClose: () => void;
  teamProfiles: UserProfile[];
  urgencyTags?: UrgencyTag[];
}

type StepId = 1 | 2 | 3;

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
}) => {
  const { currentUser, canTriage: isSupervisor, canExecute } = useAuth();
  const conclusaoFileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<StepId>(1);
  const [tick, setTick] = useState(Date.now());
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showManualHHT, setShowManualHHT] = useState(false);

  // Etapa 1 — Triagem & Designação
  const [necessidadeAvaliada, setNecessidadeAvaliada] = useState('');
  const [prioridade, setPrioridade] = useState<Prioridade>('MEDIA');
  const [tipoAtendimento, setTipoAtendimento] = useState<TipoAtendimento>('INTERNO');
  const [dataPlanejada, setDataPlanejada] = useState('');
  const [etiquetasSelecionadas, setEtiquetasSelecionadas] = useState<string[]>([]);
  const [designados, setDesignados] = useState<Array<{ uid: string; nome: string; nif?: string }>>([]);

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
    setTipoAtendimento(ticket.tipoAtendimento);
    setDataPlanejada(ticket.planejamento?.dataPlanejada || '');
    setEtiquetasSelecionadas(ticket.etiquetas || []);
    setDesignados(ticket.tecnicosDesignados || []);
    setRelatoTecnico(ticket.execucao?.relatoTecnico || '');
    setFotosConclusao(ticket.execucao?.fotosConclusao || []);
    setShowReturnBox(false);
    setMotivoDevolucao('');
    setErro(null);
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
  const residuos = ticket.residuosTipos || [];
  const hasDescricao = Boolean(ticket.descricao && ticket.descricao.trim().length > 0);
  const fallbackDescricao = isWaste
    ? 'Coleta de resíduos solicitada (sem observações adicionais).'
    : 'Sem descrição adicional registrada.';
  const isRunning = ticket.status === 'em_execucao';
  const activeStart = ticket.execucao?.emAndamentoDesde || ticket.execucao?.dataInicio;
  const horasPreview = MaintenanceService.calculateHours(wlInicio, wlTermino);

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
    if (!isSupervisor) return;
    setEtiquetasSelecionadas((prev) =>
      prev.includes(nome) ? prev.filter((i) => i !== nome) : [...prev, nome],
    );
  };

  const toggleOficial = (p: UserProfile) => {
    if (!isSupervisor) return;
    const exists = designados.some((d) => d.uid === p.uid);
    setDesignados((prev) =>
      exists ? prev.filter((d) => d.uid !== p.uid) : [...prev, { uid: p.uid, nome: p.nome, nif: p.nif }],
    );
  };

  const handleSaveTriagem = async () => {
    if (!currentUser || !isSupervisor) return;
    setIsSubmitting(true);
    setErro(null);
    try {
      await MaintenanceService.triageAndAssignTicket(
        ticket.id,
        {
          necessidadeAvaliada: necessidadeAvaliada.trim(),
          prioridade,
          tipoAtendimento,
          etiquetas: etiquetasSelecionadas,
          dataPlanejada: dataPlanejada || undefined,
          tecnicos: designados,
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

  const handleStartExec = async () => {
    if (!currentUser) return;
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
    if (!currentUser) return;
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
    if (!currentUser) return;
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
      : isWaste
      ? Recycle
      : Building2;

  const categoryLabel = isWaste ? 'Coleta Resíduos' : ticket.categoria.replace('_', ' ');

  const steps: Array<{ id: StepId; label: string; desc: string }> = [
    { id: 1, label: 'Triagem', desc: 'Urgência e equipe' },
    { id: 2, label: 'Execução', desc: isRunning ? 'Cronômetro ativo' : 'Tempo e fotos' },
    { id: 3, label: 'Aprovação', desc: 'Antes × Depois' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-[#d8d9e0] dark:border-slate-800 overflow-hidden my-4">
        {/* Cabeçalho Compacto */}
        <div className="bg-[#b01020] px-5 py-3.5 text-white flex items-center justify-between gap-3">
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
            </div>
            <p className="text-xs text-red-100 truncate mt-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>
                {ticket.ambiente.localNome} • {ticket.ambiente.bloco} • {ticket.solicitante.nome}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Visual de 3 Etapas */}
        <div className="grid grid-cols-3 border-b border-[#d8d9e0] dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
          {steps.map((s, idx) => {
            const active = step === s.id;
            return (
              <button
                type="button"
                key={s.id}
                onClick={() => setStep(s.id)}
                className={`relative py-3 px-2 sm:px-4 flex items-center justify-center sm:justify-start gap-2.5 text-left transition-colors cursor-pointer ${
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
                  {s.id}
                </span>
                <div className="hidden sm:block min-w-0">
                  <div className="text-xs font-extrabold leading-none">{s.label}</div>
                  <div className="text-[10px] opacity-80 mt-0.5 truncate">{s.desc}</div>
                </div>
                <span className="sm:hidden text-xs font-extrabold">{s.label}</span>
                {idx < 2 && <ChevronRight className="w-3.5 h-3.5 opacity-30 hidden md:block ml-auto" />}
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
                <div className="flex-1 space-y-1 text-xs">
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
                        disabled={!isSupervisor}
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
                <label className="text-xs font-extrabold uppercase text-[#4b5563] dark:text-slate-400">
                  Etiquetas de Classificação
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {urgencyTags.map((tag) => {
                    const active = etiquetasSelecionadas.includes(tag.nome);
                    return (
                      <button
                        type="button"
                        key={tag.id}
                        disabled={!isSupervisor}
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
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Oficiais designados */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold uppercase text-[#4b5563] dark:text-slate-400 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>Designar Oficial / Equipe</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {teamProfiles
                    .filter((p) => ['auxiliar', 'supervisor', 'admin'].includes(p.role))
                    .map((p) => {
                      const selected = designados.some((d) => d.uid === p.uid);
                      return (
                        <button
                          type="button"
                          key={p.uid}
                          disabled={!isSupervisor}
                          onClick={() => toggleOficial(p)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer disabled:cursor-default ${
                            selected
                              ? 'border-[#b01020] bg-red-50 dark:bg-red-950/30'
                              : 'border-[#d8d9e0] dark:border-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{p.nome}</div>
                            <div className="text-[10px] text-[#4b5563] dark:text-slate-400 truncate">
                              {p.cargo || p.especialidade || p.setor || `NIF ${p.nif}`}
                            </div>
                          </div>
                          {selected && <CheckCircle2 className="w-4 h-4 text-[#b01020] dark:text-red-400 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Orientação + campos compactos */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="sm:col-span-3">
                  <label className="block font-bold mb-1">Orientação técnica ao oficial (opcional)</label>
                  <input
                    type="text"
                    disabled={!isSupervisor}
                    value={necessidadeAvaliada}
                    onChange={(e) => setNecessidadeAvaliada(e.target.value)}
                    placeholder="Ex: Verificar disjuntor Q2 antes de substituir o relé..."
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Atendimento</label>
                  <select
                    disabled={!isSupervisor}
                    value={tipoAtendimento}
                    onChange={(e) => setTipoAtendimento(e.target.value as TipoAtendimento)}
                    className="w-full p-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    <option value="INTERNO">Interno (Equipe Própria)</option>
                    <option value="EXTERNO">Externo (Terceirizado)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Data Planejada</label>
                  <input
                    type="date"
                    disabled={!isSupervisor}
                    value={dataPlanejada}
                    onChange={(e) => setDataPlanejada(e.target.value)}
                    className="w-full p-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {isSupervisor && (
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#d8d9e0] dark:border-slate-800">
                  <button
                    type="button"
                    disabled={isSubmitting}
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

                {canExecute && ticket.status !== 'finalizado' && (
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

              {canExecute && ticket.status !== 'finalizado' && (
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
        </div>
      </div>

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
