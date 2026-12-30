import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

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

function safeRelativeUrl(raw?: string): string {
  if (!raw || typeof raw !== "string") return "/";
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

interface PushRequest {
  targetRoles?: string[];
  targetProfileIds?: string[];
  excludeProfileId?: string;
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  ticketId?: string;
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

    const payload = (await req.json()) as PushRequest;

    // Identifica chamador autenticado (e exige ativo = true)
    let caller: { id: string; role: string } | null = null;
    const authHeader = req.headers.get("Authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7);
      const { data: userData } = await admin.auth.getUser(token);
      if (userData?.user?.id) {
        const { data: prof } = await admin
          .from("profiles")
          .select("id, role, ativo")
          .eq("id", userData.user.id)
          .maybeSingle();
        if (prof && prof.ativo) {
          caller = { id: prof.id, role: prof.role };
        }
      }
    }

    let finalTitle = "";
    let finalBody = "";
    let finalUrl = "/";
    let finalRoles: string[] = [];
    let finalProfileIds: string[] = [];
    let excludeId: string | undefined =
      typeof payload.excludeProfileId === "string" && payload.excludeProfileId.trim().length > 0
        ? payload.excludeProfileId.trim()
        : undefined;

    if (!caller) {
      // Fluxo anônimo: apenas abertura pública QR Code recente (< 10 min), conteúdo derivado do banco
      if (!payload.ticketId) {
        return new Response(
          JSON.stringify({ error: "Não autorizado." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const { data: order } = await admin
        .from("service_orders")
        .select("id, numero_os, environment_nome, categoria, residuos_tipos, created_at")
        .eq("id", payload.ticketId)
        .maybeSingle();

      const ageMs = order ? Date.now() - new Date(order.created_at).getTime() : Infinity;
      if (!order || ageMs > 10 * 60 * 1000) {
        return new Response(
          JSON.stringify({ error: "O.S. inválida ou fora da janela de abertura." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      if (order.categoria === "COLETA_RESIDUOS") {
        const residuos =
          Array.isArray(order.residuos_tipos) && order.residuos_tipos.length > 0
            ? order.residuos_tipos.join(", ")
            : "Coleta de Resíduos";
        finalTitle = `Nova Coleta de Resíduos ${order.numero_os}`;
        finalBody = `${order.environment_nome} — ${residuos} (aberta via QR Code).`.slice(0, 240);
      } else if (order.categoria === "EQUIPAMENTO") {
        finalTitle = `Autorização Pendente — ${order.numero_os}`;
        finalBody = `${order.environment_nome} (Equipamento) aberta via QR Code (aguardando autorização da Gestão).`.slice(0, 240);
      } else if (order.categoria === "TRANSPORTE") {
        finalTitle = `Novo Transporte ${order.numero_os}`;
        finalBody = `${order.environment_nome} (Transporte) aberto via QR Code.`.slice(0, 240);
      } else {
        const catLabel =
          order.categoria === "PREDIAL"
            ? "Predial"
            : order.categoria === "UNIDADE_MOVEL"
            ? "Unidade Móvel"
            : String(order.categoria).replace(/_/g, " ");
        finalTitle = `Nova O.S. ${order.numero_os}`;
        finalBody = `${order.environment_nome} (${catLabel}) aberta via QR Code.`.slice(0, 240);
      }
      finalUrl = "/";
      finalRoles = ["supervisor", "gestao", "admin"];
      excludeId = undefined;
    } else {
      // Fluxo autenticado: restringe alvos/conteúdo conforme RBAC
      if (!payload.title || !payload.body) {
        return new Response(
          JSON.stringify({ error: "title e body são obrigatórios." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      finalTitle = String(payload.title).slice(0, 120);
      finalBody = String(payload.body).slice(0, 240);
      finalUrl = safeRelativeUrl(payload.url);

      if (["admin", "supervisor", "gestao"].includes(caller.role)) {
        finalRoles = Array.isArray(payload.targetRoles) ? payload.targetRoles.filter(Boolean) : [];
        finalProfileIds = Array.isArray(payload.targetProfileIds)
          ? payload.targetProfileIds.filter(Boolean)
          : [];
      } else if (caller.role === "auxiliar") {
        // Oficial só pode notificar supervisão/admin sobre execução/conclusão
        finalRoles = ["supervisor", "admin"];
      } else {
        // Limpeza só notifica supervisão/admin se necessário
        finalRoles = ["supervisor", "admin"];
      }
    }

    if (finalRoles.length === 0 && finalProfileIds.length === 0) {
      return new Response(
        JSON.stringify({ sent: 0, failed: 0, totalTargets: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Busca perfis ATIVOS com base no role real da tabela profiles (nunca confia em push_subscriptions.role)
    const { data: activeProfiles } = await admin
      .from("profiles")
      .select("id, role")
      .eq("ativo", true);

    const eligibleIds = (activeProfiles || [])
      .filter((p: any) => {
        if (excludeId && p.id === excludeId) return false;
        return finalRoles.includes(p.role) || finalProfileIds.includes(p.id);
      })
      .map((p: any) => p.id);

    if (eligibleIds.length === 0) {
      return new Response(
        JSON.stringify({ sent: 0, failed: 0, totalTargets: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: config, error: cfgErr } = await admin
      .from("system_push_config")
      .select("vapid_public_key, vapid_private_key, vapid_subject")
      .eq("id", 1)
      .single();

    if (cfgErr || !config?.vapid_public_key || !config?.vapid_private_key) {
      return new Response(
        JSON.stringify({ sent: 0, failed: 0, totalTargets: 0, error: "Configuração Web Push indisponível." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    webpush.setVapidDetails(
      config.vapid_subject || "mailto:manutencao.ourinhos@sp.senai.br",
      config.vapid_public_key,
      config.vapid_private_key,
    );

    const { data: targets } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("ativo", true)
      .in("profile_id", eligibleIds);

    const notificationJson = JSON.stringify({
      title: finalTitle,
      body: finalBody,
      url: finalUrl,
      tag: payload.tag || (payload.ticketId ? `sig-manut-${payload.ticketId}` : "sig-manut"),
      ticketId: payload.ticketId || null,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      timestamp: Date.now(),
    });

    let sent = 0;
    let failed = 0;

    await Promise.all(
      (targets || []).map(async (sub: any) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            notificationJson,
            { TTL: 86400, urgency: "high" },
          );
          sent += 1;
        } catch (err: any) {
          failed += 1;
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
          }
        }
      }),
    );

    return new Response(
      JSON.stringify({ sent, failed, totalTargets: (targets || []).length }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch {
    return new Response(
      JSON.stringify({ sent: 0, failed: 0, totalTargets: 0, error: "Erro interno ao processar Web Push." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
