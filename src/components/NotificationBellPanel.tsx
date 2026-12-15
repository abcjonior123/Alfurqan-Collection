import { Bell, CheckCheck, Clock, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PortalNotification } from '../../server/store';

interface NotificationBellPanelProps {
  token: string;
  initialNotifications?: PortalNotification[];
  viewerId?: string;
  onSelectTab?: (targetTab: string) => void;
  onOpenNotificationsCenter?: () => void;
  compact?: boolean;
}

export default function NotificationBellPanel({
  token,
  initialNotifications,
  viewerId: initialViewerId,
  onSelectTab,
  onOpenNotificationsCenter,
  compact = false,
}: NotificationBellPanelProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<PortalNotification[]>(
    initialNotifications || []
  );
  const [viewerId, setViewerId] = useState<string>(initialViewerId || '');
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialNotifications) setNotifications(initialNotifications);
  }, [initialNotifications]);

  useEffect(() => {
    if (initialViewerId) setViewerId(initialViewerId);
  }, [initialViewerId]);

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        notifications?: PortalNotification[];
        viewerId?: string;
      };
      if (data.ok && Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
        if (data.viewerId) setViewerId(data.viewerId);
      }
    } catch {
      // Suppress transient network fetch failures
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchNotifications();
    const timer = window.setInterval(() => {
      void fetchNotifications();
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const unreadCount = useMemo(
    () =>
      notifications.filter(
        (n) => !viewerId || !n.readByUserIds.includes(viewerId)
      ).length,
    [notifications, viewerId]
  );

  const handleMarkRead = async (notificationId?: string, markAll = false) => {
    if (!token) return;
    const res = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ notificationId, markAll }),
    });
    if (res.ok && viewerId) {
      setNotifications((prev) =>
        prev.map((n) => {
          if (markAll || (notificationId && n.id === notificationId)) {
            return n.readByUserIds.includes(viewerId)
              ? n
              : { ...n, readByUserIds: [...n.readByUserIds, viewerId] };
          }
          return n;
        })
      );
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void fetchNotifications();
        }}
        className={`relative inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer ${
          compact ? 'px-2.5 py-2 text-xs' : 'px-3 py-2 text-xs font-semibold'
        } text-slate-900`}
        aria-label="Open notifications"
      >
        <Bell className="w-4 h-4 text-[#0B3B2E]" />
        {!compact && <span className="hidden sm:inline whitespace-nowrap text-slate-900">Alerts</span>}
        {unreadCount > 0 && (
          <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#B42318] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] z-50 rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-[#FAFBF9] flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#0B3B2E]">
                Notifications & Alerts
              </p>
              <p className="text-[11px] text-slate-600 tabular-nums">
                {unreadCount} unread updates
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void fetchNotifications()}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label="Refresh notifications"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkRead(undefined, true)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EEF7F3] text-[#0B3B2E] text-[11px] font-bold hover:bg-[#DCF0E6] cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label="Close notifications"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No notifications yet.
              </div>
            ) : (
              notifications.slice(0, 25).map((n) => {
                const isUnread = !viewerId || !n.readByUserIds.includes(viewerId);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (isUnread) void handleMarkRead(n.id, false);
                      if (n.targetTab && onSelectTab) {
                        onSelectTab(n.targetTab);
                        setOpen(false);
                      }
                    }}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isUnread ? 'bg-[#F5FAF7] hover:bg-[#ECF6F0]' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 leading-snug">
                        {n.title}
                      </p>
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-[#0B3B2E] shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                      {n.message}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                      <span className="uppercase tracking-wide font-semibold text-[#0B3B2E]">
                        {n.category}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {onOpenNotificationsCenter && (
            <div className="px-4 py-2.5 border-t border-slate-200 bg-[#FAFBF9]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenNotificationsCenter();
                }}
                className="w-full text-center text-xs font-bold text-[#0B3B2E] hover:underline cursor-pointer"
              >
                Open Full Notifications Log
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
