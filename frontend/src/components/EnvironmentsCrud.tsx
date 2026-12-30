import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  Truck,
  Power,
} from 'lucide-react';
import { RoomEnvironment } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';

interface EnvironmentsCrudProps {
  rooms: RoomEnvironment[];
  onOpenQRPageForRoom: (roomCodigo: string) => void;
}

type EnvSortKey = 'codigo' | 'nome' | 'localizacaoSap' | 'bloco' | 'tipo' | 'ativo';

const TIPOS = [
  'Laboratório',
  'Oficina',
  'Sala de Aula',
  'Administrativo',
  'Auditório',
  'Área Comum',
  'Unidade Móvel',
];

export const EnvironmentsCrud: React.FC<EnvironmentsCrudProps> = ({
  rooms,
  onOpenQRPageForRoom,
}) => {
  const { canManageEnvsAndTags: isSupervisor } = useAuth();
  const [search, setSearch] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('TODOS');
  const [statusFiltro, setStatusFiltro] = useState<'TODOS' | 'ATIVOS' | 'INATIVOS'>('TODOS');
  const { sortState, toggleSort, sortItems } = useTableSort<EnvSortKey>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoomEnvironment | null>(null);
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const [bloco, setBloco] = useState('Bloco A');
  const [setor, setSetor] = useState('');
  const [tipo, setTipo] = useState('Laboratório');
  const [placaOuId, setPlacaOuId] = useState('');
  const [localizacaoSap, setLocalizacaoSap] = useState('');
  const [observacao, setObservacao] = useState('');
  const [ativo, setAtivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const q = search.toLowerCase();
    return rooms.filter((r) => {
      const okQ =
        !q ||
        r.codigo.toLowerCase().includes(q) ||
        r.nome.toLowerCase().includes(q) ||
        (r.localizacaoSap || '').toLowerCase().includes(q) ||
        (r.observacao || '').toLowerCase().includes(q) ||
        r.bloco.toLowerCase().includes(q) ||
        r.setor.toLowerCase().includes(q);
      const okTipo = tipoFiltro === 'TODOS' || r.tipo === tipoFiltro;
      const okStatus =
        statusFiltro === 'TODOS' ||
        (statusFiltro === 'ATIVOS' && r.ativo) ||
        (statusFiltro === 'INATIVOS' && !r.ativo);
      return okQ && okTipo && okStatus;
    });
  }, [rooms, search, tipoFiltro, statusFiltro]);

  const sortedRooms = useMemo(
    () =>
      sortItems(filtrados, {
        codigo: (r) => r.codigo,
        nome: (r) => r.nome,
        localizacaoSap: (r) => r.localizacaoSap || '',
        bloco: (r) => `${r.bloco} ${r.setor}`,
        tipo: (r) => r.tipo,
        ativo: (r) => (r.ativo ? 'Ativo' : 'Inativo'),
      }),
    [filtrados, sortItems],
  );

  const openCreate = () => {
    setEditing(null);
    setCodigo('');
    setNome('');
    setBloco('Bloco A');
    setSetor('');
    setTipo('Laboratório');
    setPlacaOuId('');
    setLocalizacaoSap('');
    setObservacao('');
    setAtivo(true);
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (room: RoomEnvironment) => {
    setEditing(room);
    setCodigo(room.codigo);
    setNome(room.nome);
    setBloco(room.bloco);
    setSetor(room.setor);
    setTipo(room.tipo);
    setPlacaOuId(room.placaOuId || '');
    setLocalizacaoSap(room.localizacaoSap || '');
    setObservacao(room.observacao || '');
    setAtivo(room.ativo);
    setErro(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (!codigo.trim() || !nome.trim() || !bloco.trim() || !setor.trim()) {
      setErro('Preencha código, nome, bloco e setor.');
      return;
    }

    setSaving(true);
    try {
      const isUM = tipo === 'Unidade Móvel';
      if (editing) {
        await MaintenanceService.updateRoom(editing.id, {
          codigo: codigo.trim().toUpperCase(),
          nome: nome.trim(),
          bloco: bloco.trim(),
          setor: setor.trim(),
          tipo,
          isUnidadeMovel: isUM,
          placaOuId: isUM ? placaOuId.trim() || undefined : undefined,
          localizacaoSap: localizacaoSap.trim() || undefined,
          observacao: observacao.trim() || undefined,
          ativo,
        });
      } else {
        await MaintenanceService.createRoom({
          codigo: codigo.trim().toUpperCase(),
          nome: nome.trim(),
          bloco: bloco.trim(),
          setor: setor.trim(),
          tipo,
          isUnidadeMovel: isUM,
          placaOuId: isUM ? placaOuId.trim() || undefined : undefined,
          localizacaoSap: localizacaoSap.trim() || undefined,
          observacao: observacao.trim() || undefined,
          ativo,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar ambiente.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAtivo = async (room: RoomEnvironment) => {
    try {
      await MaintenanceService.updateRoom(room.id, { ativo: !room.ativo });
    } catch (err: any) {
      alert(err.message || 'Não foi possível alterar o status do ambiente.');
    }
  };

  const handleDelete = async (room: RoomEnvironment) => {
    if (!window.confirm(`Excluir permanentemente o ambiente "${room.codigo} — ${room.nome}"?`)) {
      return;
    }
    try {
      await MaintenanceService.deleteRoom(room.id);
    } catch (err: any) {
      alert(err.message || 'Não foi possível excluir o ambiente.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho & Filtros */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código, nome, bloco ou setor..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#b01020]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={tipoFiltro}
            onChange={(e) => setTipoFiltro(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODOS">Todos os Tipos</option>
            {TIPOS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={statusFiltro}
            onChange={(e) => setStatusFiltro(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODOS">Todos</option>
            <option value="ATIVOS">Ativos</option>
            <option value="INATIVOS">Inativos</option>
          </select>

          {isSupervisor && (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Ambiente</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabela Responsiva */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[#374151] dark:text-slate-300 font-bold uppercase text-[11px] border-b border-[#d8d9e0] dark:border-slate-800">
              <tr>
                <SortableHeader label="Código" sortKey="codigo" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="Ambiente" sortKey="nome" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="Localização SAP" sortKey="localizacaoSap" sortState={sortState} onToggle={toggleSort} className="py-3 px-4 hidden xl:table-cell" />
                <SortableHeader label="Bloco / Setor" sortKey="bloco" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="Tipo" sortKey="tipo" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <SortableHeader label="Status" sortKey="ativo" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedRooms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#4b5563] dark:text-slate-400">
                    Nenhum ambiente encontrado.
                  </td>
                </tr>
              ) : (
                sortedRooms.map((room) => (
                  <tr key={room.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-bold text-[#b01020] dark:text-red-400 whitespace-nowrap">
                      {room.codigo}
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      <div className="flex items-center gap-1.5">
                        {room.isUnidadeMovel && <Truck className="w-4 h-4 text-emerald-600 shrink-0" />}
                        <span>{room.nome}</span>
                      </div>
                      {room.placaOuId && (
                        <div className="text-[11px] font-mono text-[#4b5563] dark:text-slate-400">
                          ID: {room.placaOuId}
                        </div>
                      )}
                      {room.localizacaoSap && (
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 xl:hidden truncate max-w-[260px]" title={room.localizacaoSap}>
                          {room.localizacaoSap}
                        </div>
                      )}
                      {room.observacao && room.observacao !== room.localizacaoSap && (
                        <div className="text-[10px] text-amber-700 dark:text-amber-300 xl:hidden truncate max-w-[260px]" title={room.observacao}>
                          Obs: {room.observacao}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] font-mono text-[#4b5563] dark:text-slate-400 hidden xl:table-cell">
                      <div>{room.localizacaoSap || '—'}</div>
                      {room.observacao && room.observacao !== room.localizacaoSap && (
                        <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400 mt-0.5 max-w-[280px] truncate" title={room.observacao}>
                          Obs: {room.observacao}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#374151] dark:text-slate-300">
                      <div>{room.bloco}</div>
                      <div className="text-[#4b5563] dark:text-slate-400">{room.setor}</div>
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">{room.tipo}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          room.ativo
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {room.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Abrir página QR"
                          onClick={() => onOpenQRPageForRoom(room.codigo)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-[#004B8D] dark:text-sky-400 cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        {isSupervisor && (
                          <>
                            <button
                              type="button"
                              title="Editar"
                              onClick={() => openEdit(room)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-[#374151] dark:text-slate-300 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title={room.ativo ? 'Desativar' : 'Reativar'}
                              onClick={() => handleToggleAtivo(room)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 dark:text-amber-400 cursor-pointer"
                            >
                              <Power className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Excluir"
                              onClick={() => handleDelete(room)}
                              className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-[#b01020] dark:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Criar/Editar */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="bg-[#b01020] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Building2 className="w-5 h-5" />
                <span>{editing ? 'Editar Ambiente' : 'Novo Ambiente / Unidade Móvel'}</span>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs sm:text-sm">
              {erro && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-[#b01020] dark:text-red-300 text-xs font-semibold">
                  {erro}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Código *</label>
                  <input
                    type="text"
                    required
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="SL-02"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Nome do Ambiente *</label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: Oficina de Elétrica Predial"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Bloco / Pavimento *</label>
                  <input
                    type="text"
                    required
                    value={bloco}
                    onChange={(e) => setBloco(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Setor *</label>
                  <input
                    type="text"
                    required
                    value={setor}
                    onChange={(e) => setSetor(e.target.value)}
                    placeholder="Ex: Metalmecânica"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Tipo</label>
                  <select
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {TIPOS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                {tipo === 'Unidade Móvel' ? (
                  <div>
                    <label className="block text-xs font-bold mb-1">Placa / ID</label>
                    <input
                      type="text"
                      value={placaOuId}
                      onChange={(e) => setPlacaOuId(e.target.value)}
                      placeholder="UM-SENAI-02"
                      className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                ) : (
                  <label className="flex items-center gap-2 pt-6 cursor-pointer text-xs font-semibold">
                    <input type="checkbox" checked={ativo} onChange={() => setAtivo(!ativo)} />
                    <span>Ambiente ativo (exibe QR Code)</span>
                  </label>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Localização SAP (opcional)</label>
                <input
                  type="text"
                  value={localizacaoSap}
                  onChange={(e) => setLocalizacaoSap(e.target.value)}
                  placeholder="Ex.: Localiz. 20920001 2092_A00_ADM_SL17_SECRETARIA"
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Observação (opcional)</label>
                <textarea
                  rows={2}
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Anotações adicionais sobre o ambiente..."
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#d8d9e0] dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : 'Salvar Ambiente'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
