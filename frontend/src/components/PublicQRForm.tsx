import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Building2,
  Wrench,
  Package,
  Truck,
  Recycle,
  AlertTriangle,
  Check,
  X,
  Send,
  ArrowLeft,
  AlertCircle,
  MapPin,
  Sun,
  Moon,
  Clock,
  Calendar,
  Info,
  ShieldAlert,
} from 'lucide-react';
import {
  RoomEnvironment,
  OsCategory,
  FinalidadeServico,
  Prioridade,
  Ticket,
  UserProfile,
  WasteType,
  WasteCollectionSettings,
} from '../types';
import {
  MaintenanceService,
  DEFAULT_WASTE_TYPES,
  DEFAULT_WASTE_COLLECTION_SETTINGS,
} from '../services/maintenanceService';
import { compressImageFile } from '../utils/imageCompress';
import { useTheme } from '../contexts/ThemeContext';
import { MamutLogo } from './MamutLogo';

interface PublicQRFormProps {
  rooms: RoomEnvironment[];
  initialRoomCode?: string | null;
  onExitToDashboard: () => void;
  prefillUser?: UserProfile | null;
  backLabel?: string;
  wasteTypes?: WasteType[];
  wasteCollectionSettings?: WasteCollectionSettings;
}

const SOLICITANTE_STORAGE_KEY = 'sigmanu_v2_last_solicitante';

const DAY_LABELS: Record<string, string> = {
  SEG: 'Seg',
  TER: 'Ter',
  QUA: 'Qua',
  QUI: 'Qui',
  SEX: 'Sex',
  SAB: 'Sáb',
  DOM: 'Dom',
};

function formatWasteDays(dias: string[]): string {
  if (!dias || dias.length === 0) return 'Consulte a supervisão';
  return dias.map((d) => DAY_LABELS[d.toUpperCase()] || d).join(', ');
}

function formatCategoryLabel(cat: OsCategory): string {
  if (cat === 'COLETA_RESIDUOS') return 'Coleta de Resíduos';
  if (cat === 'TRANSPORTE') return 'Transporte';
  if (cat === 'UNIDADE_MOVEL') return 'Unidade Móvel';
  if (cat === 'EQUIPAMENTO') return 'Equipamento';
  return 'Predial';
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

export const PublicQRForm: React.FC<PublicQRFormProps> = ({
  rooms,
  initialRoomCode,
  onExitToDashboard,
  prefillUser,
  backLabel = 'Painel',
  wasteTypes = DEFAULT_WASTE_TYPES,
  wasteCollectionSettings = DEFAULT_WASTE_COLLECTION_SETTINGS,
}) => {
  const { theme, toggleTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Identificação lembrada no navegador do celular para agilizar próximas OS
  const [nome, setNome] = useState('');
  const [nif, setNif] = useState('');
  const [email, setEmail] = useState('');

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [categoria, setCategoria] = useState<OsCategory>('PREDIAL');
  const [equipNome, setEquipNome] = useState('');
  const [equipPatrimonio, setEquipPatrimonio] = useState('');
  const [finalidade, setFinalidade] = useState<FinalidadeServico>('CORRETIVA');
  const [prioridade, setPrioridade] = useState<Prioridade>('MEDIA');
  const [descricao, setDescricao] = useState('');
  const [selectedWasteTypes, setSelectedWasteTypes] = useState<string[]>([]);
  // Unidade Móvel
  const [mobileLocal, setMobileLocal] = useState('');
  const [mobileDataChegada, setMobileDataChegada] = useState('');
  const [mobileDataInstalacao, setMobileDataInstalacao] = useState('');
  const [mobileDataDesinstalacao, setMobileDataDesinstalacao] = useState('');
  const [mobileDataSaida, setMobileDataSaida] = useState('');
  // Transporte
  const [transporteTipoCarga, setTransporteTipoCarga] = useState<'MATERIAL' | 'EQUIPAMENTO'>('MATERIAL');
  const [transporteDescricao, setTransporteDescricao] = useState('');
  const [transportePatrimonio, setTransportePatrimonio] = useState('');
  const [transporteOrigem, setTransporteOrigem] = useState('');
  const [transporteDestino, setTransporteDestino] = useState('');
  const [transporteDataHora, setTransporteDataHora] = useState('');

  const [fotos, setFotos] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<Ticket | null>(null);

  const isWaste = categoria === 'COLETA_RESIDUOS';
  const isTransporte = categoria === 'TRANSPORTE';
  const isUnidadeMovel = categoria === 'UNIDADE_MOVEL';
  const isEquipamento = categoria === 'EQUIPAMENTO';
  // Mantém apenas tipos ativos ordenados conforme configuração da supervisão
  const activeWasteTypes = [...wasteTypes]
    .filter((w) => w.ativo !== false)
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));

  const handleSelectCategoria = (nextCat: OsCategory) => {
    setCategoria(nextCat);
    setErro(null);
    if (nextCat === 'UNIDADE_MOVEL') {
      if (!(['CORRETIVA', 'INSTALACAO', 'DESINSTALACAO'] as FinalidadeServico[]).includes(finalidade)) {
        setFinalidade('CORRETIVA');
      }
    } else if (nextCat === 'TRANSPORTE') {
      setFinalidade('TRANSPORTE');
    } else if (nextCat === 'COLETA_RESIDUOS') {
      setFinalidade('COLETA');
    } else if (!(['CORRETIVA', 'PREVENTIVA', 'PREDITIVA', 'MELHORIA'] as FinalidadeServico[]).includes(finalidade)) {
      setFinalidade('CORRETIVA');
    }
  };

  const toggleWasteType = (nomeResiduo: string) => {
    setSelectedWasteTypes((prev) =>
      prev.includes(nomeResiduo)
        ? prev.filter((item) => item !== nomeResiduo)
        : [...prev, nomeResiduo],
    );
  };

  useEffect(() => {
    if (prefillUser) {
      setNome(prefillUser.nome);
      setNif(prefillUser.nif);
      setEmail(prefillUser.email);
      return;
    }
    const saved = localStorage.getItem(SOLICITANTE_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.nome) setNome(parsed.nome);
        if (parsed.nif) setNif(parsed.nif);
        if (parsed.email) setEmail(parsed.email);
      } catch {
        // ignora
      }
    }
  }, [prefillUser?.uid]);

  useEffect(() => {
    if (rooms.length === 0) return;
    if (initialRoomCode) {
      const normalized = initialRoomCode.toLowerCase();
      const matched = rooms.find(
        (r) =>
          r.codigo.toLowerCase() === normalized ||
          r.id.toLowerCase() === normalized ||
          (r.slug && r.slug.toLowerCase() === normalized)
      );
      if (matched) {
        setSelectedRoomId(matched.id);
        if (matched.isUnidadeMovel) {
          handleSelectCategoria('UNIDADE_MOVEL');
        }
        return;
      }
    }
    if (!selectedRoomId) {
      setSelectedRoomId(rooms[0].id);
    }
  }, [initialRoomCode, rooms, selectedRoomId]);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId);

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErro(null);

    try {
      const compressed: string[] = [];
      for (const file of files.slice(0, 6 - fotos.length)) {
        const { dataUrl } = await compressImageFile(file);
        compressed.push(dataUrl);
      }
      setFotos((prev) => [...prev, ...compressed].slice(0, 6));
    } catch (err: any) {
      setErro(err.message || 'Não foi possível processar a imagem selecionada.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (index: number) => {
    setFotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!selectedRoom) {
      setErro('Selecione o ambiente ou unidade móvel.');
      return;
    }
    if (nome.trim().length < 2 || nif.trim().length < 2 || !email.includes('@')) {
      setErro('Informe seu Nome completo, NIF e E-mail institucional válido.');
      return;
    }
    if (isWaste) {
      // Na coleta de resíduos, a descrição é opcional; exige-se ao menos 1 tipo e 1 foto
      if (selectedWasteTypes.length === 0) {
        setErro('Selecione pelo menos 1 tipo de resíduo para solicitar a coleta.');
        return;
      }
      if (fotos.length === 0) {
        setErro('É obrigatório anexar pelo menos 1 foto dos resíduos para solicitar a coleta.');
        return;
      }
    } else if (isTransporte) {
      if (transporteDescricao.trim().length < 2) {
        setErro(
          transporteTipoCarga === 'EQUIPAMENTO'
            ? 'Informe o nome do equipamento a ser transportado.'
            : 'Informe a descrição do material a ser transportado.',
        );
        return;
      }
      if (transporteOrigem.trim().length < 2) {
        setErro('Informe o local de origem do transporte.');
        return;
      }
      if (transporteDestino.trim().length < 2) {
        setErro('Informe o local de destino do transporte.');
        return;
      }
      if (!transporteDataHora) {
        setErro('Informe a data e hora prevista para a carga.');
        return;
      }
      if (fotos.length === 0) {
        setErro('É obrigatório anexar pelo menos 1 foto da carga/material para abrir a O.S.');
        return;
      }
    } else {
      if (descricao.trim().length < 5) {
        setErro('Descreva o problema encontrado com pelo menos 5 caracteres.');
        return;
      }
      if (fotos.length === 0) {
        setErro('É obrigatório anexar pelo menos 1 foto do problema para abrir a O.S.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      localStorage.setItem(
        SOLICITANTE_STORAGE_KEY,
        JSON.stringify({ nome: nome.trim(), nif: nif.trim(), email: email.trim() })
      );

      const unidadeMovelPayload = isUnidadeMovel
        ? {
            local: mobileLocal.trim() || undefined,
            dataChegada: finalidade === 'INSTALACAO' ? mobileDataChegada || undefined : undefined,
            dataInstalacao: finalidade === 'INSTALACAO' ? mobileDataInstalacao || undefined : undefined,
            dataDesinstalacao: finalidade === 'DESINSTALACAO' ? mobileDataDesinstalacao || undefined : undefined,
            dataSaida: finalidade === 'DESINSTALACAO' ? mobileDataSaida || undefined : undefined,
          }
        : undefined;

      const transporteIso =
        isTransporte && transporteDataHora
          ? (() => {
              const dt = new Date(transporteDataHora);
              return Number.isNaN(dt.getTime()) ? transporteDataHora : dt.toISOString();
            })()
          : undefined;

      const transportePayload = isTransporte
        ? {
            tipoCarga: transporteTipoCarga,
            descricao: transporteDescricao.trim(),
            patrimonio:
              transporteTipoCarga === 'EQUIPAMENTO' && transportePatrimonio.trim()
                ? transportePatrimonio.trim()
                : undefined,
            origem: transporteOrigem.trim(),
            destino: transporteDestino.trim(),
            dataHora: transporteIso,
          }
        : undefined;

      const descricaoFinal = isTransporte
        ? descricao.trim() ||
          `${transporteTipoCarga === 'EQUIPAMENTO' ? 'Equipamento' : 'Material'}: ${transporteDescricao.trim()} (${transporteOrigem.trim()} → ${transporteDestino.trim()})`
        : descricao.trim();

      const ticket = await MaintenanceService.createPublicTicket({
        categoria,
        equipamento:
          categoria === 'EQUIPAMENTO' && (equipNome.trim() || equipPatrimonio.trim())
            ? {
                nome: equipNome.trim() || undefined,
                patrimonio: equipPatrimonio.trim() || undefined,
              }
            : undefined,
        tipoAtendimento: 'INTERNO',
        finalidade: isWaste ? 'COLETA' : isTransporte ? 'TRANSPORTE' : finalidade,
        prioridade,
        solicitante: {
          nome: nome.trim(),
          nif: nif.trim(),
          email: email.trim(),
        },
        room: selectedRoom,
        descricao: descricaoFinal,
        fotosDataUrls: fotos,
        residuosTipos: isWaste ? selectedWasteTypes : undefined,
        unidadeMovel: unidadeMovelPayload,
        transporte: transportePayload,
        extra: {
          unidadeMovel: unidadeMovelPayload,
          transporte: transportePayload,
        },
      });

      setCreatedTicket(ticket);
    } catch (err: any) {
      setErro(err.message || 'Não foi possível registrar a O.S. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setCreatedTicket(null);
    setDescricao('');
    setSelectedWasteTypes([]);
    setEquipNome('');
    setEquipPatrimonio('');
    setMobileLocal('');
    setMobileDataChegada('');
    setMobileDataInstalacao('');
    setMobileDataDesinstalacao('');
    setMobileDataSaida('');
    setTransporteTipoCarga('MATERIAL');
    setTransporteDescricao('');
    setTransportePatrimonio('');
    setTransporteOrigem('');
    setTransporteDestino('');
    setTransporteDataHora('');
    setFotos([]);
    setErro(null);
  };

  return (
    <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] text-[#0f172a] dark:text-[#F1F5F9] flex flex-col">
      {/* Cabeçalho Institucional SIG-Manut + SENAI */}
      <header className="bg-[#b01020] text-white shadow-md">
        <div className="max-w-2xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MamutLogo size="sm" />
            <div className="min-w-0">
              <h1 className="font-black text-sm sm:text-base leading-tight truncate">
                SIG-Manut — Abrir O.S.
              </h1>
              <p className="text-[10.5px] text-red-100 truncate">
                Sistema Interno de Gestão - Manutenção • SENAI Ourinhos (7.94)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema claro ou escuro"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer flex items-center justify-center"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onExitToDashboard}
              aria-label={backLabel}
              className="flex items-center gap-1 min-h-[40px] min-w-[40px] justify-center px-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{backLabel}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-5">
        {createdTicket ? (
          <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center shadow-sm space-y-4">
            <CheckCircle2 className="w-16 h-16 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <div>
              <h2 className="text-xl font-black">Solicitação Registrada!</h2>
              <p className="text-sm text-[#374151] dark:text-slate-300 mt-1">
                {createdTicket.status === 'aguardando_autorizacao'
                  ? 'A O.S. de Equipamento foi encaminhada para autorização da Gestão responsável.'
                  : 'O Supervisor de Manutenção e a Gestão foram notificados.'}
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-left space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Protocolo:</span>
                <span className="font-mono font-bold text-[#b01020] dark:text-red-400">
                  {createdTicket.numeroOS}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400">Status:</span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                    createdTicket.status === 'aguardando_autorizacao'
                      ? 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800'
                      : 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800'
                  }`}
                >
                  {createdTicket.status === 'aguardando_autorizacao'
                    ? 'Aguardando autorização da Gestão'
                    : 'Novo (Aguardando triagem)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Ambiente:</span>
                <span className="font-semibold text-right">{createdTicket.ambiente.localNome}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Categoria:</span>
                <span className="font-semibold">{formatCategoryLabel(createdTicket.categoria)}</span>
              </div>
              {createdTicket.transporte && (
                <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Carga ({createdTicket.transporte.tipoCarga}):</span>
                    <span className="font-semibold text-right">
                      {createdTicket.transporte.descricao}
                      {createdTicket.transporte.patrimonio ? ` (${createdTicket.transporte.patrimonio})` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Trajeto:</span>
                    <span className="font-semibold text-right">
                      {createdTicket.transporte.origem} → {createdTicket.transporte.destino}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Previsão:</span>
                    <span className="font-semibold text-right">{formatDateBr(createdTicket.transporte.dataHora)}</span>
                  </div>
                </div>
              )}
              {createdTicket.unidadeMovel && (createdTicket.unidadeMovel.local || createdTicket.unidadeMovel.dataChegada || createdTicket.unidadeMovel.dataDesinstalacao) && (
                <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 space-y-1 text-xs">
                  {createdTicket.unidadeMovel.local && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Local Unid. Móvel:</span>
                      <span className="font-semibold text-right">{createdTicket.unidadeMovel.local}</span>
                    </div>
                  )}
                  {createdTicket.unidadeMovel.dataChegada && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Chegada / Instalação:</span>
                      <span className="font-semibold text-right">
                        {formatDateBr(createdTicket.unidadeMovel.dataChegada)} / {formatDateBr(createdTicket.unidadeMovel.dataInstalacao)}
                      </span>
                    </div>
                  )}
                  {createdTicket.unidadeMovel.dataDesinstalacao && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Desinstalação / Saída:</span>
                      <span className="font-semibold text-right">
                        {formatDateBr(createdTicket.unidadeMovel.dataDesinstalacao)} / {formatDateBr(createdTicket.unidadeMovel.dataSaida)}
                      </span>
                    </div>
                  )}
                </div>
              )}
              {createdTicket.residuosTipos && createdTicket.residuosTipos.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <span className="text-slate-500 dark:text-slate-400 block">Tipos de resíduo:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {createdTicket.residuosTipos.map((resNome) => {
                      const hazardous = /contaminad|perigos/i.test(resNome);
                      return (
                        <span
                          key={resNome}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            hazardous
                              ? 'bg-red-50 text-red-900 border-red-300 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800'
                              : 'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-800'
                          }`}
                        >
                          {hazardous && <AlertTriangle className="w-3 h-3 shrink-0" />}
                          <span>{resNome}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Fotos anexadas:</span>
                <span className="font-semibold">{createdTicket.fotosAvaria.length}</span>
              </div>
            </div>
            <p className="text-xs text-[#4b5563] dark:text-slate-400">
              Você receberá um e-mail em <strong>{createdTicket.solicitante.email}</strong> assim que o
              serviço for concluído e aprovado pela Supervisão.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2 justify-center">
              <button
                type="button"
                onClick={handleReset}
                className="px-5 py-2.5 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-sm font-bold cursor-pointer"
              >
                Abrir Nova O.S.
              </button>
              <button
                type="button"
                onClick={onExitToDashboard}
                className="px-5 py-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Acessar Painel Interno
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
          >
            {/* Ambiente Reconhecido via QR Code */}
            <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-[#b01020] dark:text-red-400 text-xs font-bold uppercase tracking-wider">
                <MapPin className="w-4 h-4" />
                <span>
                  {initialRoomCode ? 'Ambiente vinculado pelo QR Code' : 'Selecione o Ambiente / Unidade Móvel'}
                </span>
              </div>
              <select
                value={selectedRoomId}
                onChange={(e) => {
                  setSelectedRoomId(e.target.value);
                  const room = rooms.find((r) => r.id === e.target.value);
                  if (room?.isUnidadeMovel) handleSelectCategoria('UNIDADE_MOVEL');
                }}
                aria-label="Ambiente ou Unidade Móvel"
                className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#b01020]"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.codigo} — {r.nome} ({r.bloco})
                  </option>
                ))}
              </select>
              {selectedRoom && (
                <div className="space-y-0.5">
                  <p className="text-xs text-[#374151] dark:text-slate-300">
                    Setor: <strong>{selectedRoom.setor}</strong> • Tipo: <strong>{selectedRoom.tipo}</strong>
                    {selectedRoom.placaOuId ? ` • ID: ${selectedRoom.placaOuId}` : ''}
                  </p>
                  {selectedRoom.localizacaoSap && (
                    <p className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 break-all">
                      {selectedRoom.localizacaoSap}
                    </p>
                  )}
                </div>
              )}
            </div>

            {erro && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 text-xs font-semibold flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{erro}</span>
              </div>
            )}

            {/* Identificação do Solicitante (Sem Login) */}
            <section className="space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#374151] dark:text-slate-300">
                1. Identificação do Solicitante
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#b01020]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                    NIF *
                  </label>
                  <input
                    type="text"
                    required
                    value={nif}
                    onChange={(e) => setNif(e.target.value)}
                    placeholder="Ex: 12345"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono outline-none focus:ring-2 focus:ring-[#b01020]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                  E-mail institucional *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@sp.senai.br"
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#b01020]"
                />
              </div>
            </section>

            {/* Categoria da OS */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#374151] dark:text-slate-300">
                2. Tipo de Manutenção *
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: 'PREDIAL', label: 'Predial', Icon: Building2 },
                    { id: 'EQUIPAMENTO', label: 'Equipamento', Icon: Wrench },
                    { id: 'UNIDADE_MOVEL', label: 'Unid. Móvel', Icon: Truck },
                    { id: 'TRANSPORTE', label: 'Transporte', Icon: Package },
                    { id: 'COLETA_RESIDUOS', label: 'Coleta Resíduos', Icon: Recycle },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = categoria === id;
                  const activeClasses =
                    id === 'COLETA_RESIDUOS'
                      ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                      : id === 'TRANSPORTE'
                      ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm'
                      : 'bg-[#b01020] text-white border-[#b01020] shadow-sm';
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => handleSelectCategoria(id)}
                      className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? activeClasses
                          : 'bg-white dark:bg-slate-900 border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-center leading-tight">{label}</span>
                    </button>
                  );
                })}
              </div>

              {isEquipamento && (
                <div className="space-y-3 pt-2">
                  <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <span>
                      O.S. de Equipamento será enviada primeiro para autorização da Gestão responsável (Manutenção Interna ou Contratação de Terceiro).
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                        Nome do Equipamento (opcional)
                      </label>
                      <input
                        type="text"
                        value={equipNome}
                        onChange={(e) => setEquipNome(e.target.value)}
                        placeholder="Ex: Torno CNC, Projetor, Ar Split"
                        className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#b01020]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                        Nº Patrimônio / Série (opcional)
                      </label>
                      <input
                        type="text"
                        value={equipPatrimonio}
                        onChange={(e) => setEquipPatrimonio(e.target.value)}
                        placeholder="Ex: PAT-40821"
                        className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono outline-none focus:ring-2 focus:ring-[#b01020]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {isWaste && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800/80 text-emerald-950 dark:text-emerald-100 text-xs space-y-1.5">
                  <div className="flex items-center gap-2 font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>Horários recomendados para Coleta de Resíduos</span>
                  </div>
                  <p className="text-[12px] font-semibold">
                    Dias: <strong>{formatWasteDays(wasteCollectionSettings.diasSemana)}</strong> • Horário:{' '}
                    <strong className="font-mono">
                      {wasteCollectionSettings.horarioInicio} às {wasteCollectionSettings.horarioFim}
                    </strong>
                  </p>
                  {wasteCollectionSettings.janelasExtras && (
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{wasteCollectionSettings.janelasExtras}</span>
                    </p>
                  )}
                  {wasteCollectionSettings.observacoes && (
                    <p className="text-[11px] text-emerald-800/90 dark:text-emerald-200/90 flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{wasteCollectionSettings.observacoes}</span>
                    </p>
                  )}
                  <p className="text-[10.5px] italic text-emerald-700 dark:text-emerald-300">
                    Você pode registrar a solicitação a qualquer momento; o recolhimento será programado nas janelas acima.
                  </p>
                </div>
              )}
            </section>

            {/* Finalidade & Descrição (ou Tipos de Resíduo / Transporte / Unidade Móvel) */}
            <section className="space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#374151] dark:text-slate-300">
                {isWaste
                  ? '3. Tipos e Detalhes dos Resíduos'
                  : isTransporte
                  ? '3. Dados do Transporte'
                  : '3. Detalhes do Problema'}
              </h2>

              {isWaste ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="block text-xs font-bold text-[#374151] dark:text-slate-300">
                      Tipo(s) de Resíduo * (selecione 1 ou mais)
                    </label>
                    <span className="text-[11px] font-mono font-bold text-teal-700 dark:text-teal-400">
                      {selectedWasteTypes.length} selecionado(s)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeWasteTypes.map((wt) => {
                      const selected = selectedWasteTypes.includes(wt.nome);
                      const isDanger = wt.perigoso || /contaminad|perigos/i.test(wt.nome);
                      return (
                        <button
                          type="button"
                          key={wt.id}
                          aria-pressed={selected}
                          onClick={() => toggleWasteType(wt.nome)}
                          className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                            selected
                              ? isDanger
                                ? 'bg-red-50 dark:bg-red-950/50 border-[#b01020] text-red-900 dark:text-red-100 ring-1 ring-[#b01020]/30 shadow-xs'
                                : 'bg-teal-50 dark:bg-teal-950/45 border-teal-700 text-teal-900 dark:text-teal-100 ring-1 ring-teal-700/30 shadow-xs'
                              : 'bg-white dark:bg-slate-900 border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: wt.corHex }}
                          />
                          {isDanger && (
                            <AlertTriangle className="w-3.5 h-3.5 text-[#b01020] dark:text-red-400 shrink-0" />
                          )}
                          <span className="text-left">{wt.nome}</span>
                          {selected && (
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isDanger
                                  ? 'text-[#b01020] dark:text-red-400'
                                  : 'text-teal-700 dark:text-teal-400'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : isTransporte ? (
                <div className="space-y-3 p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-800/70">
                  <div>
                    <label className="block text-xs font-bold mb-1.5 text-[#374151] dark:text-slate-200">
                      Tipo de Carga *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['MATERIAL', 'EQUIPAMENTO'] as const).map((tipo) => (
                        <button
                          type="button"
                          key={tipo}
                          onClick={() => setTransporteTipoCarga(tipo)}
                          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            transporteTipoCarga === tipo
                              ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                              : 'bg-white dark:bg-slate-900 border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300'
                          }`}
                        >
                          {tipo === 'MATERIAL' ? 'Material / Insumos' : 'Equipamento'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {transporteTipoCarga === 'EQUIPAMENTO' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                          Qual equipamento? *
                        </label>
                        <input
                          type="text"
                          required
                          value={transporteDescricao}
                          onChange={(e) => setTransporteDescricao(e.target.value)}
                          placeholder="Ex: Máquina de Solda MIG"
                          className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                          Nº Patrimônio (opcional)
                        </label>
                        <input
                          type="text"
                          value={transportePatrimonio}
                          onChange={(e) => setTransportePatrimonio(e.target.value)}
                          placeholder="Ex: PAT-50219"
                          className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                        Descrição do Material *
                      </label>
                      <input
                        type="text"
                        required
                        value={transporteDescricao}
                        onChange={(e) => setTransporteDescricao(e.target.value)}
                        placeholder="Ex: 3 caixas de eletrodos, barras de aço, mobiliário..."
                        className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                        Local de Origem *
                      </label>
                      <input
                        type="text"
                        required
                        value={transporteOrigem}
                        onChange={(e) => setTransporteOrigem(e.target.value)}
                        placeholder="Ex: Bloco A — Almoxarifado"
                        className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                        Local de Destino *
                      </label>
                      <input
                        type="text"
                        required
                        value={transporteDestino}
                        onChange={(e) => setTransporteDestino(e.target.value)}
                        placeholder="Ex: Unidade Móvel / Bloco B"
                        className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                      Data e hora prevista para carga *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={transporteDataHora}
                      onChange={(e) => setTransporteDataHora(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                </div>
              ) : isUnidadeMovel ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'CORRETIVA', label: 'Corretiva' },
                        { id: 'INSTALACAO', label: 'Instalação' },
                        { id: 'DESINSTALACAO', label: 'Desinstalação' },
                      ] as Array<{ id: FinalidadeServico; label: string }>
                    ).map((f) => (
                      <button
                        type="button"
                        key={f.id}
                        onClick={() => setFinalidade(f.id)}
                        className={`min-h-[42px] px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                          finalidade === f.id
                            ? 'bg-[#004B8D] text-white border-[#004B8D]'
                            : 'border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {(finalidade === 'INSTALACAO' || finalidade === 'DESINSTALACAO') && (
                    <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/70 space-y-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                          Local da {finalidade === 'INSTALACAO' ? 'Instalação' : 'Desinstalação'}
                        </label>
                        <input
                          type="text"
                          value={mobileLocal}
                          onChange={(e) => setMobileLocal(e.target.value)}
                          placeholder="Ex: Prefeitura de Ourinhos — Praça Central"
                          className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#004B8D]"
                        />
                      </div>
                      {finalidade === 'INSTALACAO' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                              Data prevista de chegada
                            </label>
                            <input
                              type="date"
                              value={mobileDataChegada}
                              onChange={(e) => setMobileDataChegada(e.target.value)}
                              className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#004B8D]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                              Data prevista de instalação
                            </label>
                            <input
                              type="date"
                              value={mobileDataInstalacao}
                              onChange={(e) => setMobileDataInstalacao(e.target.value)}
                              className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#004B8D]"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                              Data prevista de desinstalação
                            </label>
                            <input
                              type="date"
                              value={mobileDataDesinstalacao}
                              onChange={(e) => setMobileDataDesinstalacao(e.target.value)}
                              className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#004B8D]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                              Data prevista de saída
                            </label>
                            <input
                              type="date"
                              value={mobileDataSaida}
                              onChange={(e) => setMobileDataSaida(e.target.value)}
                              className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#004B8D]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['CORRETIVA', 'PREVENTIVA', 'PREDITIVA', 'MELHORIA'] as FinalidadeServico[]).map((f) => (
                    <button
                      type="button"
                      key={f}
                      onClick={() => setFinalidade(f)}
                      className={`min-h-[42px] px-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        finalidade === f
                          ? 'bg-[#004B8D] text-white border-[#004B8D]'
                          : 'border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#374151] dark:text-slate-300">
                  {isWaste
                    ? 'Descrição dos resíduos (opcional)'
                    : isTransporte
                    ? 'Observações adicionais do transporte (opcional)'
                    : 'Descrição do problema encontrado *'}
                </label>
                <textarea
                  required={!isWaste && !isTransporte}
                  rows={3}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder={
                    isWaste
                      ? 'Opcional: volume aproximado, ponto exato na oficina ou observações de manuseio.'
                      : isTransporte
                      ? 'Opcional: cuidados especiais, peso aproximado, necessidade de empilhadeira ou contato no destino.'
                      : 'Descreva o defeito, local exato dentro do ambiente e se impede o uso da sala/equipamento.'
                  }
                  className="w-full p-3 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-[#b01020]"
                />
              </div>
            </section>

            {/* Fotos Obrigatórias (1 ou mais) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#374151] dark:text-slate-300">
                  {isWaste
                    ? '4. Fotos dos Resíduos * (mínimo 1)'
                    : isTransporte
                    ? '4. Fotos da Carga / Material * (mínimo 1)'
                    : '4. Fotos do Problema * (mínimo 1)'}
                </h2>
                <span className="text-xs font-mono text-[#4b5563] dark:text-slate-400">
                  {fotos.length}/6 foto(s)
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                capture="environment"
                onChange={handleFilesChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={fotos.length >= 6}
                className="w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-[#b01020]/50 hover:border-[#b01020] bg-red-50/40 dark:bg-red-950/20 text-[#b01020] dark:text-red-400 font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Camera className="w-5 h-5" />
                <span>Tirar Foto ou Escolher da Galeria</span>
              </button>

              {fotos.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                  {fotos.map((src, i) => (
                    <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-[#d8d9e0] dark:border-slate-700">
                      <img src={src} alt={`Evidência ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(i)}
                        aria-label={`Remover foto ${i + 1}`}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Enviar */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full py-3.5 rounded-xl text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer ${
                  isWaste
                    ? 'bg-teal-700 hover:bg-teal-800'
                    : isTransporte
                    ? 'bg-indigo-700 hover:bg-indigo-800'
                    : 'bg-[#b01020] hover:bg-[#8f0d19]'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Registrando O.S....'
                    : isWaste
                    ? 'Solicitar Coleta de Resíduos'
                    : isTransporte
                    ? 'Solicitar Transporte'
                    : isEquipamento
                    ? 'Enviar O.S. para Autorização da Gestão'
                    : 'Enviar Ordem de Serviço'}
                </span>
              </button>
              <p className="text-[11px] text-center text-[#4b5563] dark:text-slate-400 mt-2">
                A classificação de urgência e designação do auxiliar serão definidas pelo Supervisor de Manutenção.
              </p>
            </div>
          </form>
        )}
      </main>
    </div>
  );
};
