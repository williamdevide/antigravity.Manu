import React, { useMemo, useState } from 'react';
import {
  Award,
  Plus,
  Pencil,
  Trash2,
  X,
  Power,
  Search,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { Certification } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';

interface CertificationsCrudProps {
  certifications: Certification[];
}

type CertSortKey = 'codigo' | 'nome' | 'exigeArpt' | 'ativo';
type ArptFilter = 'TODOS' | 'COM_ARPT' | 'SEM_ARPT';

export const CertificationsCrud: React.FC<CertificationsCrudProps> = ({ certifications }) => {
  const { canManageEnvsAndTags: canEdit } = useAuth();
  const [search, setSearch] = useState('');
  const [arptFilter, setArptFilter] = useState<ArptFilter>('TODOS');
  const { sortState, toggleSort, sortItems } = useTableSort<CertSortKey>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Certification | null>(null);
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [exigeArpt, setExigeArpt] = useState(false);
  const [ativo, setAtivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certifications.filter((c) => {
      const okQ =
        !q ||
        c.codigo.toLowerCase().includes(q) ||
        c.nome.toLowerCase().includes(q) ||
        (c.descricao || '').toLowerCase().includes(q);
      const okArpt =
        arptFilter === 'TODOS' ||
        (arptFilter === 'COM_ARPT' && c.exigeArpt) ||
        (arptFilter === 'SEM_ARPT' && !c.exigeArpt);
      return okQ && okArpt;
    });
  }, [certifications, search, arptFilter]);

  const sortedCerts = useMemo(
    () =>
      sortItems(filtrados, {
        codigo: (c) => c.codigo,
        nome: (c) => c.nome,
        exigeArpt: (c) => (c.exigeArpt ? 1 : 0),
        ativo: (c) => (c.ativo !== false ? 'Ativo' : 'Inativo'),
      }),
    [filtrados, sortItems],
  );

  const openCreate = () => {
    setEditing(null);
    setCodigo('');
    setNome('');
    setDescricao('');
    setExigeArpt(false);
    setAtivo(true);
    setErro(null);
    setModalOpen(true);
  };

  const openEdit = (cert: Certification) => {
    setEditing(cert);
    setCodigo(cert.codigo);
    setNome(cert.nome);
    setDescricao(cert.descricao || '');
    setExigeArpt(Boolean(cert.exigeArpt));
    setAtivo(cert.ativo !== false);
    setErro(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    const trimmedCodigo = codigo.trim().toUpperCase();
    const trimmedNome = nome.trim();

    if (trimmedCodigo.length < 2) {
      setErro('Informe o código da norma ou certificação (mínimo 2 caracteres).');
      return;
    }
    if (trimmedNome.length < 3) {
      setErro('Informe o nome completo da certificação (mínimo 3 caracteres).');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await MaintenanceService.updateCertification(editing.id, {
          codigo: trimmedCodigo,
          nome: trimmedNome,
          descricao: descricao.trim() || undefined,
          exigeArpt,
          ativo,
        });
      } else {
        await MaintenanceService.createCertification({
          codigo: trimmedCodigo,
          nome: trimmedNome,
          descricao: descricao.trim() || undefined,
          exigeArpt,
          ativo,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar certificação.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cert: Certification) => {
    if (
      !window.confirm(
        `Excluir a certificação "${cert.codigo} — ${cert.nome}"?\nOs vínculos existentes com usuários e etiquetas também serão removidos.`,
      )
    ) {
      return;
    }
    try {
      await MaintenanceService.deleteCertification(cert.id);
    } catch (err: any) {
      alert(err?.message || 'Não foi possível excluir a certificação.');
    }
  };

  const handleToggleArpt = async (cert: Certification) => {
    if (!canEdit) return;
    try {
      await MaintenanceService.updateCertification(cert.id, { exigeArpt: !cert.exigeArpt });
    } catch (err: any) {
      alert(err?.message || 'Não foi possível alterar a exigência de ARPT.');
    }
  };

  const handleToggleActive = async (cert: Certification) => {
    if (!canEdit) return;
    try {
      await MaintenanceService.updateCertification(cert.id, { ativo: cert.ativo === false });
    } catch (err: any) {
      alert(err?.message || 'Não foi possível alterar o status.');
    }
  };

  const totalArpt = useMemo(
    () => certifications.filter((c) => c.exigeArpt && c.ativo !== false).length,
    [certifications],
  );
  const totalAtivas = useMemo(
    () => certifications.filter((c) => c.ativo !== false).length,
    [certifications],
  );

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
            <Award className="w-5 h-5 text-[#b01020]" />
            <span>NRs &amp; Certificados</span>
          </h2>
          <p className="text-xs text-[#4b5563] dark:text-slate-400">
            Cadastre normas regulamentadoras e habilitações técnicas exigidas nas etiquetas de classificação e vinculadas aos profissionais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-bold text-[#374151] dark:text-slate-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {totalAtivas} ativa(s)
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 font-bold text-amber-900 dark:text-amber-300">
            <ShieldAlert className="w-3.5 h-3.5 text-[#b01020] dark:text-amber-400" />
            {totalArpt} exige(m) ARPT
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova NR / Certificado</span>
            </button>
          )}
        </div>
      </div>

      {/* Busca e Filtros */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código (ex.: NR-10), nome ou descrição..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#b01020]"
          />
        </div>
        <select
          value={arptFilter}
          onChange={(e) => setArptFilter(e.target.value as ArptFilter)}
          className="px-3 py-2 text-xs rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
        >
          <option value="TODOS">Todas as NRs</option>
          <option value="COM_ARPT">Apenas que exigem ARPT</option>
          <option value="SEM_ARPT">Sem exigência de ARPT</option>
        </select>
      </div>

      {/* Tabela */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[#374151] dark:text-slate-300 font-bold uppercase text-[11px] border-b border-[#d8d9e0] dark:border-slate-800">
              <tr>
                <SortableHeader
                  label="Código"
                  sortKey="codigo"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-3 px-4"
                />
                <SortableHeader
                  label="Nome & Descrição"
                  sortKey="nome"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-3 px-4"
                />
                <SortableHeader
                  label="Exige ARPT"
                  sortKey="exigeArpt"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-3 px-4"
                />
                <SortableHeader
                  label="Status"
                  sortKey="ativo"
                  sortState={sortState}
                  onToggle={toggleSort}
                  className="py-3 px-4"
                />
                {canEdit && <th className="py-3 px-4 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedCerts.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 5 : 4}
                    className="py-10 px-4 text-center text-xs text-[#4b5563] dark:text-slate-400"
                  >
                    Nenhuma NR ou certificação encontrada.
                  </td>
                </tr>
              ) : (
                sortedCerts.map((cert) => (
                  <tr
                    key={cert.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                      cert.ativo === false ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#004B8D]/10 dark:bg-sky-950/60 border border-[#004B8D]/25 dark:border-sky-800 font-mono text-xs font-extrabold text-[#004B8D] dark:text-sky-300">
                        {cert.codigo}
                      </span>
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="font-bold text-slate-900 dark:text-white leading-snug">
                        {cert.nome}
                      </div>
                      {cert.descricao && (
                        <div className="text-xs text-[#4b5563] dark:text-slate-400 mt-0.5 leading-snug">
                          {cert.descricao}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleToggleArpt(cert)}
                        title={
                          canEdit
                            ? cert.exigeArpt
                              ? 'Clique para remover exigência de ARPT'
                              : 'Clique para exigir ARPT nesta norma'
                            : undefined
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                          canEdit ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
                        } ${
                          cert.exigeArpt
                            ? 'bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-[#b01020] dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>{cert.exigeArpt ? 'Exige ARPT' : 'Opcional'}</span>
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          cert.ativo !== false
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {cert.ativo !== false ? 'Ativa' : 'Inativa'}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Editar"
                            onClick={() => openEdit(cert)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title={cert.ativo === false ? 'Ativar' : 'Desativar'}
                            onClick={() => handleToggleActive(cert)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Excluir"
                            onClick={() => handleDelete(cert)}
                            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-[#b01020] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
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
            <div className="bg-[#0f172a] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Award className="w-5 h-5 text-red-400" />
                <span>{editing ? 'Editar NR / Certificado' : 'Nova NR / Certificado'}</span>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm">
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
                    onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                    placeholder="Ex: NR-35"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Nome da Norma / Certificado *</label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: Trabalho em Altura"
                    className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Descrição (opcional)</label>
                <textarea
                  rows={3}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Detalhe quando esta certificação é obrigatória e o escopo de segurança."
                  className="w-full p-2.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 resize-none"
                />
              </div>

              {/* Toggle destacado Exige ARPT */}
              <label
                className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-colors ${
                  exigeArpt
                    ? 'border-[#b01020]/60 bg-amber-50 dark:bg-amber-950/35 dark:border-amber-600/70'
                    : 'border-[#d8d9e0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-amber-400'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold flex items-center gap-1.5 text-[#b01020] dark:text-amber-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Exige ARPT (Análise de Risco para Permissão de Trabalho)</span>
                  </div>
                  <p className="text-[11px] text-[#4b5563] dark:text-slate-400 leading-snug">
                    Quando ativa, toda O.S. vinculada a esta NR ativa automaticamente o preenchimento e controle da ARPT antes da execução.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={exigeArpt}
                  onChange={(e) => setExigeArpt(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#b01020] shrink-0 cursor-pointer"
                />
              </label>

              {editing && (
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={ativo}
                    onChange={(e) => setAtivo(e.target.checked)}
                    className="w-4 h-4 accent-[#004B8D] cursor-pointer"
                  />
                  <span>Certificação ativa para vínculo com usuários e etiquetas</span>
                </label>
              )}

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
                  {saving ? 'Salvando...' : 'Salvar Certificação'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default CertificationsCrud;
