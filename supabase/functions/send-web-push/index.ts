import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface PushRequest {
  targetRoles?: string[];
  targetProfileIds?: string[];
  excludeProfileId?: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  ticketId?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const payload = (await req.json()) as PushRequest;
    if (!payload?.title || !payload?.body) {
      return new Response(
        JSON.stringify({ error: "title e body são obrigatórios." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Segurança: exige JWT autenticado OU ticketId existente (abertura pública QR Code)
    let authorized = false;
    const authHeader = req.headers.get("Authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7);
      const { data: userData } = await admin.auth.getUser(token);
      if (userData?.user?.id) {
        authorized = true;
      }
    }

    if (!authorized && payload.ticketId) {
      const { data: order } = await admin
        .from("service_orders")
        .select("id")
        .eq("id", payload.ticketId)
        .maybeSingle();
      if (order?.id) {
        authorized = true;
      }
    }

    if (!authorized) {
      return new Response(
        JSON.stringify({ error: "Não autorizado para disparar Web Push." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: config, error: cfgErr } = await admin
      .from("system_push_config")
      .select("vapid_public_key, vapid_private_key, vapid_subject")
      .eq("id", 1)
      .single();

    if (cfgErr || !config?.vapid_public_key || !config?.vapid_private_key) {
      return new Response(
        JSON.stringify({ error: "Chaves VAPID não configuradas no banco." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    webpush.setVapidDetails(
      config.vapid_subject || "mailto:manutencao.ourinhos@sp.senai.br",
      config.vapid_public_key,
      config.vapid_private_key,
    );

    // Coleta subscriptions ativas para os alvos informados
    const roles = Array.isArray(payload.targetRoles) ? payload.targetRoles.filter(Boolean) : [];
    const profileIds = Array.isArray(payload.targetProfileIds)
      ? payload.targetProfileIds.filter(Boolean)
      : [];

    if (roles.length === 0 && profileIds.length === 0) {
      return new Response(
        JSON.stringify({ sent: 0, failed: 0, totalTargets: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: allSubs } = await admin
      .from("push_subscriptions")
      .select("id, profile_id, role, endpoint, p256dh, auth")
      .eq("ativo", true);

    const targets = (allSubs || []).filter((s) => {
      if (payload.excludeProfileId && s.profile_id === payload.excludeProfileId) {
        return false;
      }
      const matchRole = roles.includes(s.role);
      const matchProfile = profileIds.includes(s.profile_id);
      return matchRole || matchProfile;
    });

    const notificationJson = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/",
      tag: payload.tag || (payload.ticketId ? `sig-manut-${payload.ticketId}` : "sig-manut"),
      ticketId: payload.ticketId || null,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      timestamp: Date.now(),
    });

    let sent = 0;
    let failed = 0;

    await Promise.all(
      targets.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            notificationJson,
            { TTL: 86400, urgency: "high" },
          );
          sent += 1;
        } catch (err: any) {
          failed += 1;
          const statusCode = err?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
          }
        }
      }),
    );

    return new Response(
      JSON.stringify({ sent, failed, totalTargets: targets.length }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Erro interno no send-web-push." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
