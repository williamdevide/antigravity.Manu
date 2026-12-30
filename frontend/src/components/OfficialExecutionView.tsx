import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Wrench,
  Building2,
  Truck,
  Recycle,
  AlertTriangle,
  X,
  AlertCircle,
  Printer,
  ShieldAlert,
  Calendar,
  Clock as ClockIcon,
  BadgeCheck,
} from 'lucide-react';
import {
  StatusMaterial,
  Ticket,
  WasteCollectionSettings,
  UrgencyTag,
  Certification,
  ArptData,
} from '../types';
import {
  MaintenanceService,
  DEFAULT_WASTE_TYPES,
  DEFAULT_WASTE_COLLECTION_SETTINGS,
  DEFAULT_URGENCY_TAGS,
  DEFAULT_CERTIFICATIONS,
} from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { compressImageFile } from '../utils/imageCompress';
import { printServiceOrderDocument } from '../utils/printOsAndArpt';
import { ArptModal } from './ArptModal';

interface OfficialExecutionViewProps {
  ticket: Ticket;
  onBack: (completedMessage?: string) => void;
  wasteCollectionSettings?: WasteCollectionSettings;
  urgencyTags?: UrgencyTag[];
  certifications?: Certification[];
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

function formatDateBr(dateStr?: string): string {
  if (!dateStr) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(dateStr);
  return Number.isNaN(dt.getTime()) ? dateStr : dt.toLocaleString('pt-BR');
}

function formatTimer(startIso: string, tick: number): string {
  const sec = Math.max(0, Math.floor((tick - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const QUICK_RELATOS = [
  'Ajuste e teste operacional realizados com sucesso.',
  'Componente substituído e equipamento liberado para uso.',
  'Manutenção preventiva concluída conforme padrão.',
  'Reparo predial finalizado e área higienizada.',
];

const WASTE_QUICK_RELATOS = [
  'Resíduos coletados e encaminhados à central de descarte.',
  'Material separado e área liberada limpa.',
  'Resíduo perigoso acondicionado conforme procedimento.',
];

function getWasteMeta(nome: string): { corHex: string; perigoso: boolean } {
  const known = DEFAULT_WASTE_TYPES.find((w) => w.nome.toLowerCase() === nome.toLowerCase());
  const perigoso = Boolean(known?.perigoso) || /contaminad|perigos/i.test(nome);
  return {
    corHex: known?.corHex || (perigoso ? '#b01020' : '#0f766e'),
    perigoso,
  };
}

export const OfficialExecutionView: React.FC<OfficialExecutionViewProps> = ({
  ticket,
  onBack,
  wasteCollectionSettings = DEFAULT_WASTE_COLLECTION_SETTINGS,
  urgencyTags = DEFAULT_URGENCY_TAGS,
  certifications = DEFAULT_CERTIFICATIONS,
}) => {
  const { currentUser } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const checklistRef = useRef<HTMLDivElement>(null);

  const [tick, setTick] = useState(Date.now());
  const [relato, setRelato] = useState(ticket.execucao?.relatoTecnico || '');
  const [fotos, setFotos] = useState<string[]>(ticket.execucao?.fotosConclusao || []);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [arptOpen, setArptOpen] = useState(false);
  const [arptLocalSaved, setArptLocalSaved] = useState<ArptData | null>(ticket.arptDados || null);

  // Bloco opcional de materiais (colapsável para zero atrito)
  const [showMaterials, setShowMaterials] = useState((ticket.materiais || []).length > 0);
  const [matDesc, setMatDesc] = useState('');
  const [matQtd, setMatQtd] = useState(1);
  const [matStatus, setMatStatus] = useState<StatusMaterial>('UTILIZADO');

  const isEquipmentBlocked =
    ticket.categoria === 'EQUIPAMENTO' &&
    (ticket.status === 'aguardando_autorizacao' || ticket.status === 'em_cotacao_terceiro');
  const isRunning = ticket.status === 'em_execucao';
  const activeStart = ticket.execucao?.emAndamentoDesde || ticket.execucao?.dataInicio;
  const canStart =
    !isEquipmentBlocked &&
    (ticket.status === 'novo' ||
      ticket.status === 'planejado' ||
      ticket.status === 'aguardando_material');
  const canReopen =
    !isEquipmentBlocked &&
    (ticket.status === 'aguardando_aprovacao' ||
      ticket.status === 'reprovado' ||
      ticket.status === 'aguardando_material');

  // Papel do usuário logado na O.S.
  const myAssignment = currentUser
    ? ticket.tecnicosDesignados.find((t) => t.uid === currentUser.uid)
    : undefined;
  const myPapel = myAssignment?.papel || (myAssignment ? 'EXECUTOR' : undefined);

  // NRs / ARPT exigidas pelas etiquetas
  const matchedTags = urgencyTags.filter((tag) =>
    (ticket.etiquetas || []).some(
      (sel) =>
        sel.toLowerCase() === tag.nome.toLowerCase() ||
        sel.toLowerCase() === tag.id.toLowerCase() ||
        sel.toLowerCase() === tag.slug.toLowerCase(),
    ),
  );
  const reqCertIds = new Set<string>();
  matchedTags.forEach((t) => (t.requiredCertificationIds || []).forEach((id) => reqCertIds.add(id)));
  const requiredNrs = Array.from(reqCertIds).map((id) => {
    const cert = certifications.find((c) => c.id === id);
    return cert ? cert.codigo : id;
  });
  const requiresArpt = Boolean(
    ticket.exigeArpt ||
      matchedTags.some((t) => t.exigeArpt) ||
      Array.from(reqCertIds).some((id) => certifications.find((c) => c.id === id)?.exigeArpt),
  );

  useEffect(() => {
    setRelato(ticket.execucao?.relatoTecnico || '');
    setFotos(ticket.execucao?.fotosConclusao || []);
    setArptLocalSaved(ticket.arptDados || null);
  }, [ticket.id]);

  useEffect(() => {
    if (!isRunning || !activeStart) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isRunning, activeStart]);

  const handleStart = async () => {
    if (!currentUser) return;
    setBusy(true);
    setErro(null);
    try {
      await MaintenanceService.startExecutionSession(ticket.id, currentUser);
    } catch (err: any) {
      setErro(err.message || 'Não foi possível iniciar o serviço.');
    } finally {
      setBusy(false);
    }
  };

  const handlePauseForMaterial = async () => {
    if (!currentUser) return;
    setBusy(true);
    setErro(null);
    try {
      await MaintenanceService.pauseExecutionSession(
        ticket.id,
        'aguardando_material',
        currentUser,
        activeStart,
        'Pausado pelo oficial: aguardando peça/material',
      );
      onBack(`O.S. ${ticket.numeroOS} pausada (aguardando peça). Tempo contabilizado!`);
    } catch (err: any) {
      setErro(err.message || 'Erro ao pausar a O.S.');
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async () => {
    if (!currentUser) return;
    setBusy(true);
    setErro(null);
    try {
      await MaintenanceService.reopenExecutionSession(ticket.id, currentUser);
    } catch (err: any) {
      setErro(err.message || 'Erro ao reabrir a O.S.');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErro(null);
    try {
      const added: string[] = [];
      for (const file of files.slice(0, 6 - fotos.length)) {
        const { dataUrl } = await compressImageFile(file);
        added.push(dataUrl);
      }
      setFotos((prev) => [...prev, ...added].slice(0, 6));
    } catch (err: any) {
      setErro(err.message || 'Falha ao processar imagem.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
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

  const isWaste = ticket.categoria === 'COLETA_RESIDUOS';
  const hasPhoto = fotos.length > 0;
  const hasRelato = relato.trim().length >= 3;
  // Na coleta de resíduos apenas a foto de comprovação é obrigatória; relato é opcional
  const readyToFinish = isWaste ? hasPhoto : hasPhoto && hasRelato;

  const handleFinish = async () => {
    if (!currentUser) return;
    if (!readyToFinish) {
      setErro(
        isWaste
          ? 'Tire ou selecione pelo menos 1 foto dos resíduos coletados para encerrar.'
          : !hasPhoto && !hasRelato
          ? 'Adicione pelo menos 1 foto e descreva o que foi realizado para encerrar.'
          : !hasPhoto
          ? 'Tire ou selecione pelo menos 1 foto do serviço realizado.'
          : 'Escreva uma breve descrição do serviço realizado.',
      );
      checklistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setBusy(true);
    setErro(null);
    try {
      await MaintenanceService.completeExecution(
        ticket.id,
        relato.trim(),
        fotos,
        currentUser,
        activeStart,
        { relatoOpcional: isWaste },
      );
      onBack(`O.S. ${ticket.numeroOS} concluída! Tempo contabilizado e enviada para a supervisão.`);
    } catch (err: any) {
      setErro(err.message || 'Erro ao finalizar o serviço.');
    } finally {
      setBusy(false);
    }
  };

  const CatIcon =
    ticket.categoria === 'EQUIPAMENTO'
      ? Wrench
      : ticket.categoria === 'UNIDADE_MOVEL'
      ? Truck
      : ticket.categoria === 'TRANSPORTE'
      ? Package
      : ticket.categoria === 'COLETA_RESIDUOS'
      ? Recycle
      : Building2;

  const isTransporte = ticket.categoria === 'TRANSPORTE';
  const isUnidadeMovel = ticket.categoria === 'UNIDADE_MOVEL';
  const categoryLabel = isWaste
    ? 'Coleta Resíduos'
    : isTransporte
    ? 'Transporte'
    : isUnidadeMovel
    ? 'Unid. Móvel'
    : ticket.categoria.replace('_', ' ');
  const residuos = ticket.residuosTipos || [];
  const quickRelatos = isWaste ? WASTE_QUICK_RELATOS : QUICK_RELATOS;

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-10">
      {/* Cabeçalho direto com retorno */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xs sticky top-16 z-10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onBack()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar</span>
          </button>
          <button
            type="button"
            onClick={() =>
              printServiceOrderDocument(ticket, {
                urgencyTags,
                wasteConfig: wasteCollectionSettings,
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
            title="Imprimir Ordem de Serviço"
          >
            <Printer className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
            <span className="hidden sm:inline">Imprimir</span>
          </button>
          {requiresArpt && (
            <button
              type="button"
              onClick={() => setArptOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-extrabold cursor-pointer min-h-[40px]"
              title="Abrir / preencher ARPT"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>ARPT</span>
            </button>
          )}
        </div>

        <div className="text-right min-w-0">
          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            {myPapel && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                  myPapel === 'EXECUTOR'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800'
                    : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                }`}
              >
                <BadgeCheck className="w-3 h-3" />
                {myPapel === 'EXECUTOR' ? 'Executor' : 'Auxiliar'}
              </span>
            )}
            <div className="font-mono text-xs sm:text-sm font-black text-[#b01020] dark:text-red-400 truncate">
              {ticket.numeroOS}
            </div>
          </div>
          <div className="text-[10px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
            {ticket.status.replace(/_/g, ' ')} • {ticket.prioridade}
          </div>
        </div>
      </div>

      {isEquipmentBlocked && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>
            O.S. de Equipamento aguardando autorização da Gestão responsável. A execução está bloqueada até a liberação.
          </span>
        </div>
      )}

      {erro && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 text-xs font-bold flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {/* CARD 1: Resumo Visual do Serviço */}
      <section className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-base font-black">
              <MapPin className="w-4 h-4 text-[#b01020] shrink-0" />
              <span>{ticket.ambiente.localNome}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4b5563] dark:text-slate-400">
              <span>{ticket.ambiente.bloco}</span>
              <span>•</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  isWaste ? 'text-teal-700 dark:text-teal-400' : 'text-[#004B8D] dark:text-sky-400'
                }`}
              >
                <CatIcon className="w-3.5 h-3.5" />
                {categoryLabel}
              </span>
              {ticket.equipamento?.nome && (
                <>
                  <span>•</span>
                  <span className="font-semibold">{ticket.equipamento.nome}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {residuos.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
              Tipos de Resíduo
            </div>
            <div className="flex flex-wrap gap-1.5">
              {residuos.map((resNome) => {
                const meta = getWasteMeta(resNome);
                return (
                  <span
                    key={resNome}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                      meta.perigoso
                        ? 'bg-red-50 text-red-900 border-red-300 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800'
                        : 'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-800'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta.corHex }}
                    />
                    {meta.perigoso && <AlertTriangle className="w-3 h-3 shrink-0" />}
                    <span>{resNome}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {isWaste && (
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <ClockIcon className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              <strong>Janela de coleta:</strong>{' '}
              {(wasteCollectionSettings.diasSemana || []).map((d) => DAY_LABELS[d.toUpperCase()] || d).join(', ')} •{' '}
              <span className="font-mono font-bold">
                {wasteCollectionSettings.horarioInicio}–{wasteCollectionSettings.horarioFim}
              </span>
            </span>
          </div>
        )}

        {isTransporte && ticket.transporte && (
          <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-1.5 text-xs">
            <div className="font-extrabold uppercase text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5" />
              <span>Dados do Transporte ({ticket.transporte.tipoCarga || 'CARGA'})</span>
            </div>
            <div>
              <strong>Carga:</strong> {ticket.transporte.descricao || '—'}
              {ticket.transporte.patrimonio ? ` (Patrimônio: ${ticket.transporte.patrimonio})` : ''}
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

        {isUnidadeMovel && ticket.unidadeMovel && (ticket.unidadeMovel.local || ticket.unidadeMovel.dataChegada || ticket.unidadeMovel.dataInstalacao || ticket.unidadeMovel.dataDesinstalacao || ticket.unidadeMovel.dataSaida) && (
          <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-1 text-xs">
            <div className="font-extrabold uppercase text-[#004B8D] dark:text-sky-300 flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" />
              <span>Cronograma Unidade Móvel ({ticket.finalidade})</span>
            </div>
            {ticket.unidadeMovel.local && (
              <div>
                <strong>Local:</strong> {ticket.unidadeMovel.local}
              </div>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {ticket.unidadeMovel.dataChegada && (
                <span>
                  <strong>Chegada:</strong> {formatDateBr(ticket.unidadeMovel.dataChegada)}
                </span>
              )}
              {ticket.unidadeMovel.dataInstalacao && (
                <span>
                  <strong>Instalação:</strong> {formatDateBr(ticket.unidadeMovel.dataInstalacao)}
                </span>
              )}
              {ticket.unidadeMovel.dataDesinstalacao && (
                <span>
                  <strong>Desinstalação:</strong> {formatDateBr(ticket.unidadeMovel.dataDesinstalacao)}
                </span>
              )}
              {ticket.unidadeMovel.dataSaida && (
                <span>
                  <strong>Saída:</strong> {formatDateBr(ticket.unidadeMovel.dataSaida)}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700 text-sm leading-relaxed">
          {ticket.descricao?.trim() ? (
            ticket.descricao
          ) : (
            <span className="italic text-[#64748b] dark:text-slate-400">
              Coleta de resíduos solicitada (sem observações adicionais).
            </span>
          )}
        </div>

        {ticket.necessidadeAvaliada && (
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-xs">
            <span className="font-extrabold uppercase text-[#004B8D] dark:text-sky-400 block mb-0.5">
              Orientação da Supervisão
            </span>
            <span>{ticket.necessidadeAvaliada}</span>
          </div>
        )}

        {ticket.fotosAvaria.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
              {isWaste ? 'Fotos dos Resíduos (Antes)' : 'Fotos do Problema (Antes)'}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {ticket.fotosAvaria.map((url, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setLightboxUrl(url)}
                  className="aspect-square rounded-xl overflow-hidden border border-[#d8d9e0] dark:border-slate-700 cursor-pointer"
                >
                  <img src={url} alt={`Problema ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* CARD 2: Cronômetro & Ação de 1 Toque */}
      <section
        className={`rounded-2xl border p-4 sm:p-5 space-y-3 shadow-xs ${
          isRunning
            ? 'bg-gradient-to-br from-[#004B8D] to-[#0B0F19] text-white border-[#004B8D]'
            : 'bg-white dark:bg-[#111827] border-[#d8d9e0] dark:border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className={`w-5 h-5 ${isRunning ? 'text-sky-300 animate-pulse' : 'text-[#004B8D] dark:text-sky-400'}`} />
            <div>
              <div className={`text-[11px] font-bold uppercase ${isRunning ? 'text-sky-200' : 'text-[#4b5563] dark:text-slate-400'}`}>
                {isRunning ? 'Serviço em andamento' : 'Tempo contabilizado'}
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-black tracking-tight">
                {isRunning && activeStart
                  ? formatTimer(activeStart, tick)
                  : `${(ticket.totalHHT || 0).toFixed(2)}h`}
              </div>
            </div>
          </div>
          {isRunning && ticket.totalHHT > 0 && (
            <div className="text-right text-xs text-sky-200 font-mono">
              <div>Anterior</div>
              <div className="font-bold text-white">+ {ticket.totalHHT.toFixed(2)}h</div>
            </div>
          )}
        </div>

        {canStart && (
          <button
            type="button"
            disabled={busy}
            onClick={handleStart}
            className="w-full min-h-[56px] rounded-2xl bg-[#b01020] hover:bg-[#8f0d19] text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-md cursor-pointer active:scale-[0.99] disabled:opacity-60"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{busy ? 'Iniciando...' : 'Iniciar Serviço Agora'}</span>
          </button>
        )}

        {isRunning && (
          <button
            type="button"
            disabled={busy}
            onClick={handlePauseForMaterial}
            className="w-full min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Pause className="w-4 h-4" />
            <span>Pausar (Aguardando Peça / Material)</span>
          </button>
        )}

        {canReopen && (
          <button
            type="button"
            disabled={busy}
            onClick={handleReopen}
            className="w-full min-h-[50px] rounded-xl border-2 border-[#004B8D] dark:border-sky-400 text-[#004B8D] dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reabrir para Continuar Serviço</span>
          </button>
        )}
      </section>

      {/* CARD 3: Encerramento Visual */}
      {isRunning && (
        <section
          ref={checklistRef}
          className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm sm:text-base">Finalizar Serviço</h3>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[#374151] dark:text-slate-300">
              {isWaste
                ? `${hasPhoto ? 1 : 0}/1 obrigatório`
                : `${(hasPhoto ? 1 : 0) + (hasRelato ? 1 : 0)}/2 obrigatórios`}
            </span>
          </div>

          {/* Item 1: Fotos do serviço realizado */}
          <div
            className={`p-3.5 rounded-2xl border-2 space-y-2.5 transition-colors ${
              hasPhoto
                ? 'border-emerald-400/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-dashed border-[#b01020]/50 bg-red-50/30 dark:bg-red-950/15'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className={`w-4 h-4 ${hasPhoto ? 'text-emerald-600' : 'text-slate-400'}`}
                />
                <span>
                  {isWaste
                    ? '1. Foto(s) dos resíduos coletados *'
                    : '1. Foto(s) do serviço realizado *'}
                </span>
              </span>
              <span className="font-mono text-[#4b5563] dark:text-slate-400">{fotos.length}/6</span>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={fotos.length >= 6}
              className="w-full min-h-[48px] rounded-xl bg-white dark:bg-slate-900 border border-[#d8d9e0] dark:border-slate-700 text-[#b01020] dark:text-red-400 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Camera className="w-5 h-5" />
              <span>Tirar Foto ou Escolher da Galeria</span>
            </button>

            {fotos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {fotos.map((src, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-[#d8d9e0] dark:border-slate-700">
                    <img src={src} alt={`Depois ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setFotos((prev) => prev.filter((_, idx) => idx !== i))}
                      aria-label={`Remover foto ${i + 1}`}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Item 2: Descrição do realizado (opcional para coleta de resíduos) */}
          <div
            className={`p-3.5 rounded-2xl border-2 space-y-2.5 transition-colors ${
              hasRelato
                ? 'border-emerald-400/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                : isWaste
                ? 'border-slate-200 dark:border-slate-700'
                : 'border-dashed border-slate-300 dark:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <CheckCircle2
                className={`w-4 h-4 ${hasRelato ? 'text-emerald-600' : 'text-slate-400'}`}
              />
              <span>
                {isWaste
                  ? '2. Observações da coleta (opcional)'
                  : '2. Descrição do que foi realizado *'}
              </span>
            </div>

            <textarea
              rows={3}
              value={relato}
              onChange={(e) => setRelato(e.target.value)}
              placeholder={
                isWaste
                  ? 'Opcional: destinação, volume aproximado ou observações de segurança.'
                  : 'Ex: Trocado disjuntor 20A, reaperto nos bornes e teste de carga OK.'
              }
              className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <div className="flex flex-wrap gap-1.5">
              {quickRelatos.map((q) => (
                <button
                  type="button"
                  key={q}
                  onClick={() => setRelato((prev) => (prev.trim() ? `${prev.trim()} ${q}` : q))}
                  className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#374151] dark:text-slate-300 cursor-pointer"
                >
                  + {q}
                </button>
              ))}
            </div>
          </div>

          {/* Bloco Opcional: Peças / Materiais */}
          <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMaterials((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#374151] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Package className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
                <span>Peças / Materiais utilizados ({ticket.materiais.length}) — opcional</span>
              </span>
              <span>{showMaterials ? 'Ocultar' : 'Adicionar'}</span>
            </button>
            {showMaterials && (
              <div className="p-3 border-t border-[#d8d9e0] dark:border-slate-800 space-y-2">
                <form onSubmit={handleAddMaterial} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={matDesc}
                    onChange={(e) => setMatDesc(e.target.value)}
                    placeholder="Nome da peça/material..."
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
                    <option value="UTILIZADO">Utilizado</option>
                    <option value="SOLICITADO">Solicitado</option>
                    <option value="DISPONIVEL_ESTOQUE">Estoque</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-[#004B8D] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>
                {ticket.materiais.map((m) => (
                  <div
                    key={m.id}
                    className="text-xs flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/50"
                  >
                    <span>
                      {m.quantidade}x {m.descricao}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-[#4b5563] dark:text-slate-400">
                      {m.statusCompra.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleFinish}
            className={`w-full min-h-[56px] rounded-2xl font-extrabold text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer active:scale-[0.99] disabled:opacity-60 ${
              readyToFinish
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>{busy ? 'Finalizando...' : 'Finalizar Serviço e Enviar'}</span>
          </button>
        </section>
      )}

      {/* Resumo quando aguardando aprovação ou finalizado */}
      {(ticket.status === 'aguardando_aprovacao' || ticket.status === 'finalizado') && (
        <section className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="font-extrabold text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Serviço Enviado ({ticket.status === 'finalizado' ? 'Aprovado' : 'Aguardando Supervisão'})</span>
          </h3>
          {ticket.execucao?.relatoTecnico && (
            <p className="text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700">
              {ticket.execucao.relatoTecnico}
            </p>
          )}
          {(ticket.execucao?.fotosConclusao || []).length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {(ticket.execucao?.fotosConclusao || []).map((url, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setLightboxUrl(url)}
                  className="aspect-square rounded-xl overflow-hidden border border-[#d8d9e0] dark:border-slate-700 cursor-pointer"
                >
                  <img src={url} alt={`Depois ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modal ARPT */}
      <ArptModal
        ticket={{ ...ticket, arptDados: arptLocalSaved || ticket.arptDados }}
        isOpen={arptOpen}
        onClose={() => setArptOpen(false)}
        requiredNrs={requiredNrs}
        onSaved={(arpt) => setArptLocalSaved(arpt)}
      />

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Fechar foto"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Foto ampliada"
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};

export default OfficialExecutionView;
