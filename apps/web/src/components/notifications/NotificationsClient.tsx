'use client';

import { PushToggle } from '@/components/pwa/PushToggle';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Info, MessageCircle } from 'lucide-react';
import { formatRelativeTimeBn, useResolvedLocale } from '@/lib/i18n-client';
import { safeHref } from '@/lib/safe-url';
import { appendUnique, batches, cursorAfter } from '@/lib/notification-paging';
import { useT } from '@vytanexa/i18n/client';

const STORAGE_KEY = 'vytanexa_read_notification_ids';

type Notification = {
  id: string;
  type: 'general' | 'emergency' | 'personal';
  title: string;
  body: string;
  target_url: string | null;
  created_at: string;
};

const TYPE_ICON = { general: Info, emergency: AlertTriangle, personal: MessageCircle };

/**
 * Notifications Center — VYTANEXA-BLUEPRINT.md § S20. Read-state:
 * signed-in users' server-known read IDs (from `notification_reads`)
 * merged with, for guests, `localStorage.read_notification_ids[]` —
 * read client-side on mount since there's no server-side way to know
 * a guest's device-local read state. Tapping an unread notification
 * marks it read (both mechanisms, whichever applies) and navigates to
 * `target_url` if present; a notification with no target just marks
 * read in place (spec: "informational only").
 */
/** POSTs JSON; true only for a 2xx response (network and server errors both count as failure). */
async function postOk(url: string, body: unknown): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function NotificationsClient({
  notifications: initialNotifications,
  initialHasMore,
  initialReadIds,
  isSignedIn,
}: {
  notifications: Notification[];
  initialHasMore: boolean;
  initialReadIds: string[];
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const t = useT('notifications');
  const locale = useResolvedLocale();
  const [notifications, setNotifications] = useState(initialNotifications);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(new Set(initialReadIds));
  // Ids whose read-state could not be saved; shown with a retry, and un-read again meanwhile.
  const [unsavedIds, setUnsavedIds] = useState<string[]>([]);

  useEffect(() => {
    if (isSignedIn) return; // signed-in read-state already came from the server
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      const stored = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
      setReadIds((prev) => new Set([...prev, ...stored]));
    } catch {
      // malformed localStorage value — treat as empty rather than crashing
    }
  }, [isSignedIn]);

  const rememberLocally = (ids: string[]) => {
    try {
      // Merge, don't overwrite: ids read earlier must stay remembered.
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as string[];
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set([...stored, ...ids])].slice(-500)));
    } catch {
      // localStorage unavailable (private browsing etc.): read-state just won't persist, not a crash
    }
  };

  /** Marks ids read optimistically, then persists; ids that fail to save are restored to unread. */
  const markIdsRead = async (ids: string[]) => {
    if (ids.length === 0) return;
    setReadIds((prev) => new Set([...prev, ...ids]));
    setUnsavedIds((prev) => prev.filter((id) => !ids.includes(id)));

    if (!isSignedIn) {
      rememberLocally(ids);
      return;
    }
    const failed: string[] = [];
    for (const batch of batches(ids)) {
      if (!(await postOk('/api/notifications/mark-all-read', { notificationIds: batch }))) failed.push(...batch);
    }
    if (failed.length > 0) {
      setReadIds((prev) => {
        const next = new Set(prev);
        failed.forEach((id) => next.delete(id));
        return next;
      });
      setUnsavedIds((prev) => [...new Set([...prev, ...failed])]);
    }
  };

  const markRead = (id: string) => {
    if (readIds.has(id)) return;
    void markIdsRead([id]);
  };

  const markAllRead = () => void markIdsRead(notifications.filter((n) => !readIds.has(n.id)).map((n) => n.id));

  const loadMore = async () => {
    const cursor = cursorAfter(notifications);
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const qs = new URLSearchParams({ before: cursor.created_at, beforeId: cursor.id });
      const res = await fetch(`/api/notifications?${qs.toString()}`);
      if (!res.ok) throw new Error(`status ${res.status}`);
      const json = (await res.json()) as { items: Notification[]; hasMore: boolean };
      setNotifications((prev) => appendUnique(prev, json.items));
      setHasMore(json.hasMore);
    } catch {
      setLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleTap = (n: Notification) => {
    markRead(n.id);
    // target_url is admin free text: only same-site paths / http(s) / tel / mailto.
    const href = safeHref(n.target_url);
    if (!href) return;
    if (href.startsWith('/')) router.push(href);
    else window.location.assign(href);
  };

  const hasUnread = notifications.some((n) => !readIds.has(n.id));

  return (
    <div className="pb-8">
      <PushToggle />
      {unsavedIds.length > 0 && (
        <div role="alert" className="flex items-center justify-between gap-3 bg-emergency-50 px-4 py-2.5 text-[13px] text-emergency-600">
          <span>{t('readSaveFailed')}</span>
          <button type="button" onClick={() => void markIdsRead(unsavedIds)} className="shrink-0 font-semibold underline">
            {t('retry')}
          </button>
        </div>
      )}
      {notifications.length > 0 && (
        <div className="flex justify-end border-b border-neutral-100 px-4 py-2">
          <button
            type="button"
            onClick={markAllRead}
            disabled={!hasUnread}
            className="text-[13px] font-semibold text-brand-600 disabled:text-neutral-300"
          >
            {t('markAllRead')}
          </button>
        </div>
      )}

      {notifications.length === 0 ? (
        <p className="py-16 text-center text-[14px] text-neutral-400">{t('emptyState')}</p>
      ) : (
        <div className="divide-y divide-neutral-100">
          {notifications.map((n) => {
            const isUnread = !readIds.has(n.id);
            const Icon = TYPE_ICON[n.type];
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => handleTap(n)}
                className={`flex w-full items-start gap-2.5 px-4 py-3.5 text-left ${
                  isUnread ? 'bg-brand-50/50' : ''
                }`}
              >
                {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    n.type === 'emergency' ? 'text-emergency-600' : 'text-brand-600'
                  } ${isUnread ? '' : 'ml-[10px]'}`}
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-[14px] ${isUnread ? 'font-semibold text-neutral-900' : 'font-normal text-neutral-600'}`}
                  >
                    {n.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[13px] text-neutral-500">{n.body}</p>
                  <p className="mt-1 text-[11px] text-neutral-400">
                    {formatRelativeTimeBn(n.created_at, locale)}
                  </p>
                </div>
              </button>
            );
          })}
          {hasMore ? (
            <div className="flex flex-col items-center gap-2 py-5">
              {loadMoreFailed && (
                <p role="alert" className="text-[13px] text-emergency-600">
                  {t('loadMoreFailed')}
                </p>
              )}
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="h-10 rounded-full border border-neutral-200 px-6 text-[13px] font-semibold text-brand-600 disabled:text-neutral-300"
              >
                {loadingMore ? t('loadingMore') : loadMoreFailed ? t('retry') : t('loadMore')}
              </button>
            </div>
          ) : (
            <p className="py-6 text-center text-[13px] text-neutral-400">{t('noMoreNotifications')}</p>
          )}
        </div>
      )}
    </div>
  );
}
