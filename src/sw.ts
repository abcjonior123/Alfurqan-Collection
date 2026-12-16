/// <reference lib="ES2022" />

interface SwManifestEntry {
  url: string;
  revision?: string | null;
}

interface SwNotificationAction {
  action: string;
  title: string;
  icon?: string;
}

interface SwWindowClient {
  id: string;
  url: string;
  focused: boolean;
  focus(): Promise<SwWindowClient>;
  navigate?(url: string): Promise<SwWindowClient | null>;
  postMessage(message: unknown): void;
}

interface SwExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface SwFetchEvent extends SwExtendableEvent {
  request: Request;
  respondWith(response: Promise<Response> | Response): void;
}

interface SwPushEvent extends SwExtendableEvent {
  data?: {
    json(): unknown;
    text(): string;
  } | null;
}

interface SwNotificationEvent extends SwExtendableEvent {
  action: string;
  notification: Notification & {
    data?: {
      url?: string;
      roomCode?: string;
      role?: string;
      actionUrls?: Record<string, string>;
    };
  };
}

interface SwGlobalScope {
  __WB_MANIFEST?: Array<string | SwManifestEntry>;
  location: Location;
  clients: {
    claim(): Promise<void>;
    matchAll(options?: { type?: string; includeUncontrolled?: boolean }): Promise<SwWindowClient[]>;
    openWindow(url: string): Promise<SwWindowClient | null>;
  };
  registration: ServiceWorkerRegistration & {
    showNotification(
      title: string,
      options?: NotificationOptions & {
        vibrate?: number[];
        renotify?: boolean;
        actions?: SwNotificationAction[];
      }
    ): Promise<void>;
  };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install', listener: (ev: SwExtendableEvent) => void): void;
  addEventListener(type: 'activate', listener: (ev: SwExtendableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (ev: SwFetchEvent) => void): void;
  addEventListener(type: 'push', listener: (ev: SwPushEvent) => void): void;
  addEventListener(type: 'notificationclick', listener: (ev: SwNotificationEvent) => void): void;
  addEventListener(
    type: 'message',
    listener: (ev: MessageEvent & { data?: { type?: string } }) => void
  ): void;
}

declare global {
  interface Window {
    __WB_MANIFEST?: Array<string | SwManifestEntry>;
  }
}

const sw = self as unknown as SwGlobalScope;

const SHELL_CACHE = 'alfurqan-portal-shell-v3';
const FONT_CACHE = 'alfurqan-fonts-cache';

sw.addEventListener('install', (event) => {
  const rawManifest = self.__WB_MANIFEST;
  const manifest = Array.isArray(rawManifest) ? rawManifest : [];
  const urlsToCache = Array.from(
    new Set(
      manifest
        .map((entry) => (typeof entry === 'string' ? entry : entry.url))
        .filter((u) => typeof u === 'string' && u.length > 0 && !u.includes('assets/aistudio'))
    )
  ).slice(0, 80);

  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then(async (cache) => {
        await Promise.allSettled(
          urlsToCache.map(async (url) => {
            try {
              const res = await fetch(url, { cache: 'no-cache' });
              if (res.ok) await cache.put(url, res);
            } catch {
              // Ignore optional asset failures during background precache
            }
          })
        );
      })
      .finally(() => sw.skipWaiting())
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('alfurqan-') && key !== SHELL_CACHE && key !== FONT_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => sw.clients.claim())
  );
});

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let reqUrl: URL;
  try {
    reqUrl = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept API calls, Socket.IO, Vite dev modules, or HMR streams
  if (
    reqUrl.pathname.startsWith('/api') ||
    reqUrl.pathname.startsWith('/socket.io') ||
    reqUrl.pathname.startsWith('/@') ||
    reqUrl.pathname.startsWith('/src/') ||
    reqUrl.pathname.startsWith('/node_modules/') ||
    reqUrl.pathname.startsWith('/.vite/') ||
    reqUrl.searchParams.has('t') ||
    reqUrl.searchParams.has('v')
  ) {
    return;
  }

  // Cache Google Fonts reliably
  if (/^https:\/\/fonts\.(?:googleapis|gstatic)\.com$/i.test(reqUrl.origin)) {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const networkRes = await fetch(request);
        if (networkRes && networkRes.ok) {
          void cache.put(request, networkRes.clone());
        }
        return networkRes;
      })
    );
    return;
  }

  if (reqUrl.origin !== sw.location.origin) return;

  // Navigation requests: Network-first with cached app shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (
            (await cache.match('/index.html')) ||
            (await cache.match('/')) ||
            new Response('Offline — please reconnect to load live classes.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Static images, icons, CSS/JS chunks: Cache-first with background refresh
  if (
    request.destination === 'image' ||
    request.destination === 'style' ||
    request.destination === 'script' ||
    request.destination === 'font' ||
    /\.(?:png|svg|ico|webp|woff2)$/i.test(reqUrl.pathname)
  ) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache): Promise<Response> => {
        const cached = await cache.match(request);
        const networkFetch = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              void cache.put(request, res.clone());
            }
            return res;
          })
          .catch(() => cached || Response.error());
        return cached || networkFetch;
      })
    );
  }
});

// ---------------------------------------------------------------------------
// Native OS / Mobile Notification Bar Web Push Handling
// ---------------------------------------------------------------------------
sw.addEventListener('push', (event) => {
  let payload: {
    title?: string;
    body?: string;
    icon?: string;
    badge?: string;
    tag?: string;
    url?: string;
    roomCode?: string;
    role?: string;
    requireInteraction?: boolean;
    renotify?: boolean;
    vibrate?: number[];
    actions?: SwNotificationAction[];
    actionUrls?: Record<string, string>;
  } = {};

  if (event.data) {
    try {
      payload = (event.data.json() as typeof payload) || {};
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const title = payload.title || 'Alfurqan Academy Portal';
  const body =
    payload.body || 'You have a live class update or reminder in your academy portal.';
  const targetUrl = payload.url || '/#portal';

  event.waitUntil(
    sw.registration.showNotification(title, {
      body,
      icon: payload.icon || '/pwa-192x192.png',
      badge: payload.badge || '/pwa-192x192.png',
      tag: payload.tag || `afq-push-${Date.now()}`,
      renotify: payload.renotify !== false,
      requireInteraction: Boolean(payload.requireInteraction),
      silent: false,
      vibrate:
        Array.isArray(payload.vibrate) && payload.vibrate.length > 0
          ? payload.vibrate
          : [220, 100, 220, 100, 320],
      actions:
        Array.isArray(payload.actions) && payload.actions.length > 0
          ? payload.actions.slice(0, 2)
          : undefined,
      data: {
        url: targetUrl,
        roomCode: payload.roomCode || '',
        role: payload.role || '',
        actionUrls: payload.actionUrls || {},
      },
    })
  );
});

sw.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const actionUrl =
    event.action && data.actionUrls && data.actionUrls[event.action]
      ? data.actionUrls[event.action]
      : data.url || '/#portal';

  const resolvedUrl = new URL(actionUrl, sw.location.origin).href;

  event.waitUntil(
    sw.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (windowClients) => {
        const sameOriginClient = windowClients.find((c) => {
          try {
            return new URL(c.url).origin === sw.location.origin;
          } catch {
            return false;
          }
        });

        if (sameOriginClient) {
          await sameOriginClient.focus();
          sameOriginClient.postMessage({
            type: 'AFQ_PUSH_NAVIGATE',
            url: actionUrl,
          });
          return;
        }
        await sw.clients.openWindow(resolvedUrl);
      })
  );
});

sw.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void sw.skipWaiting();
  }
});
