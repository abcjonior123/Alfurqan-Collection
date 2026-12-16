import { useCallback, useEffect, useState } from 'react';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Device';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? 'Android Phone' : 'Android Tablet';
  if (/Mac/i.test(ua)) return 'Mac Desktop';
  if (/Windows/i.test(ua)) return 'Windows PC';
  return 'Desktop Browser';
}

export function usePushNotifications(authToken?: string | null) {
  const isSupported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const [permission, setPermission] = useState<NotificationPermission>(() =>
    isSupported ? Notification.permission : 'default'
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const syncSubscriptionWithServer = useCallback(
    async (sub: PushSubscription, token: string) => {
      const jsonSub = sub.toJSON();
      if (!jsonSub.endpoint || !jsonSub.keys?.p256dh || !jsonSub.keys?.auth) return false;
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subscription: {
            endpoint: jsonSub.endpoint,
            keys: {
              p256dh: jsonSub.keys.p256dh,
              auth: jsonSub.keys.auth,
            },
          },
          deviceLabel: getDeviceLabel(),
        }),
      });
      return res.ok;
    },
    []
  );

  useEffect(() => {
    if (!isSupported) return;
    let active = true;

    const inspectExisting = async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const existingSub = await reg.pushManager.getSubscription();
        if (!active) return;
        setPermission(Notification.permission);
        if (existingSub && Notification.permission === 'granted') {
          setIsSubscribed(true);
          if (authToken) {
            await syncSubscriptionWithServer(existingSub, authToken);
          }
        } else {
          setIsSubscribed(false);
        }

        if (authToken) {
          const statusRes = await fetch('/api/push/status', {
            headers: { Authorization: `Bearer ${authToken}` },
          });
          if (statusRes.ok && active) {
            const statusJson = (await statusRes.json()) as {
              ok?: boolean;
              deviceCount?: number;
            };
            if (typeof statusJson.deviceCount === 'number') {
              setDeviceCount(statusJson.deviceCount);
            }
          }
        }
      } catch {
        // Keep resilient in restricted browser contexts
      }
    };

    void inspectExisting();
    return () => {
      active = false;
    };
  }, [authToken, isSupported, syncSubscriptionWithServer]);

  const enablePushNotifications = useCallback(async () => {
    if (!isSupported) {
      setErrorMessage('Push notifications are not supported in this browser.');
      return false;
    }
    if (!authToken) {
      setErrorMessage('Please sign in to enable account alerts.');
      return false;
    }
    setIsBusy(true);
    setErrorMessage('');
    setStatusMessage('');

    try {
      const nextPerm = await Notification.requestPermission();
      setPermission(nextPerm);
      if (nextPerm !== 'granted') {
        setErrorMessage(
          nextPerm === 'denied'
            ? 'Notification permission was blocked. Please allow notifications in your browser site settings.'
            : 'Notification permission prompt was dismissed.'
        );
        return false;
      }

      const keyRes = await fetch('/api/push/vapid-public-key');
      const keyJson = (await keyRes.json()) as { ok?: boolean; publicKey?: string };
      if (!keyRes.ok || !keyJson.publicKey) {
        setErrorMessage('Unable to fetch push configuration key.');
        return false;
      }

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
        });
      }

      const synced = await syncSubscriptionWithServer(sub, authToken);
      if (!synced) {
        setErrorMessage('Could not save push subscription on server.');
        return false;
      }

      setIsSubscribed(true);
      setDeviceCount((prev) => Math.max(1, prev));
      setStatusMessage('Native class reminders & push alerts enabled on this device.');
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to enable push notifications on this browser.'
      );
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [authToken, isSupported, syncSubscriptionWithServer]);

  const disablePushNotifications = useCallback(async () => {
    if (!isSupported) return;
    setIsBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        if (authToken) {
          await fetch('/api/push/unsubscribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ endpoint }),
          });
        }
      }
      setIsSubscribed(false);
      setStatusMessage('Push notifications paused for this device.');
    } catch {
      setErrorMessage('Failed to disable push alerts.');
    } finally {
      setIsBusy(false);
    }
  }, [authToken, isSupported]);

  const sendTestPushNotification = useCallback(async () => {
    if (!authToken) return false;
    setIsBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      });
      const json = (await res.json()) as {
        ok?: boolean;
        delivered?: number;
        attempted?: number;
      };
      if (!res.ok || !json.ok) {
        setErrorMessage('Could not deliver test alert.');
        return false;
      }
      if ((json.delivered || 0) > 0) {
        setStatusMessage('Test notification sent! Check your device notification bar.');
        return true;
      }
      setStatusMessage('Subscribed device ready — no active push delivery returned yet.');
      return false;
    } catch {
      setErrorMessage('Network error sending test notification.');
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [authToken]);

  return {
    isSupported,
    permission,
    isSubscribed,
    deviceCount,
    isBusy,
    statusMessage,
    errorMessage,
    enablePushNotifications,
    disablePushNotifications,
    sendTestPushNotification,
  };
}
