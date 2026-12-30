import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { MaintenanceService } from '../services/maintenanceService';
import type { InAppNotification, UserProfile } from '../types';
import { triggerIncomingAlert } from '../utils/notificationAlert';

const ALERT_VIBRATION_PATTERN = [300, 120, 300, 120, 450];
const FLASH_DURATION_MS = 8000;

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function safeVibrate(pattern: number[] = ALERT_VIBRATION_PATTERN) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignora
  }
}

export function usePushNotifications(
  currentUser: UserProfile | null,
  notifications: InAppNotification[],
) {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const [permission, setPermission] = useState<NotificationPermission>(() =>
    supported ? Notification.permission : 'denied',
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [deviceRegisteredInDb, setDeviceRegisteredInDb] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isFlashingAlert, setIsFlashingAlert] = useState(false);
  const [liveToast, setLiveToast] = useState<{ title: string; body: string } | null>(null);

  const seenNotifIds = useRef<Set<string>>(new Set());
  const hasLoadedInitialRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);
  const lastUserIdRef = useRef<string | null>(null);

  const fireVisualAndTactileAlert = useCallback((title: string, body: string) => {
    triggerIncomingAlert(title);
    safeVibrate(ALERT_VIBRATION_PATTERN);
    setLiveToast({ title, body });
    setIsFlashingAlert(true);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setIsFlashingAlert(false);
      flashTimerRef.current = null;
    }, FLASH_DURATION_MS);
  }, []);

  const checkDeviceRegisteredInDb = useCallback(
    async (user: UserProfile | null) => {
      if (!user || !supported || !isSupabaseConfigured || !supabase) {
        setDeviceRegisteredInDb(false);
        return false;
      }
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (!sub?.endpoint) {
          setIsSubscribed(false);
          setDeviceRegisteredInDb(false);
          return false;
        }
        setIsSubscribed(true);
        const { data, error } = await supabase
          .from('push_subscriptions')
          .select('id, ativo')
          .eq('endpoint', sub.endpoint)
          .eq('profile_id', user.uid)
          .eq('ativo', true)
          .maybeSingle();

        const registered = !error && Boolean(data?.id);
        setDeviceRegisteredInDb(registered);
        return registered;
      } catch {
        setDeviceRegisteredInDb(false);
        return false;
      }
    },
    [supported],
  );

  const syncSubscriptionToDb = useCallback(
    async (sub: PushSubscription, user: UserProfile) => {
      if (!isSupabaseConfigured || !supabase) return false;
      const json = sub.toJSON();
      const p256dh = json.keys?.p256dh || '';
      const auth = json.keys?.auth || '';
      if (!sub.endpoint || !p256dh || !auth) return false;

      const { error } = await supabase.from('push_subscriptions').upsert(
        {
          profile_id: user.uid,
          role: user.role,
          endpoint: sub.endpoint,
          p256dh,
          auth,
          user_agent: navigator.userAgent.slice(0, 240),
          ativo: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'endpoint' },
      );
      if (error) {
        console.info('[SIG-Manut Push] Falha ao gravar push_subscriptions:', error.message);
        setDeviceRegisteredInDb(false);
        return false;
      }
      setIsSubscribed(true);
      setDeviceRegisteredInDb(true);
      return true;
    },
    [],
  );

  const registerAndSubscribe = useCallback(
    async (user: UserProfile, askPermission: boolean) => {
      if (!supported || !isSupabaseConfigured || !supabase) return false;
      setBusy(true);
      try {
        let perm = Notification.permission;
        if (askPermission && perm === 'default') {
          perm = await Notification.requestPermission();
        }
        setPermission(perm);
        if (perm !== 'granted') {
          setDeviceRegisteredInDb(false);
          return false;
        }

        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();

        if (!sub) {
          const { data: pubKey, error } = await supabase.rpc('get_vapid_public_key');
          if (error || !pubKey) {
            console.info('[SIG-Manut Push] Chave VAPID ainda não configurada.');
            setDeviceRegisteredInDb(false);
            return false;
          }
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(String(pubKey)) as unknown as BufferSource,
          });
        }

        const ok = await syncSubscriptionToDb(sub, user);
        if (!ok) {
          await checkDeviceRegisteredInDb(user);
        }
        return ok;
      } catch (err) {
        console.info('[SIG-Manut Push] Falha ao ativar notificações:', err);
        setDeviceRegisteredInDb(false);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [supported, syncSubscriptionToDb, checkDeviceRegisteredInDb],
  );

  // Limpa timer de flash ao desmontar
  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  // Reseta rastreadores ao trocar de usuário
  useEffect(() => {
    const uid = currentUser?.uid || null;
    if (lastUserIdRef.current !== uid) {
      lastUserIdRef.current = uid;
      seenNotifIds.current.clear();
      hasLoadedInitialRef.current = false;
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
      queueMicrotask(() => {
        setIsFlashingAlert(false);
        if (!uid) {
          setDeviceRegisteredInDb(false);
        }
      });
    }
  }, [currentUser?.uid]);

  // Garante que mesmo se notifications iniciar vazio ([]), hasLoadedInitialRef é marcado após 1.5s
  useEffect(() => {
    if (!currentUser || hasLoadedInitialRef.current) return;
    if (notifications.length > 0) return;

    const timer = window.setTimeout(() => {
      if (!hasLoadedInitialRef.current) {
        hasLoadedInitialRef.current = true;
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [currentUser, notifications.length]);

  // Sincroniza silenciosamente se o usuário já concedeu permissão antes e valida status no banco
  useEffect(() => {
    if (!currentUser || !supported) return;
    const permNow = Notification.permission;
    queueMicrotask(() => setPermission(permNow));
    if (permNow === 'granted') {
      registerAndSubscribe(currentUser, false).then(() => {
        checkDeviceRegisteredInDb(currentUser);
      });
    } else {
      checkDeviceRegisteredInDb(currentUser);
    }
  }, [currentUser, supported, registerAndSubscribe, checkDeviceRegisteredInDb]);

  // Recebe mensagens do Service Worker quando um push chega (inclusive com a aba visível)
  useEffect(() => {
    if (!supported) return;
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SIGMANUT_PUSH_RECEIVED') {
        const p = event.data.payload || {};
        fireVisualAndTactileAlert(
          p.title || 'Nova notificação',
          p.body || 'Atualização recebida no SIG-Manut.',
        );
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [supported, fireVisualAndTactileAlert]);

  // Observa novas notificações in-app em tempo real (funciona mesmo quando lista inicial era [])
  useEffect(() => {
    if (!currentUser) return;

    if (!hasLoadedInitialRef.current) {
      if (notifications.length > 0) {
        notifications.forEach((n) => seenNotifIds.current.add(n.id));
        hasLoadedInitialRef.current = true;
      }
      return;
    }

    const fresh = notifications.filter(
      (n) =>
        !seenNotifIds.current.has(n.id) &&
        !n.lida &&
        (n.targetRole === 'todos' ||
          n.targetRole === currentUser.role ||
          currentUser.role === 'admin' ||
          (currentUser.role === 'gestao' &&
            Boolean(currentUser.supervisorReserva) &&
            n.targetRole === 'supervisor')),
    );

    notifications.forEach((n) => seenNotifIds.current.add(n.id));

    if (fresh.length > 0) {
      const latest = fresh[0];
      // Dispara som + vibração + flash + toast mesmo com a aba visível
      fireVisualAndTactileAlert(latest.titulo, latest.mensagem);

      if (supported && Notification.permission === 'granted' && document.hidden) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(latest.titulo, {
              body: latest.mensagem,
              icon: '/icons/icon-192.png',
              badge: '/icons/badge-72.png',
              tag: `inapp-${latest.id}`,
              renotify: true,
              silent: false,
              requireInteraction: true,
              vibrate: ALERT_VIBRATION_PATTERN,
            } as NotificationOptions),
          )
          .catch(() => {});
      }
    }
  }, [notifications, currentUser, supported, fireVisualAndTactileAlert]);

  // Auto-oculta toast após 8 segundos (sincronizado com flash)
  useEffect(() => {
    if (!liveToast) return;
    const t = window.setTimeout(() => setLiveToast(null), FLASH_DURATION_MS);
    return () => window.clearTimeout(t);
  }, [liveToast]);

  const enablePush = useCallback(async () => {
    if (!currentUser) return false;
    const ok = await registerAndSubscribe(currentUser, true);
    await checkDeviceRegisteredInDb(currentUser);
    return ok;
  }, [currentUser, registerAndSubscribe, checkDeviceRegisteredInDb]);

  const sendLocalTestNotification = useCallback(async () => {
    fireVisualAndTactileAlert(
      'Teste de Alerta SIG-Manut',
      'Som, vibração e alerta visual funcionando neste aparelho!',
    );
    if (supported && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('SIG-Manut — Teste de Notificação', {
        body: 'Alertas no celular ativos! Você será avisado mesmo fora do sistema.',
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-72.png',
        tag: 'sig-manut-test',
        renotify: true,
        silent: false,
        requireInteraction: true,
        vibrate: ALERT_VIBRATION_PATTERN,
      } as NotificationOptions);
    }
  }, [supported, fireVisualAndTactileAlert]);

  const sendServerTestPush = useCallback(async () => {
    if (!currentUser) {
      return {
        ok: false,
        sent: 0,
        failed: 0,
        totalTargets: 0,
        message: 'Nenhum usuário autenticado.',
      };
    }
    const result = await MaintenanceService.sendServerTestPush(currentUser.uid);
    if (result.ok && result.sent > 0) {
      fireVisualAndTactileAlert(
        'Push do Servidor Enviado!',
        result.message || 'Notificação real despachada para este aparelho.',
      );
    }
    return result;
  }, [currentUser, fireVisualAndTactileAlert]);

  return {
    supported,
    permission,
    isSubscribed,
    deviceRegisteredInDb,
    busy,
    isFlashingAlert,
    liveToast,
    clearToast: () => setLiveToast(null),
    enablePush,
    sendLocalTestNotification,
    sendServerTestPush,
    checkDeviceRegisteredInDb: () => checkDeviceRegisteredInDb(currentUser),
  };
}
