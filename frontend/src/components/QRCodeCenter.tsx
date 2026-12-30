import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Download,
  Printer,
  MapPin,
  ExternalLink,
  Search,
  Truck,
  CheckSquare,
  Square,
} from 'lucide-react';
import { RoomEnvironment } from '../types';
import { exportRoomsQRPdf } from '../utils/qrPdfExport';
import { MaintenanceService } from '../services/maintenanceService';

interface QRCodeCenterProps {
  rooms: RoomEnvironment[];
  onOpenQRPageForRoom: (roomCodigo: string) => void;
}

export const QRCodeCenter: React.FC<QRCodeCenterProps> = ({ rooms, onOpenQRPageForRoom }) => {
  const [search, setSearch] = useState('');
  const [blocoFiltro, setBlocoFiltro] = useState('TODOS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://sigmanut-senai.vercel.app';

  const blocos = useMemo(() => Array.from(new Set(rooms.map((r) => r.bloco))).sort(), [rooms]);

  const filtrados = useMemo(() => {
    const q = search.toLowerCase();
    return rooms.filter((r) => {
      const okQ =
        !q ||
        r.codigo.toLowerCase().includes(q) ||
        r.nome.toLowerCase().includes(q) ||
        (r.localizacaoSap || '').toLowerCase().includes(q) ||
        r.setor.toLowerCase().includes(q);
      const okBloco = blocoFiltro === 'TODOS' || r.bloco === blocoFiltro;
      return okQ && okBloco;
    });
  }, [rooms, search, blocoFiltro]);

  const targetRooms =
    selectedIds.length > 0 ? filtrados.filter((r) => selectedIds.includes(r.id)) : filtrados;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === filtrados.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtrados.map((r) => r.id));
    }
  };

  const handleExportPdf = async () => {
    if (targetRooms.length === 0) return;
    setExporting(true);
    try {
      await exportRoomsQRPdf(targetRooms, origin);
      void MaintenanceService.logOperationalEvent({
        acao: 'EXPORTACAO_QR_PDF',
        modulo: 'DOCUMENTOS',
        entidade: 'environments',
        entidadeLabel: `${targetRooms.length} QR Codes`,
        severidade: 'INFO',
        detalhes: { quantidade: targetRooms.length },
      });
    } catch (err: any) {
      alert(err.message || 'Erro ao gerar PDF dos QR Codes.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra de Ações */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar placa por código, nome ou setor..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#b01020]"
            />
          </div>
          <select
            value={blocoFiltro}
            onChange={(e) => setBlocoFiltro(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="TODOS">Todos os Blocos</option>
            {blocos.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={toggleAll}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            {selectedIds.length === filtrados.length && filtrados.length > 0 ? (
              <CheckSquare className="w-4 h-4 text-[#b01020]" />
            ) : (
              <Square className="w-4 h-4" />
            )}
            <span>{selectedIds.length > 0 ? `${selectedIds.length} selecionado(s)` : 'Selecionar todos'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">Imprimir A4</span>
          </button>
          <button
            type="button"
            disabled={exporting || targetRooms.length === 0}
            onClick={handleExportPdf}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>
              {exporting ? 'Gerando PDF...' : `Exportar PDF (${targetRooms.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Grade de Placas */}
      <div id="print-area" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtrados.map((room) => {
          const qrUrl = `${origin}/?localId=${encodeURIComponent(room.codigo)}`;
          const checked = selectedIds.includes(room.id);
          return (
            <div
              key={room.id}
              className={`bg-white dark:bg-[#111827] rounded-2xl p-5 border flex flex-col justify-between transition-colors print:border-2 print:border-black print:rounded-none print:break-inside-avoid ${
                checked ? 'border-[#b01020] ring-2 ring-[#b01020]/20' : 'border-[#d8d9e0] dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSelect(room.id)}
                      aria-label={`Selecionar ${room.codigo}`}
                      className="print:hidden cursor-pointer text-[#374151] dark:text-slate-300"
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#b01020]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <span className="font-black text-xs bg-[#b01020] text-white px-2 py-0.5 rounded print:text-black print:bg-transparent">
                      SENAI
                    </span>
                    <span className="text-[11px] font-bold text-[#4b5563] dark:text-slate-400 uppercase">
                      7.94
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#b01020] dark:text-red-400">
                    {room.codigo}
                  </span>
                </div>

                <div className="flex flex-col items-center p-4 bg-white rounded-xl border border-slate-200 mb-4 print:border-none">
                  <QRCodeSVG value={qrUrl} size={148} level="H" includeMargin />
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
                {room.localizacaoSap && (
                  <p
                    className="mt-1.5 text-[9.5px] font-mono text-slate-500 dark:text-slate-400 truncate"
                    title={room.localizacaoSap}
                  >
                    {room.localizacaoSap}
                  </p>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between print:hidden">
                <button
                  type="button"
                  onClick={() => onOpenQRPageForRoom(room.codigo)}
                  className="text-xs font-bold text-[#b01020] dark:text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Testar Abertura</span>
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
