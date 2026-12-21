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

type ModalTab = 'ficha' | 'triagem' | 'materiais' | 'execucao' | 'aprovacao';

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({
  ticket,
  isOpen,
  onClose,
  teamProfiles,
  urgencyTags = DEFAULT_URGENCY_TAGS,
}) => {
  const { currentUser, canTriage: isSupervisor, canExecute } = useAuth();
  const conclusaoFileRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<ModalTab>('ficha');

  // Triagem (Supervisor)
  const [necessidadeAvaliada, setNecessidadeAvaliada] = useState('');
  const [prioridade, setPrioridade] = useState<Prioridade>('MEDIA');
  const [tipoAtendimento, setTipoAtendimento] = useState<TipoAtendimento>('INTERNO');
  const [dataPlanejada, setDataPlanejada] = useState('');
  const [etiquetasSelecionadas, setEtiquetasSelecionadas] = useState<string[]>([]);
  const [designados, setDesignados] = useState<Array<{ uid: string; nome: string; nif?: string }>>([]);

  // Materiais
  const [matDesc, setMatDesc] = useState('');
  const [matQtd, setMatQtd] = useState(1);
  const [matStatus, setMatStatus] = useState<StatusMaterial>('SOLICITADO');

  // Apontamento Manual de HHT (Data, Hora Início, Hora Término)
  const [wlAuxiliarUid, setWlAuxiliarUid] = useState('');
  const [wlData, setWlData] = useState(new Date().toISOString().split('T')[0]);
  const [wlInicio, setWlInicio] = useState('08:00');
  const [wlTermino, setWlTermino] = useState('09:00');
  const [wlObs, setWlObs] = useState('');
  const [wlError, setWlError] = useState<string | null>(null);

  // Execução & fotos de conclusão
  const [relatoTecnico, setRelatoTecnico] = useState('');
  const [fotosConclusao, setFotosConclusao] = useState<string[]>([]);

  // Aprovação final (Supervisor)
  const [statusAvaliacao, setStatusAvaliacao] = useState<'APROVADO' | 'PENDENCIAS' | 'REPROVADO'>('APROVADO');
  const [observacoesGestor, setObservacoesGestor] = useState('Serviço vistoriado e aprovado.');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!ticket) return;
    setNecessidadeAvaliada(ticket.necessidadeAvaliada || '');
    setPrioridade(ticket.prioridade);
    setTipoAtendimento(ticket.tipoAtendimento);
    setDataPlanejada(ticket.planejamento?.dataPlanejada || '');
    setEtiquetasSelecionadas(ticket.etiquetas || []);
    setDesignados(ticket.tecnicosDesignados || []);
    setRelatoTecnico(ticket.execucao?.relatoTecnico || '');
    setFotosConclusao(ticket.execucao?.fotosConclusao || []);
    setWlError(null);
    if (currentUser?.uid) {
      setWlAuxiliarUid(currentUser.uid);
    } else if (teamProfiles.length > 0) {
      setWlAuxiliarUid(teamProfiles[0].uid);
    }
  }, [ticket?.id, isOpen]);

  if (!isOpen || !ticket) return null;

  const horasPreview = MaintenanceService.calculateHours(wlInicio, wlTermino);

  const toggleEtiqueta = (nome: string) => {
    if (!isSupervisor) return;
    setEtiquetasSelecionadas((prev) =>
      prev.includes(nome) ? prev.filter((item) => item !== nome) : [...prev, nome]
    );
  };

  const toggleAuxiliar = (p: UserProfile) => {
    if (!isSupervisor) return;
    const exists = designados.some((d) => d.uid === p.uid);
    setDesignados((prev) =>
      exists
        ? prev.filter((d) => d.uid !== p.uid)
        : [...prev, { uid: p.uid, nome: p.nome, nif: p.nif }]
    );
  };

  const handleSaveTriagem = async () => {
    if (!currentUser || !isSupervisor) return;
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
          tecnicos: designados,
        },
        currentUser
      );
      setActiveTab('execucao');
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
    setWlError(null);
    if (horasPreview <= 0) {
      setWlError('A hora de término deve ser maior que a hora de início.');
      return;
    }

    const auxProfile =
      teamProfiles.find((p) => p.uid === wlAuxiliarUid) ||
      (currentUser?.uid === wlAuxiliarUid ? currentUser : null);

    try {
      await MaintenanceService.addWorkLog(ticket.id, {
        auxiliarUid: auxProfile?.uid || currentUser?.uid,
        auxiliarNome: auxProfile?.nome || currentUser?.nome || 'Auxiliar de Manutenção',
        dataExecucao: wlData,
        horaInicio: wlInicio,
        horaTermino: wlTermino,
        observacao: wlObs.trim() || undefined,
      });
      setWlObs('');
    } catch (err: any) {
      setWlError(err.message || 'Erro ao salvar apontamento.');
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
    if (!relatoTecnico.trim()) {
      alert('Preencha o relato do serviço executado antes de enviar para aprovação.');
      return;
    }
    setIsSubmitting(true);
    try {
      await MaintenanceService.completeExecution(
        ticket.id,
        relatoTecnico.trim(),
        fotosConclusao,
        currentUser?.nome || 'Auxiliar'
      );
      setActiveTab('aprovacao');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAprovar = async () => {
    if (!currentUser || !isSupervisor) return;
    setIsSubmitting(true);
    try {
      await MaintenanceService.validateTicket(
        ticket.id,
        statusAvaliacao,
        observacoesGestor.trim(),
        currentUser
      );
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const CategoryIcon =
    ticket.categoria === 'EQUIPAMENTO'
      ? Wrench
      : ticket.categoria === 'UNIDADE_MOVEL'
      ? Truck
      : Building2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-[#d8d9e0] dark:border-slate-800 overflow-hidden my-4">
        {/* Cabeçalho */}
        <div className="bg-[#b01020] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="bg-white text-[#b01020] font-black px-2 py-0.5 rounded text-xs shrink-0">
              SENAI 7.94
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-extrabold text-base sm:text-lg font-mono">{ticket.numeroOS}</h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-black/20 px-2 py-0.5 rounded-full">
                  <CategoryIcon className="w-3 h-3" />
                  {ticket.categoria.replace('_', ' ')}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-white/15 px-2 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" />
                  {(ticket.totalHHT || 0).toFixed(2)}h HHT
                </span>
              </div>
              <p className="text-xs text-red-100 truncate">
                {ticket.ambiente.localNome} • {ticket.finalidade}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas */}
        <div className="flex border-b border-[#d8d9e0] dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 text-xs sm:text-sm overflow-x-auto">
          {(
            [
              { id: 'ficha', label: 'Ficha & Fotos' },
              { id: 'triagem', label: `Triagem & Equipe (${ticket.tecnicosDesignados?.length || 0})` },
              { id: 'materiais', label: `Materiais (${ticket.materiais?.length || 0})` },
              { id: 'execucao', label: `Execução & HHT (${ticket.workLogs?.length || 0})` },
              { id: 'aprovacao', label: 'Aprovação' },
            ] as const
          ).map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 px-3 font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#b01020] text-[#b01020] dark:text-red-400'
                  : 'border-transparent text-[#4b5563] dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Conteúdo */}
        <div className="p-5 sm:p-6 max-h-[72vh] overflow-y-auto space-y-5 text-sm">
          {/* ABA 1: FICHA & FOTOS */}
          {activeTab === 'ficha' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs">
                <div>
                  <span className="text-[#4b5563] dark:text-slate-400 font-bold uppercase block">Categoria</span>
                  <span className="font-bold">{ticket.categoria.replace('_', ' ')}</span>
                </div>
                <div>
                  <span className="text-[#4b5563] dark:text-slate-400 font-bold uppercase block">Finalidade</span>
                  <span className="font-bold text-[#004B8D] dark:text-sky-400">{ticket.finalidade}</span>
                </div>
                <div>
                  <span className="text-[#4b5563] dark:text-slate-400 font-bold uppercase block">Prioridade</span>
                  <span className="font-bold text-[#b01020] dark:text-red-400">{ticket.prioridade}</span>
                </div>
                <div>
                  <span className="text-[#4b5563] dark:text-slate-400 font-bold uppercase block">Status</span>
                  <span className="font-bold uppercase">{ticket.status.replace('_', ' ')}</span>
                </div>
              </div>

              {ticket.etiquetas.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {ticket.etiquetas.map((tagName) => {
                    const tagCfg = urgencyTags.find((t) => t.nome === tagName);
                    return (
                      <span
                        key={tagName}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: tagCfg?.corHex || '#475569' }}
                      >
                        <Tag className="w-3 h-3" />
                        {tagName}
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700">
                  <div className="flex items-center gap-1.5 font-bold mb-1">
                    <MapPin className="w-4 h-4 text-[#b01020]" />
                    <span>{ticket.ambiente.localNome}</span>
                  </div>
                  <div className="text-[#4b5563] dark:text-slate-400">
                    {ticket.ambiente.bloco} • {ticket.ambiente.setor}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700">
                  <div className="font-bold">{ticket.solicitante.nome}</div>
                  <div className="text-[#4b5563] dark:text-slate-400">
                    NIF: {ticket.solicitante.nif} • {ticket.solicitante.email}
                  </div>
                </div>
              </div>

              {ticket.categoria === 'EQUIPAMENTO' &&
                (ticket.equipamento?.nome || ticket.equipamento?.patrimonio) && (
                  <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-xs">
                    <strong>Equipamento:</strong> {ticket.equipamento?.nome || 'Não informado'}
                    {ticket.equipamento?.patrimonio && (
                      <span className="ml-2 font-mono">
                        (Patrimônio: <strong>{ticket.equipamento.patrimonio}</strong>)
                      </span>
                    )}
                  </div>
                )}

              <div>
                <h4 className="text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-1">
                  Descrição do Problema
                </h4>
                <p className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700 text-xs sm:text-sm leading-relaxed">
                  {ticket.descricao}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-2">
                  Fotos da Abertura ({ticket.fotosAvaria?.length || 0})
                </h4>
                {ticket.fotosAvaria && ticket.fotosAvaria.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {ticket.fotosAvaria.map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="aspect-square rounded-xl overflow-hidden border border-[#d8d9e0] dark:border-slate-700"
                      >
                        <img src={url} alt={`Avaria ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#4b5563] dark:text-slate-400 italic">
                    Sem fotos anexadas nesta O.S. de demonstração.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ABA 2: TRIAGEM & EQUIPE (SUPERVISOR) */}
          {activeTab === 'triagem' && (
            <div className="space-y-4">
              {!isSupervisor && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-semibold">
                  Visualização somente leitura. Apenas o Supervisor de Manutenção pode alterar prioridade, etiquetas e equipe.
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-1">
                  Avaliação da Necessidade (Supervisor)
                </label>
                <textarea
                  rows={2}
                  disabled={!isSupervisor}
                  value={necessidadeAvaliada}
                  onChange={(e) => setNecessidadeAvaliada(e.target.value)}
                  placeholder="Ex: Substituição de componente elétrico, acionamento externo ou manutenção imediata."
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm outline-none disabled:opacity-70"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-1">
                    Grau de Urgência
                  </label>
                  <select
                    disabled={!isSupervisor}
                    value={prioridade}
                    onChange={(e) => setPrioridade(e.target.value as Prioridade)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-bold outline-none"
                  >
                    <option value="BAIXA">Baixa</option>
                    <option value="MEDIA">Média</option>
                    <option value="ALTA">Alta</option>
                    <option value="URGENTE">Urgente</option>
                    <option value="EMERGENCIA">Emergência</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-1">
                    Atendimento
                  </label>
                  <select
                    disabled={!isSupervisor}
                    value={tipoAtendimento}
                    onChange={(e) => setTipoAtendimento(e.target.value as TipoAtendimento)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-bold outline-none"
                  >
                    <option value="INTERNO">Interno (Equipe Própria)</option>
                    <option value="EXTERNO">Externo (Terceirizado)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-1">
                    Data Planejada
                  </label>
                  <input
                    type="date"
                    disabled={!isSupervisor}
                    value={dataPlanejada}
                    onChange={(e) => setDataPlanejada(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-2">
                  Etiquetas de Urgência e Classificação
                </label>
                <div className="flex flex-wrap gap-2">
                  {urgencyTags.map((tag) => {
                    const active = etiquetasSelecionadas.includes(tag.nome);
                    return (
                      <button
                        type="button"
                        key={tag.id}
                        disabled={!isSupervisor}
                        onClick={() => toggleEtiqueta(tag.nome)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer disabled:cursor-default ${
                          active ? 'text-white border-transparent shadow-xs' : 'border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300'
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

              <div>
                <label className="block text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-2">
                  Auxiliares de Manutenção Designados
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {teamProfiles
                    .filter((p) => ['auxiliar', 'supervisor', 'admin'].includes(p.role))
                    .map((p) => {
                      const selected = designados.some((d) => d.uid === p.uid);
                      return (
                        <button
                          type="button"
                          key={p.uid}
                          disabled={!isSupervisor}
                          onClick={() => toggleAuxiliar(p)}
                          className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer disabled:cursor-default ${
                            selected
                              ? 'border-[#b01020] bg-red-50 dark:bg-red-950/30'
                              : 'border-[#d8d9e0] dark:border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold">{p.nome}</div>
                            <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                              {p.especialidade || p.setor || `NIF: ${p.nif}`}
                            </div>
                          </div>
                          {selected && <CheckCircle2 className="w-5 h-5 text-[#b01020] dark:text-red-400" />}
                        </button>
                      );
                    })}
                </div>
              </div>

              {isSupervisor && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSaveTriagem}
                    className="px-5 py-2.5 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? 'Salvando...' : 'Salvar Triagem e Designar Equipe'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ABA 3: MATERIAIS */}
          {activeTab === 'materiais' && (
            <div className="space-y-4">
              {canExecute && (
                <form
                  onSubmit={handleAddMaterial}
                  className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 flex flex-wrap gap-2 items-center"
                >
                  <input
                    type="text"
                    required
                    value={matDesc}
                    onChange={(e) => setMatDesc(e.target.value)}
                    placeholder="Material ou peça (ex: Disjuntor 20A, Lâmpada LED)..."
                    className="flex-1 min-w-[180px] p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none"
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
                    <option value="EM_COTACAO">Em Cotação</option>
                    <option value="COMPRADO">Comprado</option>
                    <option value="DISPONIVEL_ESTOQUE">Em Estoque</option>
                    <option value="UTILIZADO">Utilizado</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-[#b01020] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Adicionar
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {ticket.materiais && ticket.materiais.length > 0 ? (
                  ticket.materiais.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <Package className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
                        <span>
                          {m.quantidade}x {m.descricao}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold text-[10px]">
                        {m.statusCompra.replace('_', ' ')}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-center text-[#4b5563] dark:text-slate-400 py-6 border border-dashed border-[#d8d9e0] dark:border-slate-700 rounded-xl">
                    Nenhum material registrado nesta O.S.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ABA 4: EXECUÇÃO & APONTAMENTO MANUAL DE HHT */}
          {activeTab === 'execucao' && (
            <div className="space-y-5">
              {/* Apontamento Manual de Horas (Fiel à FR.7.94-36) */}
              <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs sm:text-sm flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#b01020] dark:text-red-400" />
                    <span>Apontamento Manual de HHT (Data, Início e Término)</span>
                  </h4>
                  <span className="font-mono text-xs font-extrabold text-[#b01020] dark:text-red-400">
                    Total: {(ticket.totalHHT || 0).toFixed(2)}h
                  </span>
                </div>

                {canExecute && ticket.status !== 'finalizado' && (
                  <form onSubmit={handleAddWorkLog} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs items-end">
                    <div className="col-span-2">
                      <label className="block font-semibold mb-1 text-[11px]">Auxiliar</label>
                      <select
                        value={wlAuxiliarUid}
                        onChange={(e) => setWlAuxiliarUid(e.target.value)}
                        className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {teamProfiles.map((p) => (
                          <option key={p.uid} value={p.uid}>
                            {p.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1 text-[11px]">Data</label>
                      <input
                        type="date"
                        required
                        value={wlData}
                        onChange={(e) => setWlData(e.target.value)}
                        className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1 text-[11px]">Início</label>
                      <input
                        type="time"
                        required
                        value={wlInicio}
                        onChange={(e) => setWlInicio(e.target.value)}
                        className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1 text-[11px]">Término</label>
                      <input
                        type="time"
                        required
                        value={wlTermino}
                        onChange={(e) => setWlTermino(e.target.value)}
                        className="w-full p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <button
                      type="submit"
                      className="p-2 rounded-lg bg-[#004B8D] hover:bg-[#003a6e] text-white font-bold cursor-pointer"
                    >
                      + {horasPreview > 0 ? `${horasPreview.toFixed(2)}h` : 'Lançar'}
                    </button>
                    <input
                      type="text"
                      value={wlObs}
                      onChange={(e) => setWlObs(e.target.value)}
                      placeholder="Observação rápida do turno (opcional)..."
                      className="col-span-2 sm:col-span-6 p-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </form>
                )}

                {wlError && <p className="text-xs text-red-600 font-semibold">{wlError}</p>}

                {/* Lista de apontamentos */}
                <div className="space-y-1.5">
                  {(ticket.workLogs || []).length === 0 ? (
                    <p className="text-xs text-[#4b5563] dark:text-slate-400 italic">
                      Nenhum apontamento de horas lançado ainda.
                    </p>
                  ) : (
                    ticket.workLogs.map((wl) => (
                      <div
                        key={wl.id}
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#d8d9e0] dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold">{wl.auxiliarNome}</span>{' '}
                          <span className="text-[#4b5563] dark:text-slate-400 font-mono">
                            • {wl.dataExecucao} ({wl.horaInicio} → {wl.horaTermino})
                          </span>
                          {wl.observacao && (
                            <div className="text-[11px] text-[#4b5563] dark:text-slate-400">
                              {wl.observacao}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-extrabold text-[#b01020] dark:text-red-400">
                            {Number(wl.horasTrabalhadas).toFixed(2)}h
                          </span>
                          {canExecute && ticket.status !== 'finalizado' && (
                            <button
                              type="button"
                              aria-label="Remover apontamento"
                              onClick={() => MaintenanceService.removeWorkLog(ticket.id, wl.id)}
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Relato Técnico e Fotos de Conclusão */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-1">
                    Relato do Serviço Executado *
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canExecute || ticket.status === 'finalizado'}
                    value={relatoTecnico}
                    onChange={(e) => setRelatoTecnico(e.target.value)}
                    placeholder="Descreva as ações executadas, testes realizados e estado final."
                    className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm outline-none disabled:opacity-70"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold uppercase text-[#4b5563] dark:text-slate-400">
                      Fotos do Serviço Executado ({fotosConclusao.length}/6)
                    </label>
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#b01020]" />
                          Adicionar Fotos
                        </button>
                      </>
                    )}
                  </div>
                  {fotosConclusao.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {fotosConclusao.map((src, i) => (
                        <div key={i} className="relative aspect-square rounded-lg overflow-hidden border border-[#d8d9e0] dark:border-slate-700">
                          <img src={src} alt={`Conclusão ${i + 1}`} className="w-full h-full object-cover" />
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

                {canExecute && ticket.status !== 'finalizado' && (
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleConcluirExecucao}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Concluir & Enviar para Aprovação do Supervisor</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ABA 5: APROVAÇÃO FINAL (SUPERVISOR) */}
          {activeTab === 'aprovacao' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300 text-sm">
                  <ShieldCheck className="w-5 h-5" />
                  <span>Aprovação Final do Supervisor</span>
                </div>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                  Ao aprovar, o sistema registra seu NIF, soma a HHT total ({(ticket.totalHHT || 0).toFixed(2)}h) e libera o aviso automático para o <strong>Solicitante</strong> e para a <strong>Gestão</strong>.
                </p>
              </div>

              {/* Comparativo Antes x Depois */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700">
                  <div className="font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-2">
                    Antes (Abertura: {ticket.fotosAvaria?.length || 0} foto(s))
                  </div>
                  <div className="flex gap-2 overflow-x-auto">
                    {(ticket.fotosAvaria || []).map((u, i) => (
                      <img key={i} src={u} alt="Antes" className="w-20 h-20 object-cover rounded-lg border" />
                    ))}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700">
                  <div className="font-bold uppercase text-[#4b5563] dark:text-slate-400 mb-2">
                    Depois (Conclusão: {ticket.execucao?.fotosConclusao?.length || 0} foto(s))
                  </div>
                  <div className="flex gap-2 overflow-x-auto">
                    {(ticket.execucao?.fotosConclusao || []).map((u, i) => (
                      <img key={i} src={u} alt="Depois" className="w-20 h-20 object-cover rounded-lg border" />
                    ))}
                  </div>
                </div>
              </div>

              {ticket.avaliacao ? (
                <div className="p-4 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-1.5 text-xs sm:text-sm">
                  <div className="font-bold">Resultado: {ticket.avaliacao.status}</div>
                  <div>
                    <strong>Aprovado por:</strong> {ticket.avaliacao.validadoPor.nome} (NIF:{' '}
                    {ticket.avaliacao.validadoPor.nif})
                  </div>
                  <div>
                    <strong>Data:</strong>{' '}
                    {new Date(ticket.avaliacao.validadoPor.validadoEm).toLocaleString('pt-BR')}
                  </div>
                  <div>
                    <strong>Observações:</strong> {ticket.avaliacao.observacoes}
                  </div>
                </div>
              ) : isSupervisor ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {(['APROVADO', 'PENDENCIAS', 'REPROVADO'] as const).map((st) => (
                      <button
                        type="button"
                        key={st}
                        onClick={() => setStatusAvaliacao(st)}
                        className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          statusAvaliacao === st
                            ? st === 'APROVADO'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-[#b01020] text-white border-[#b01020]'
                            : 'border-[#d8d9e0] dark:border-slate-700'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={observacoesGestor}
                    onChange={(e) => setObservacoesGestor(e.target.value)}
                    className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm outline-none"
                  />
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleAprovar}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-5 h-5" />
                    <span>
                      {isSubmitting
                        ? 'Processando...'
                        : 'Confirmar Parecer & Liberar Avisos (Solicitante + Gestão)'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold text-center">
                  Aguardando aprovação final do Supervisor de Manutenção.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
