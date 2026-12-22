import nodemailer, { type Transporter } from 'nodemailer';

export interface TicketOpenedPayload {
  ticketId: string;
  numeroOS: string;
  categoria: string;
  finalidade: string;
  prioridade?: string;
  equipamento?: {
    nome?: string;
    patrimonio?: string;
    serie?: string;
  };
  ambiente: {
    codigo?: string;
    localNome: string;
    bloco: string;
    setor: string;
  };
  solicitante: {
    nome: string;
    email: string;
    nif: string;
  };
  descricao: string;
  quantidadeFotos: number;
  destinatariosSupervisores: string[];
  destinatariosGestao: string[];
}

export interface TicketNotificationPayload {
  ticketId: string;
  numeroOS?: string;
  categoria?: string;
  finalidade: string;
  tipoAtendimento: string;
  equipamento?: {
    nome?: string;
    patrimonio?: string;
    serie?: string;
  };
  totalHHT?: number;
  ambiente: {
    codigo?: string;
    localNome: string;
    bloco: string;
    setor: string;
  };
  solicitante: {
    nome: string;
    email: string;
    nif: string;
  };
  descricao: string;
  tecnicos: Array<{ nome: string; nif?: string }>;
  materiais?: Array<{ descricao: string; quantidade: number }>;
  execucao: {
    dataInicio?: string;
    dataConclusao?: string;
    relatoTecnico: string;
  };
  avaliacao: {
    status: string;
    observacoes: string;
    validadoPor: {
      nome: string;
      email: string;
      nif: string;
      validadoEm: string;
    };
  };
  destinatariosDirecao: string[];
}

function maskEmail(email?: string): string {
  if (!email || !email.includes('@')) return '***';
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

function escapeHtml(text?: string): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCategoria(cat?: string): string {
  switch (cat) {
    case 'PREDIAL':
      return 'Predial';
    case 'EQUIPAMENTO':
      return 'Equipamento';
    case 'UNIDADE_MOVEL':
      return 'Unidade Móvel';
    default:
      return cat || 'Predial';
  }
}

export class MailService {
  private transporter: Transporter | null = null;
  private isDevMode = false;

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      console.log(`[MailService] Conectado ao servidor SMTP: ${host}:${port}`);
    } else {
      this.isDevMode = true;
      console.log('[MailService] Modo desenvolvimento ativo (preview em console). Configure SMTP_* no .env para envio real.');
    }
  }

  private buildOpenedTemplate(payload: TicketOpenedPayload): string {
    const osLabel = escapeHtml(payload.numeroOS || payload.ticketId);
    const equipHtml =
      payload.categoria === 'EQUIPAMENTO' && (payload.equipamento?.nome || payload.equipamento?.patrimonio)
        ? `<div class="field"><strong>Equipamento:</strong> ${escapeHtml(payload.equipamento?.nome || 'N/I')}${
            payload.equipamento?.patrimonio ? ` (Patrimônio: ${escapeHtml(payload.equipamento.patrimonio)})` : ''
          }</div>`
        : '';

    return `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #edeef2; margin: 0; padding: 20px; color: #0f172a; }
        .card { background-color: #ffffff; max-width: 640px; margin: 0 auto; border-radius: 10px; overflow: hidden; border: 1px solid #d8d9e0; }
        .header { background-color: #b01020; padding: 22px 24px; color: #ffffff; }
        .header h1 { margin: 0; font-size: 18px; font-weight: 800; letter-spacing: 0.3px; }
        .header p { margin: 4px 0 0 0; font-size: 13px; opacity: 0.92; }
        .content { padding: 24px; font-size: 14px; line-height: 1.5; }
        .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background-color: #fef3c7; color: #92400e; text-transform: uppercase; }
        .field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 14px 0; }
        .field { font-size: 13px; }
        .box { background-color: #f8fafc; border-left: 4px solid #b01020; padding: 12px 14px; border-radius: 4px; margin: 14px 0; }
        .footer { background-color: #f8fafc; padding: 14px 24px; text-align: center; font-size: 11px; color: #475569; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>SENAI Ourinhos — Nova Ordem de Serviço</h1>
          <p>Abertura registrada via QR Code • Norma FR.7.94-36</p>
        </div>
        <div class="content">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <strong style="font-size:17px;">${osLabel}</strong>
            <span class="badge">Aguardando Triagem</span>
          </div>
          <p>Uma nova solicitação de manutenção foi aberta e aguarda classificação de urgência e designação pelo <strong>Supervisor de Manutenção</strong>.</p>
          <div class="field-grid">
            <div class="field"><strong>Categoria:</strong> ${escapeHtml(formatCategoria(payload.categoria))}</div>
            <div class="field"><strong>Finalidade:</strong> ${escapeHtml(payload.finalidade)}</div>
            <div class="field"><strong>Ambiente:</strong> ${escapeHtml(payload.ambiente.localNome)}</div>
            <div class="field"><strong>Bloco / Setor:</strong> ${escapeHtml(payload.ambiente.bloco)} — ${escapeHtml(payload.ambiente.setor)}</div>
            ${equipHtml}
            <div class="field"><strong>Fotos anexadas:</strong> ${Number(payload.quantidadeFotos || 0)}</div>
          </div>
          <div class="box">
            <strong>Descrição do problema:</strong><br/>
            ${escapeHtml(payload.descricao)}
            <div style="margin-top:8px; font-size:12px; color:#475569;">
              Solicitante: ${escapeHtml(payload.solicitante.nome)} (NIF: ${escapeHtml(payload.solicitante.nif)})
            </div>
          </div>
        </div>
        <div class="footer">
          SIG-Manut v3.0 • Escola SENAI de Ourinhos (7.94) — Notificação automática interna
        </div>
      </div>
    </body>
    </html>
    `;
  }

  private buildCompletionTemplate(payload: TicketNotificationPayload, paraDirecao: boolean): string {
    const osLabel = escapeHtml(payload.numeroOS || payload.ticketId);
    const dataConclusao = payload.execucao.dataConclusao
      ? new Date(payload.execucao.dataConclusao).toLocaleString('pt-BR')
      : new Date().toLocaleString('pt-BR');

    const listaTecnicos =
      payload.tecnicos.map((t) => escapeHtml(t.nome)).join(', ') || 'Equipe de Manutenção';
    const listaMateriais =
      payload.materiais && payload.materiais.length > 0
        ? payload.materiais
            .map((m) => `<li>${Number(m.quantidade)}x ${escapeHtml(m.descricao)}</li>`)
            .join('')
        : '<li>Nenhum material adicional requisitado</li>';

    const equipHtml =
      payload.categoria === 'EQUIPAMENTO' && (payload.equipamento?.nome || payload.equipamento?.patrimonio)
        ? `<div class="field"><strong>Equipamento:</strong> ${escapeHtml(payload.equipamento?.nome || 'N/I')}${
            payload.equipamento?.patrimonio ? ` (Patrimônio: ${escapeHtml(payload.equipamento.patrimonio)})` : ''
          }</div>`
        : '';

    const hhtHtml =
      typeof payload.totalHHT === 'number'
        ? `<div class="field"><strong>Total HHT:</strong> ${payload.totalHHT.toFixed(2)} h</div>`
        : '';

    return `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #edeef2; margin: 0; padding: 20px; color: #0f172a; }
        .card { background-color: #ffffff; max-width: 650px; margin: 0 auto; border-radius: 10px; overflow: hidden; border: 1px solid #d8d9e0; }
        .header { background-color: #b01020; padding: 22px 24px; color: #ffffff; text-align: center; }
        .header h1 { margin: 0; font-size: 19px; font-weight: 800; letter-spacing: 0.3px; }
        .header p { margin: 4px 0 0 0; font-size: 13px; opacity: 0.92; }
        .content { padding: 26px; font-size: 14px; line-height: 1.5; }
        .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background-color: #d1fae5; color: #065f46; text-transform: uppercase; }
        .section-title { font-size: 14px; font-weight: 700; color: #0f172a; margin: 18px 0 8px 0; border-bottom: 2px solid #e2e8f0; padding-bottom: 5px; }
        .field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 13px; }
        .alert-box { background-color: #f8fafc; border-left: 4px solid #004B8D; padding: 12px 14px; border-radius: 4px; margin: 12px 0; font-size: 13px; }
        .footer { background-color: #f8fafc; padding: 14px 24px; text-align: center; font-size: 11px; color: #475569; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>SENAI Ourinhos — Gestão de Manutenção</h1>
          <p>Notificação Oficial de Conclusão e Aprovação de O.S.</p>
        </div>
        <div class="content">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <strong style="font-size:18px;">O.S. ${osLabel}</strong>
            <span class="badge">${escapeHtml(payload.avaliacao.status)}</span>
          </div>

          <p>
            ${
              paraDirecao
                ? 'Prezada <strong>Gestão e Direção</strong>, informamos que a ordem de serviço abaixo foi executada e aprovada pelo Supervisor de Manutenção.'
                : `Prezado(a) <strong>${escapeHtml(payload.solicitante.nome)}</strong>, sua solicitação de manutenção foi concluída e aprovada.`
            }
          </p>

          <div class="section-title">Localização e Classificação</div>
          <div class="field-grid">
            <div class="field"><strong>Ambiente:</strong> ${escapeHtml(payload.ambiente.localNome)}</div>
            <div class="field"><strong>Bloco / Setor:</strong> ${escapeHtml(payload.ambiente.bloco)} — ${escapeHtml(payload.ambiente.setor)}</div>
            <div class="field"><strong>Categoria:</strong> ${escapeHtml(formatCategoria(payload.categoria))}</div>
            <div class="field"><strong>Finalidade:</strong> ${escapeHtml(payload.finalidade)}</div>
            <div class="field"><strong>Atendimento:</strong> ${escapeHtml(payload.tipoAtendimento)}</div>
            ${equipHtml}
          </div>

          <div class="section-title">Descrição Original</div>
          <div class="alert-box">
            ${escapeHtml(payload.descricao)}
            <div style="margin-top:6px; font-size:12px; color:#475569;">
              Solicitado por: ${escapeHtml(payload.solicitante.nome)} (NIF: ${escapeHtml(payload.solicitante.nif)})
            </div>
          </div>

          <div class="section-title">Execução Técnica</div>
          <div class="field-grid">
            <div class="field"><strong>Auxiliares:</strong> ${listaTecnicos}</div>
            <div class="field"><strong>Concluído em:</strong> ${escapeHtml(dataConclusao)}</div>
            ${hhtHtml}
          </div>
          <div class="alert-box" style="border-left-color:#059669;">
            <strong>Relato da Manutenção:</strong><br/>
            ${escapeHtml(payload.execucao.relatoTecnico || 'Serviço executado conforme padrão normativo.')}
          </div>

          <div class="section-title">Materiais Utilizados</div>
          <ul style="font-size:13px; color:#334155; padding-left:20px;">
            ${listaMateriais}
          </ul>

          <div class="section-title">Aprovação da Supervisão</div>
          <div class="field"><strong>Aprovado por:</strong> ${escapeHtml(payload.avaliacao.validadoPor.nome)} (NIF: ${escapeHtml(payload.avaliacao.validadoPor.nif)})</div>
          <div class="field"><strong>Observações:</strong> ${escapeHtml(payload.avaliacao.observacoes || 'Sem ressalvas.')}</div>
        </div>
        <div class="footer">
          SIG-Manut v3.0 • Escola SENAI de Ourinhos (Norma FR.7.94-36)
        </div>
      </div>
    </body>
    </html>
    `;
  }

  async sendTicketOpenedNotification(payload: TicketOpenedPayload) {
    const destinatarios = Array.from(
      new Set([...(payload.destinatariosSupervisores || []), ...(payload.destinatariosGestao || [])])
    ).filter((e) => e && e.includes('@'));

    const results = {
      enviado: false,
      totalDestinatarios: destinatarios.length,
      erros: [] as string[],
      previewLogs: [] as string[],
    };

    if (destinatarios.length === 0) {
      results.previewLogs.push('Nenhum destinatário configurado para aviso de abertura.');
      return results;
    }

    if (this.isDevMode || !this.transporter) {
      console.log(`[SIMULAÇÃO E-MAIL ABERTURA] ${payload.numeroOS || payload.ticketId}`);
      console.log(` -> Categoria: ${formatCategoria(payload.categoria)} | Ambiente: ${payload.ambiente.localNome}`);
      console.log(` -> Destinatários (${destinatarios.length}): ${destinatarios.map(maskEmail).join(', ')}`);
      results.enviado = true;
      results.previewLogs.push(`Simulação: abertura registrada para ${destinatarios.length} destinatário(s).`);
      return results;
    }

    try {
      await this.transporter.sendMail({
        from: process.env.EMAIL_FROM || '"SIG-Manut SENAI Ourinhos" <manutencao.ourinhos@sp.senai.br>',
        to: destinatarios.join(', '),
        subject: `[Nova O.S.] ${payload.numeroOS || payload.ticketId} — ${payload.ambiente.localNome} (${formatCategoria(payload.categoria)})`,
        html: this.buildOpenedTemplate(payload),
      });
      results.enviado = true;
    } catch (err: any) {
      results.erros.push(`Falha ao notificar abertura: ${err.message}`);
    }

    return results;
  }

  async sendCompletionNotification(payload: TicketNotificationPayload) {
    const results = {
      solicitanteEnviado: false,
      direcaoEnviada: false,
      erros: [] as string[],
      previewLogs: [] as string[],
    };

    const listaDirecao = Array.from(new Set(payload.destinatariosDirecao || [])).filter(
      (e) => e && e.includes('@')
    );

    if (this.isDevMode || !this.transporter) {
      console.log(`[SIMULAÇÃO E-MAIL CONCLUSÃO] ${payload.numeroOS || payload.ticketId}`);
      console.log(` -> Solicitante: ${maskEmail(payload.solicitante.email)} | HHT: ${payload.totalHHT ?? 0}h`);
      console.log(` -> Gestão (${listaDirecao.length}): ${listaDirecao.map(maskEmail).join(', ')}`);

      results.solicitanteEnviado = Boolean(payload.solicitante.email);
      results.direcaoEnviada = listaDirecao.length > 0;
      results.previewLogs.push(
        `Simulação: conclusão registrada para ${payload.solicitante.email} e ${listaDirecao.length} destinatário(s) da gestão.`
      );
      return results;
    }

    if (payload.solicitante.email) {
      try {
        await this.transporter.sendMail({
          from: process.env.EMAIL_FROM || '"SIG-Manut SENAI Ourinhos" <manutencao.ourinhos@sp.senai.br>',
          to: payload.solicitante.email,
          subject: `[SIG-Manut] Sua O.S. ${payload.numeroOS || payload.ticketId} foi Concluída e Aprovada`,
          html: this.buildCompletionTemplate(payload, false),
        });
        results.solicitanteEnviado = true;
      } catch (err: any) {
        results.erros.push(`Falha no envio ao solicitante: ${err.message}`);
      }
    }

    if (listaDirecao.length > 0) {
      try {
        await this.transporter.sendMail({
          from: process.env.EMAIL_FROM || '"SIG-Manut Notificações" <manutencao.ourinhos@sp.senai.br>',
          to: listaDirecao.join(', '),
          subject: `[O.S. Aprovada] ${payload.numeroOS || payload.ticketId} — ${payload.ambiente.localNome}`,
          html: this.buildCompletionTemplate(payload, true),
        });
        results.direcaoEnviada = true;
      } catch (err: any) {
        results.erros.push(`Falha no envio à gestão: ${err.message}`);
      }
    }

    return results;
  }
}
