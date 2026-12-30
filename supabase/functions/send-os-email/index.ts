import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://sigmanut-senai.vercel.app",
  "https://sig-manu-senai-ourinhos.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const isAllowed =
    ALLOWED_ORIGINS.includes(origin) ||
    /^https:\/\/(sigmanut-senai|sig-manu-senai-ourinhos)[a-z0-9-]*\.vercel\.app$/i.test(origin);
  return {
    "Access-Control-Allow-Origin": isAllowed ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

interface EmailRequest {
  evento: "ABERTURA" | "EXECUCAO_CONCLUIDA" | "APROVADA" | "TESTE";
  ticketId?: string;
  testEmail?: string;
}

function escapeHtml(text?: string | null): string {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpsUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

function uniqEmails(list: Array<string | null | undefined>): string[] {
  return Array.from(
    new Set(
      list
        .map((e) => (e || "").trim().toLowerCase())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)),
    ),
  );
}

function formatCategoria(cat?: string): string {
  switch (cat) {
    case "PREDIAL":
      return "Predial";
    case "EQUIPAMENTO":
      return "Equipamento";
    case "UNIDADE_MOVEL":
      return "Unidade Móvel";
    case "COLETA_RESIDUOS":
      return "Coleta de Resíduos";
    default:
      return cat || "Predial";
  }
}

function buildHtmlEmail(opts: {
  badge: string;
  badgeBg: string;
  badgeColor: string;
  headline: string;
  intro: string;
  numeroOS?: string;
  details: Array<{ label: string; value: string }>;
  highlightTitle?: string;
  highlightBody?: string;
  extraHtml?: string;
}): string {
  const detailsHtml = opts.details
    .map(
      (d) =>
        `<div style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#64748b;">${escapeHtml(d.label)}</div>
          <div style="font-weight:700;color:#0f172a;margin-top:2px;">${escapeHtml(d.value)}</div>
        </div>`,
    )
    .join("");

  const highlightHtml = opts.highlightBody
    ? `<div style="margin:16px 0;padding:14px;border-left:4px solid #b01020;background:#fef2f2;border-radius:6px;font-size:13px;line-height:1.5;color:#1e293b;">
        <strong style="display:block;margin-bottom:4px;color:#991b1b;">${escapeHtml(opts.highlightTitle || "Detalhes")}</strong>
        ${escapeHtml(opts.highlightBody).replace(/\n/g, "<br/>")}
      </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:20px;background:#edeef2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #d8d9e0;">
    <div style="background:#b01020;padding:22px 24px;color:#ffffff;">
      <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;opacity:0.9;text-transform:uppercase;">Escola SENAI de Ourinhos • Unidade 7.94</div>
      <h1 style="margin:6px 0 2px;font-size:20px;font-weight:900;">SIG-Manut — ${escapeHtml(opts.headline)}</h1>
      <p style="margin:0;font-size:12px;opacity:0.9;">Sistema Interno de Gestão - Manutenção • Norma FR.7.94-36</p>
    </div>
    <div style="padding:24px;">
      <div style="margin-bottom:14px;">
        <span style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:800;background:${opts.badgeBg};color:${opts.badgeColor};text-transform:uppercase;">${escapeHtml(opts.badge)}</span>
        ${opts.numeroOS ? `<span style="margin-left:8px;font-family:monospace;font-size:14px;font-weight:800;color:#b01020;">${escapeHtml(opts.numeroOS)}</span>` : ""}
      </div>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#334155;">${opts.intro}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">${detailsHtml}</div>
      ${highlightHtml}
      ${opts.extraHtml || ""}
    </div>
    <div style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;text-align:center;font-size:11px;color:#64748b;">
      SIG-Manut v3.1 • Sistema Interno de Gestão - Manutenção • SENAI Ourinhos (7.94)
    </div>
  </div>
</body>
</html>`;
}

async function sendViaProvider(
  to: string[],
  subject: string,
  html: string,
): Promise<{ ok: boolean; status: "sent" | "awaiting_provider" | "error"; provider: string; detalhe: string }> {
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromAddress =
    Deno.env.get("EMAIL_FROM") || "SIG-Manut SENAI Ourinhos <onboarding@resend.dev>";

  if (resendKey) {
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from: fromAddress, to, subject, html }),
      });
      const text = await resp.text();
      if (resp.ok) {
        return { ok: true, status: "sent", provider: "resend", detalhe: text.slice(0, 200) };
      }
      return { ok: false, status: "error", provider: "resend", detalhe: `HTTP ${resp.status}` };
    } catch {
      return { ok: false, status: "error", provider: "resend", detalhe: "Falha de comunicação com Resend" };
    }
  }

  const smtpHost = Deno.env.get("SMTP_HOST");
  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = Deno.env.get("SMTP_PASS");
  const smtpPort = Number(Deno.env.get("SMTP_PORT") || "465");

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const nodemailer = (await import("npm:nodemailer@11.0.1")).default;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      const info = await transporter.sendMail({
        from: fromAddress,
        to: to.join(", "),
        subject,
        html,
      });
      return { ok: true, status: "sent", provider: "smtp", detalhe: String(info.messageId || "ok") };
    } catch {
      return { ok: false, status: "error", provider: "smtp", detalhe: "Falha no envio SMTP" };
    }
  }

  return {
    ok: true,
    status: "awaiting_provider",
    provider: "none",
    detalhe: "Configure RESEND_API_KEY ou SMTP_* nos Secrets da Edge Function send-os-email no Supabase.",
  };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const body = (await req.json()) as EmailRequest;
    const evento = body?.evento;
    if (!evento) {
      return new Response(
        JSON.stringify({ ok: false, error: "Campo 'evento' é obrigatório." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Resolve chamador autenticado (e exige ativo = true)
    let caller: { id: string; role: string; email: string; nome: string } | null = null;
    const authHeader = req.headers.get("Authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
      const { data: userData } = await admin.auth.getUser(authHeader.slice(7));
      if (userData?.user?.id) {
        const { data: prof } = await admin
          .from("profiles")
          .select("id, role, email, nome, ativo")
          .eq("id", userData.user.id)
          .maybeSingle();
        if (prof && prof.ativo) {
          caller = { id: prof.id, role: prof.role, email: prof.email, nome: prof.nome };
        }
      }
    }

    // TESTE exige JWT ativo de admin/gestao/supervisor
    if (evento === "TESTE") {
      if (!caller || !["admin", "gestao", "supervisor"].includes(caller.role)) {
        return new Response(
          JSON.stringify({ ok: false, error: "Acesso restrito à Gestão/Supervisão/Admin." }),
          { status: caller ? 403 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const to = uniqEmails([body.testEmail || caller.email]);
      const subject = "[SIG-Manut] Teste de Configuração de E-mail — SENAI Ourinhos";
      const html = buildHtmlEmail({
        badge: "Teste de Envio",
        badgeBg: "#dbeafe",
        badgeColor: "#1e40af",
        headline: "E-mail Operacional Confirmado",
        intro: `Olá <strong>${escapeHtml(caller.nome)}</strong>, este é um disparo de teste do <strong>SIG-Manut</strong>.`,
        details: [
          { label: "Destinatário", value: to.join(", ") },
          { label: "Data / Hora", value: new Date().toLocaleString("pt-BR") },
        ],
        highlightTitle: "Status do Serviço",
        highlightBody: "Os disparos automáticos para Supervisão, Gestão e Solicitantes estão ativos.",
      });

      const res = await sendViaProvider(to, subject, html);
      await admin.from("email_dispatch_logs").insert({
        evento: "TESTE",
        destinatarios: to,
        assunto: subject,
        status: res.status,
        provider: res.provider,
        detalhe: res.detalhe,
      });

      return new Response(
        JSON.stringify({
          ok: res.ok,
          status: res.status,
          provider: res.provider,
          message:
            res.status === "sent"
              ? "E-mail de teste enviado com sucesso."
              : res.detalhe,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Eventos autenticados obrigatórios
    if (evento === "EXECUCAO_CONCLUIDA" && (!caller || !["auxiliar", "supervisor", "admin"].includes(caller.role))) {
      return new Response(
        JSON.stringify({ ok: false, error: "Não autorizado." }),
        { status: caller ? 403 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (evento === "APROVADA" && (!caller || !["supervisor", "admin"].includes(caller.role))) {
      return new Response(
        JSON.stringify({ ok: false, error: "Apenas Supervisão/Admin pode notificar aprovação." }),
        { status: caller ? 403 : 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!body.ticketId) {
      return new Response(
        JSON.stringify({ ok: false, error: "ticketId é obrigatório." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: order, error: ordErr } = await admin
      .from("service_orders")
      .select(
        `*,
         work_logs(auxiliar_nome, horas_trabalhadas, data_execucao, hora_inicio, hora_termino),
         service_order_materials(descricao, quantidade, status_compra),
         service_order_photos(etapa, public_url)`,
      )
      .eq("id", body.ticketId)
      .single();

    if (ordErr || !order) {
      return new Response(
        JSON.stringify({ ok: false, error: "Ordem de Serviço não encontrada." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Idempotência / validação de estado
    if (evento === "ABERTURA") {
      const ageMs = Date.now() - new Date(order.created_at).getTime();
      if (order.email_abertura_enviado || ageMs > 15 * 60 * 1000) {
        return new Response(
          JSON.stringify({ ok: true, status: "skipped", message: "Notificação já enviada ou fora da janela." }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }
    if (evento === "EXECUCAO_CONCLUIDA" && order.status !== "aguardando_aprovacao") {
      return new Response(
        JSON.stringify({ ok: true, status: "skipped", message: "O.S. não está aguardando aprovação." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (evento === "APROVADA" && (order.status !== "finalizado" || order.email_aprovacao_enviado)) {
      return new Response(
        JSON.stringify({ ok: true, status: "skipped", message: "O.S. não finalizada ou já notificada." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: settings } = await admin
      .from("notification_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    const { data: supervisors } = await admin
      .from("profiles")
      .select("email")
      .eq("role", "supervisor")
      .eq("ativo", true);

    const supEmails = uniqEmails([
      ...(settings?.emails_supervisores || []),
      ...(supervisors || []).map((s: any) => s.email),
    ]);
    const gestaoEmails = uniqEmails(settings?.emails_gestao || []);
    const solicitanteEmails = uniqEmails([order.solicitante_email]);

    const workLogs = Array.isArray(order.work_logs) ? order.work_logs : [];
    const totalHHT = workLogs.reduce((acc: number, w: any) => acc + Number(w.horas_trabalhadas || 0), 0);
    const photos = Array.isArray(order.service_order_photos) ? order.service_order_photos : [];
    const fotosDepois = photos.filter((p: any) => p.etapa === "CONCLUSAO" || p.etapa === "EXECUCAO");
    // Inclui os tipos de resíduo nos quadros de detalhes quando presentes na O.S.
    const residuosDetail =
      Array.isArray(order.residuos_tipos) && order.residuos_tipos.length > 0
        ? [{ label: "Tipos de Resíduo", value: order.residuos_tipos.join(", ") }]
        : [];

    const results: Array<{ target: string; status: string }> = [];

    if (evento === "ABERTURA") {
      if (settings && settings.enviar_na_abertura === false) {
        return new Response(
          JSON.stringify({ ok: true, status: "skipped" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const to = uniqEmails([...supEmails, ...gestaoEmails]);
      const subject = `[SIG-Manut] Nova O.S. ${order.numero_os} — ${order.environment_nome}`;
      const html = buildHtmlEmail({
        badge: "Nova Solicitação",
        badgeBg: "#fef3c7",
        badgeColor: "#92400e",
        headline: "Nova Ordem de Serviço",
        numeroOS: order.numero_os,
        intro: `Uma nova O.S. foi aberta via QR Code por <strong>${escapeHtml(order.solicitante_nome)}</strong> e aguarda triagem da Supervisão.`,
        details: [
          { label: "Ambiente", value: `${order.environment_codigo} — ${order.environment_nome}` },
          { label: "Categoria", value: formatCategoria(order.categoria) },
          { label: "Finalidade", value: order.finalidade },
          { label: "Bloco / Setor", value: `${order.environment_bloco} • ${order.environment_setor}` },
          ...residuosDetail,
        ],
        highlightTitle: "Descrição do Problema",
        highlightBody: order.descricao,
      });

      const res = await sendViaProvider(to, subject, html);
      results.push({ target: "supervisao_gestao", status: res.status });
      await admin.from("email_dispatch_logs").insert({
        service_order_id: order.id,
        evento,
        destinatarios: to,
        assunto: subject,
        status: res.status,
        provider: res.provider,
        detalhe: res.detalhe,
      });
      if (res.status === "sent") {
        await admin.from("service_orders").update({ email_abertura_enviado: true }).eq("id", order.id);
      }
    } else if (evento === "EXECUCAO_CONCLUIDA") {
      const to = supEmails;
      const subject = `[SIG-Manut] Conferência Pendente — ${order.numero_os} (${order.environment_nome})`;
      const html = buildHtmlEmail({
        badge: "Aguardando Aprovação",
        badgeBg: "#ede9fe",
        badgeColor: "#5b21b6",
        headline: "Serviço Executado — Conferência",
        numeroOS: order.numero_os,
        intro: `A equipe de manutenção concluiu a execução da O.S. abaixo. Acesse o <strong>SIG-Manut</strong> para conferir fotos Antes × Depois e aprovar o encerramento.`,
        details: [
          { label: "Ambiente", value: `${order.environment_codigo} — ${order.environment_nome}` },
          { label: "HHT Contabilizada", value: `${totalHHT.toFixed(2)}h` },
          { label: "Fotos Depois", value: `${fotosDepois.length} foto(s)` },
          { label: "Solicitante", value: order.solicitante_nome },
          ...residuosDetail,
        ],
        highlightTitle: "Relato do Serviço Realizado",
        highlightBody: order.relato_tecnico || "Sem relato informado.",
      });

      const res = await sendViaProvider(to, subject, html);
      results.push({ target: "supervisao", status: res.status });
      await admin.from("email_dispatch_logs").insert({
        service_order_id: order.id,
        evento,
        destinatarios: to,
        assunto: subject,
        status: res.status,
        provider: res.provider,
        detalhe: res.detalhe,
      });
    } else if (evento === "APROVADA") {
      if (settings && settings.enviar_ao_finalizar === false) {
        return new Response(
          JSON.stringify({ ok: true, status: "skipped" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const validLinks = fotosDepois
        .map((p: any) => safeHttpsUrl(p.public_url))
        .filter((u: string | null): u is string => Boolean(u))
        .slice(0, 4);

      const fotosLinksHtml =
        validLinks.length > 0
          ? `<div style="margin-top:12px;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:6px;">Evidências Fotográficas (Depois)</div><div style="display:flex;gap:8px;flex-wrap:wrap;">${validLinks
              .map(
                (u: string) =>
                  `<a href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;color:#004B8D;text-decoration:none;font-weight:700;">Ver Foto</a>`,
              )
              .join("")}</div></div>`
          : "";

      if (solicitanteEmails.length > 0) {
        const subjectSol = `[SIG-Manut] Sua O.S. ${order.numero_os} foi Finalizada e Aprovada`;
        const htmlSol = buildHtmlEmail({
          badge: "Concluída e Aprovada",
          badgeBg: "#d1fae5",
          badgeColor: "#065f46",
          headline: "Ordem de Serviço Finalizada",
          numeroOS: order.numero_os,
          intro: `Prezado(a) <strong>${escapeHtml(order.solicitante_nome)}</strong>, sua solicitação de manutenção foi concluída e aprovada pela Supervisão.`,
          details: [
            { label: "Ambiente", value: `${order.environment_codigo} — ${order.environment_nome}` },
            { label: "Aprovado por", value: order.aprovado_por_nome || "Supervisão" },
            { label: "Tempo Total (HHT)", value: `${totalHHT.toFixed(2)}h` },
            { label: "Categoria", value: formatCategoria(order.categoria) },
            ...residuosDetail,
          ],
          highlightTitle: "Serviço Realizado",
          highlightBody: order.relato_tecnico || "Serviço concluído conforme padrão SENAI.",
          extraHtml: fotosLinksHtml,
        });
        const rSol = await sendViaProvider(solicitanteEmails, subjectSol, htmlSol);
        results.push({ target: "solicitante", status: rSol.status });
        await admin.from("email_dispatch_logs").insert({
          service_order_id: order.id,
          evento: "APROVADA_SOLICITANTE",
          destinatarios: solicitanteEmails,
          assunto: subjectSol,
          status: rSol.status,
          provider: rSol.provider,
          detalhe: rSol.detalhe,
        });
      }

      const staffEmails = uniqEmails([...supEmails, ...gestaoEmails]);
      if (staffEmails.length > 0) {
        const subjectStaff = `[SIG-Manut] O.S. Finalizada — ${order.numero_os} (${order.environment_nome})`;
        const htmlStaff = buildHtmlEmail({
          badge: "Encerrada",
          badgeBg: "#d1fae5",
          badgeColor: "#065f46",
          headline: "Resumo de O.S. Finalizada",
          numeroOS: order.numero_os,
          intro: `A Ordem de Serviço abaixo foi vistoriada e <strong>aprovada</strong> por ${escapeHtml(order.aprovado_por_nome || "Supervisão")}.`,
          details: [
            { label: "Ambiente", value: `${order.environment_codigo} — ${order.environment_nome}` },
            { label: "Solicitante", value: `${order.solicitante_nome} (NIF ${order.solicitante_nif})` },
            { label: "HHT Total", value: `${totalHHT.toFixed(2)}h` },
            { label: "Parecer", value: order.avaliacao_status || "APROVADO" },
            ...residuosDetail,
          ],
          highlightTitle: "Relato Técnico",
          highlightBody: order.relato_tecnico || "Sem relato adicional.",
          extraHtml: fotosLinksHtml,
        });
        const rStaff = await sendViaProvider(staffEmails, subjectStaff, htmlStaff);
        results.push({ target: "supervisao_gestao", status: rStaff.status });
        await admin.from("email_dispatch_logs").insert({
          service_order_id: order.id,
          evento: "APROVADA_SUPERVISAO_GESTAO",
          destinatarios: staffEmails,
          assunto: subjectStaff,
          status: rStaff.status,
          provider: rStaff.provider,
          detalhe: rStaff.detalhe,
        });
      }

      const anySent = results.some((r) => r.status === "sent");
      await admin
        .from("service_orders")
        .update({ email_aprovacao_enviado: anySent, notificado_em: new Date().toISOString() })
        .eq("id", order.id);
    }

    // Não expõe lista de e-mails (PII) na resposta HTTP
    return new Response(
      JSON.stringify({ ok: true, results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: "Erro interno ao processar envio de e-mail." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
