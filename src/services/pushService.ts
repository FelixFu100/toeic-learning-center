import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface PushCapabilityReport {
  isSecureContext: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotificationApi: boolean;
  isIos: boolean;
  isStandalonePwa: boolean;
  iosNeedsHomeScreenInstall: boolean;
  permission: NotificationPermission | 'unsupported';
  hasVapidKey: boolean;
  canSubscribeServerPush: boolean;
  platformName: string;
}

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

export function inspectPushCapabilities(): PushCapabilityReport {
  if (typeof window === 'undefined') {
    return {
      isSecureContext: false,
      hasServiceWorker: false,
      hasPushManager: false,
      hasNotificationApi: false,
      isIos: false,
      isStandalonePwa: false,
      iosNeedsHomeScreenInstall: false,
      permission: 'unsupported',
      hasVapidKey: false,
      canSubscribeServerPush: false,
      platformName: 'Unknown',
    };
  }

  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMac = /Macintosh|Mac OS X/i.test(ua) && !isIos;
  const platformName = isIos ? 'iOS / iPadOS' : isAndroid ? 'Android' : isMac ? 'macOS' : 'Desktop Web';

  const isStandalonePwa =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  const isSecureContext = window.isSecureContext;
  const hasServiceWorker = 'serviceWorker' in navigator;
  const hasPushManager = 'PushManager' in window;
  const hasNotificationApi = 'Notification' in window;
  const permission: NotificationPermission | 'unsupported' = hasNotificationApi
    ? Notification.permission
    : 'unsupported';

  const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  const hasVapidKey = Boolean(vapidKey && !vapidKey.includes('your-vapid-public-key'));
  const iosNeedsHomeScreenInstall = isIos && !isStandalonePwa;

  const canSubscribeServerPush =
    isSecureContext &&
    hasServiceWorker &&
    hasPushManager &&
    hasNotificationApi &&
    !iosNeedsHomeScreenInstall &&
    hasVapidKey;

  return {
    isSecureContext,
    hasServiceWorker,
    hasPushManager,
    hasNotificationApi,
    isIos,
    isStandalonePwa,
    iosNeedsHomeScreenInstall,
    permission,
    hasVapidKey,
    canSubscribeServerPush,
    platformName,
  };
}

export async function subscribeWebPush(userId: string): Promise<{ ok: boolean; message: string }> {
  const cap = inspectPushCapabilities();

  if (cap.iosNeedsHomeScreenInstall) {
    return {
      ok: false,
      message: 'iPhone / iPad 必須先透過 Safari「分享 → 加入主畫面」安裝為 PWA，並從主畫面開啟後才能啟用 Web Push 推播。',
    };
  }

  if (!cap.isSecureContext) {
    return { ok: false, message: 'Web Push 需要 HTTPS 安全連線（或本機 localhost）。' };
  }

  if (!cap.hasNotificationApi || !cap.hasServiceWorker || !cap.hasPushManager) {
    return { ok: false, message: '此瀏覽器尚未支援 Service Worker 或 Web Push API。' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, message: '您尚未允許通知權限，請至瀏覽器或系統設定中開啟通知權限。' };
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  if (!cap.hasVapidKey || !vapidPublicKey) {
    return {
      ok: false,
      message:
        '已取得瀏覽器通知權限，但尚未設定 VITE_VAPID_PUBLIC_KEY。請依 README 步驟產生 VAPID 金鑰並部署 Supabase Edge Function，才能啟用真正的背景 08:00 / 20:30 伺服器推播。',
    };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
    });

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { ok: false, message: '無法讀取 Push Subscription 金鑰。' };
    }

    if (isSupabaseConfigured && supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user?.id === userId) {
        const { error } = await supabase.from('notification_subscriptions').upsert(
          {
            user_id: userId,
            endpoint: json.endpoint,
            p256dh: json.keys.p256dh,
            auth: json.keys.auth,
            device_label: `${cap.platformName} PWA`,
            platform: cap.platformName,
            is_active: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'endpoint' },
        );
        if (error) {
          return { ok: false, message: `推播訂閱儲存至雲端失敗：${error.message}` };
        }
        return { ok: true, message: '已成功啟用背景 Web Push 推播（08:00 / 20:30 台灣時間由雲端排程發送）。' };
      }
    }

    return {
      ok: true,
      message: '已在本機建立 Push Subscription；請登入 Supabase 帳號以將推播憑證同步至雲端排程器。',
    };
  } catch (err) {
    return {
      ok: false,
      message: `啟用 Web Push 失敗：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
