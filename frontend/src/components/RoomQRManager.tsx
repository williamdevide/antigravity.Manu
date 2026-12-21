import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Building2, Plus, Printer, MapPin, ExternalLink, Truck } from 'lucide-react';
import { RoomEnvironment } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';

interface RoomQRManagerProps {
  rooms: RoomEnvironment[];
  onOpenQRPageForRoom: (roomCodigo: string) => void;
}

export const RoomQRManager: React.FC<RoomQRManagerProps> = ({ rooms, onOpenQRPageForRoom }) => {
  const { isSupervisor } = useAuth();
  const [showAddForm, setShowAddForm] = useState(false);
  const [novoCodigo, setNovoCodigo] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [novoBloco, setNovoBloco] = useState('Bloco A');
  const [novoSetor, setNovoSetor] = useState('Metalmecânica');
  const [novoTipo, setNovoTipo] = useState('Laboratório');
  const [placaOuId, setPlacaOuId] = useState('');

  const getQRUrl = (codigo: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://sigmanu.senai.br';
    return `${origin}/?localId=${encodeURIComponent(codigo)}`;
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoNome.trim() || !novoCodigo.trim()) return;

    await MaintenanceService.createRoom({
      codigo: novoCodigo.trim().toUpperCase(),
      nome: novoNome.trim(),
      bloco: novoBloco.trim(),
      setor: novoSetor.trim(),
      tipo: novoTipo,
      isUnidadeMovel: novoTipo === 'Unidade Móvel',
      placaOuId: novoTipo === 'Unidade Móvel' ? placaOuId.trim() || undefined : undefined,
      ativo: true,
    });

    setNovoCodigo('');
    setNovoNome('');
    setPlacaOuId('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white dark:bg-[#111827] p-4 sm:p-6 rounded-2xl border border-[#d8d9e0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold">Ambientes, Unidades Móveis & Placas QR Code</h2>
            <span className="text-xs font-mono bg-red-100 dark:bg-red-950 text-[#b01020] dark:text-red-400 font-bold px-2 py-0.5 rounded-full">
              {rooms.length}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#4b5563] dark:text-slate-400 mt-0.5">
            Cada QR Code abre diretamente a página pública mobile de abertura de O.S. vinculada ao local.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-[#d8d9e0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Placas</span>
          </button>
          {isSupervisor && (
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'Fechar' : 'Novo Ambiente / UM'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Cadastro */}
      {showAddForm && (
        <form
          onSubmit={handleCreateRoom}
          className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-[#b01020]/40 space-y-4 text-xs"
        >
          <h3 className="font-bold text-sm flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#b01020]" />
            <span>Cadastrar Ambiente ou Unidade Móvel</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1">Código *</label>
              <input
                type="text"
                required
                value={novoCodigo}
                onChange={(e) => setNovoCodigo(e.target.value)}
                placeholder="Ex: SL-03 ou UM-02"
                className="w-full p-2.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold mb-1">Nome do Ambiente / Unidade *</label>
              <input
                type="text"
                required
                value={novoNome}
                onChange={(e) => setNovoNome(e.target.value)}
                placeholder="Ex: Laboratório de Metrologia"
                className="w-full p-2.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Bloco / Local</label>
              <input
                type="text"
                value={novoBloco}
                onChange={(e) => setNovoBloco(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Setor</label>
              <input
                type="text"
                value={novoSetor}
                onChange={(e) => setNovoSetor(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Tipo</label>
              <select
                value={novoTipo}
                onChange={(e) => setNovoTipo(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Laboratório">Laboratório</option>
                <option value="Oficina">Oficina</option>
                <option value="Sala de Aula">Sala de Aula</option>
                <option value="Administrativo">Administrativo</option>
                <option value="Auditório">Auditório</option>
                <option value="Área Comum">Área Comum</option>
                <option value="Unidade Móvel">Unidade Móvel</option>
              </select>
            </div>
            {novoTipo === 'Unidade Móvel' && (
              <div className="sm:col-span-3">
                <label className="block font-bold mb-1">Placa ou Identificação da Unidade Móvel</label>
                <input
                  type="text"
                  value={placaOuId}
                  onChange={(e) => setPlacaOuId(e.target.value)}
                  placeholder="Ex: UM-SENAI-02"
                  className="w-full p-2.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-lg font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#b01020] text-white font-bold cursor-pointer"
            >
              Salvar
            </button>
          </div>
        </form>
      )}

      {/* Grade de Placas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.map((room) => {
          const qrUrl = getQRUrl(room.codigo);
          return (
            <div
              key={room.id}
              className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#d8d9e0] dark:border-slate-800 flex flex-col justify-between print:border-2 print:border-black print:rounded-none print:break-inside-avoid"
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-xs bg-[#b01020] text-white px-2 py-0.5 rounded print:text-black print:bg-transparent">
                      SENAI
                    </span>
                    <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400 uppercase">
                      Ourinhos 7.94
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#b01020] dark:text-red-400">
                    {room.codigo}
                  </span>
                </div>

                <div className="flex flex-col items-center p-4 bg-white rounded-xl border border-slate-200 mb-4 print:border-none">
                  <QRCodeSVG value={qrUrl} size={140} level="H" includeMargin />
                  <span className="text-[10px] text-slate-600 mt-1.5 font-mono">
                    Escaneie para abrir O.S.
                  </span>
                </div>

                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  {room.isUnidadeMovel && <Truck className="w-4 h-4 text-emerald-600 shrink-0" />}
                  <span className="truncate">{room.nome}</span>
                </h3>
                <div className="flex items-center gap-1.5 text-xs text-[#4b5563] dark:text-slate-400 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#b01020] shrink-0" />
                  <span>
                    {room.bloco} • {room.setor}
                  </span>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between print:hidden">
                <button
                  type="button"
                  onClick={() => onOpenQRPageForRoom(room.codigo)}
                  className="text-xs font-bold text-[#b01020] dark:text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir Página QR</span>
                </button>
                <span className="text-[11px] text-[#4b5563] dark:text-slate-400">{room.tipo}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
