import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Circle, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { AppNotification } from '../types/database';
import { EmptyState } from '../components/ui/EmptyState';

export function NotificationsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as AppNotification[];
    },
  });

  const invalidate = async () => {
    if (!user?.id) return;
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['notifications', user.id] }),
      qc.invalidateQueries({ queryKey: ['notifications-unread-count', user.id] }),
      qc.invalidateQueries({ queryKey: ['dashboard', user.id] }),
    ]);
  };

  const toggleRead = async (n: AppNotification) => {
    if (!user?.id) return;
    await supabase
      .from('notifications')
      .update({ is_read: !n.is_read })
      .eq('id', n.id)
      .eq('user_id', user.id);
    await invalidate();
  };

  const markAllRead = async () => {
    if (!user?.id) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    await invalidate();
  };

  const deleteNotification = async (id: string) => {
    if (!user?.id) return;
    await supabase.from('notifications').delete().eq('id', id).eq('user_id', user.id);
    await invalidate();
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            Notifications
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5 tabular-nums">
            {unreadCount} unread alert{unreadCount === 1 ? '' : 's'} in your workspace
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface-container border border-outline-variant text-[13px] font-bold text-on-surface hover:bg-surface-container-high cursor-pointer"
          >
            <CheckCheck className="w-4 h-4 text-primary" />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-on-surface-variant">Loading notifications...</div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="Alerts for completed scans and high-risk detections will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-md border flex items-start justify-between gap-4 ${
                n.is_read
                  ? 'bg-surface-container-low border-outline-variant'
                  : 'bg-surface-container border-primary/50'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <Circle
                  className={`w-2.5 h-2.5 mt-1.5 shrink-0 ${
                    n.is_read ? 'text-outline' : 'fill-primary text-primary'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-bold text-on-surface">{n.title}</span>
                    <span
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        n.severity === 'critical'
                          ? 'bg-error-container text-on-error-container'
                          : n.severity === 'warning'
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {n.severity}
                    </span>
                  </div>
                  <p className="text-[13px] text-on-surface-variant mt-0.5">{n.message}</p>
                  <p className="text-[11px] text-outline tabular-nums mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleRead(n)}
                  className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-[11px] font-bold text-on-surface hover:border-primary cursor-pointer"
                >
                  {n.is_read ? 'Mark unread' : 'Mark read'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteNotification(n.id)}
                  title="Delete notification"
                  className="p-1.5 rounded text-outline hover:text-error cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
