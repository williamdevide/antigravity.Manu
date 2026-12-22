import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import type { InAppNotification, UserProfile } from '../types';
import { triggerIncomingAlert } from '../utils/notificationAlert';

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
  const [busy, setBusy] = useState(false);
  const [liveToast, setLiveToast] = useState<{ title: string; body: string } | null>(null);
  const seenNotifIds = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const syncSubscriptionToDb = useCallback(
    async (sub: PushSubscription, user: UserProfile) => {
      if (!isSupabaseConfigured || !supabase) return;
      const json = sub.toJSON();
      const p256dh = json.keys?.p256dh || '';
      const auth = json.keys?.auth || '';
      if (!sub.endpoint || !p256dh || !auth) return;

      await supabase.from('push_subscriptions').upsert(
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
      setIsSubscribed(true);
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
        if (perm !== 'granted') return false;

        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();

        if (!sub) {
          const { data: pubKey, error } = await supabase.rpc('get_vapid_public_key');
          if (error || !pubKey) {
            console.info('[SIG-Manut Push] Chave VAPID ainda não configurada.');
            return false;
          }
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(String(pubKey)) as unknown as BufferSource,
          });
        }

        await syncSubscriptionToDb(sub, user);
        return true;
      } catch (err) {
        console.info('[SIG-Manut Push] Falha ao ativar notificações:', err);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [supported, syncSubscriptionToDb],
  );

  // Sincroniza silenciosamente se o usuário já concedeu permissão antes
  useEffect(() => {
    if (!currentUser || !supported) return;
    if (Notification.permission === 'granted') {
      registerAndSubscribe(currentUser, false);
    }
  }, [currentUser?.uid, currentUser?.role, supported, registerAndSubscribe]);

  // Recebe mensagens do Service Worker quando um push chega com a aba aberta
  useEffect(() => {
    if (!supported) return;
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SIGMANUT_PUSH_RECEIVED') {
        const p = event.data.payload || {};
        triggerIncomingAlert(p.title);
        setLiveToast({
          title: p.title || 'Nova notificação',
          body: p.body || 'Atualização recebida no SIG-Manut.',
        });
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [supported]);

  // Observa novas notificações in-app em tempo real para tocar som + exibir toast + OS alert fallback
  useEffect(() => {
    if (!currentUser) return;

    // Primeira carga: apenas marca os IDs existentes para não apitar tudo ao abrir o app
    if (!initializedRef.current) {
      notifications.forEach((n) => seenNotifIds.current.add(n.id));
      if (notifications.length > 0) initializedRef.current = true;
      return;
    }

    const fresh = notifications.filter(
      (n) =>
        !seenNotifIds.current.has(n.id) &&
        !n.lida &&
        (n.targetRole === 'todos' ||
          n.targetRole === currentUser.role ||
          currentUser.role === 'admin'),
    );

    notifications.forEach((n) => seenNotifIds.current.add(n.id));

    if (fresh.length > 0) {
      const latest = fresh[0];
      triggerIncomingAlert(latest.titulo);
      setLiveToast({ title: latest.titulo, body: latest.mensagem });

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
              vibrate: [250, 100, 250],
            } as NotificationOptions),
          )
          .catch(() => {});
      }
    }
  }, [notifications, currentUser, supported]);

  // Auto-oculta toast após 6 segundos
  useEffect(() => {
    if (!liveToast) return;
    const t = window.setTimeout(() => setLiveToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [liveToast]);

  const enablePush = useCallback(async () => {
    if (!currentUser) return false;
    return registerAndSubscribe(currentUser, true);
  }, [currentUser, registerAndSubscribe]);

  const sendLocalTestNotification = useCallback(async () => {
    triggerIncomingAlert('Teste de Alerta • SIG-Manut');
    setLiveToast({
      title: 'Teste de Alerta SIG-Manut',
      body: 'Som, vibração e alerta visual funcionando neste aparelho!',
    });
    if (supported && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('SIG-Manut — Teste de Notificação', {
        body: 'Alertas no celular ativos! Você será avisado mesmo fora do sistema.',
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-72.png',
        tag: 'sig-manut-test',
        renotify: true,
        silent: false,
        vibrate: [250, 100, 250, 100, 350],
      } as NotificationOptions);
    }
  }, [supported]);

  return {
    supported,
    permission,
    isSubscribed,
    busy,
    liveToast,
    clearToast: () => setLiveToast(null),
    enablePush,
    sendLocalTestNotification,
  };
}
