import React, { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Bell, CheckCheck, RefreshCw, Search, ExternalLink } from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import { Button, Badge, Input } from '../ui';
import { formatDate } from '../../lib/format';
import { api } from '../../lib/api';

const EVENT_LABEL = {
  upcoming_follow_up: 'Follow-up',
  overdue_follow_up: 'Overdue',
  upcoming_deadline: 'Deadline',
  offer_deadline: 'Offer Deadline',
  daily_summary: 'Summary',
};

const EVENT_VARIANT = {
  upcoming_follow_up: 'info',
  overdue_follow_up: 'danger',
  upcoming_deadline: 'warning',
  offer_deadline: 'warning',
  daily_summary: 'neutral',
};

export function NotificationBell({ onOpenApplication }) {
  const { items, unreadCount, loading, refresh, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const handleOpenChange = (next) => {
    setOpen(next);
    if (next) {
      refresh({ search, unreadOnly });
    }
  };

  const handleSearch = (val) => {
    setSearch(val);
    refresh({ search: val, unreadOnly });
  };

  const handleToggleUnread = () => {
    const next = !unreadOnly;
    setUnreadOnly(next);
    refresh({ search, unreadOnly: next });
  };

  const handleCheckNow = async () => {
    await api.runNotificationCheck(false);
    await refresh({ search, unreadOnly });
  };

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="notif-btn"
          aria-label={`Notifications (${unreadCount} unread)`}
        >
          <Bell size={16} />
          {unreadCount > 0 ? (
            <span className="notif-count">{unreadCount > 99 ? '99+' : unreadCount}</span>
          ) : null}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover-content notif-popover" align="end" sideOffset={6}>
          <div className="notif-header">
            <div className="row-flex">
              <strong style={{ fontSize: 14 }}>Notifications</strong>
              {unreadCount > 0 ? <Badge variant="danger">{unreadCount} unread</Badge> : null}
            </div>
            <div className="row-flex" style={{ gap: 4 }}>
              <Button size="sm" variant="ghost" onClick={handleCheckNow} title="Check reminders now">
                <RefreshCw size={13} />
              </Button>
              {unreadCount > 0 ? (
                <Button size="sm" variant="ghost" onClick={markAllRead} title="Mark all read">
                  <CheckCheck size={14} /> All read
                </Button>
              ) : null}
            </div>
          </div>

          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6, alignItems: 'center' }}>
            <div className="input-with-icon" style={{ flex: 1 }}>
              <Search size={13} />
              <Input
                className="input-sm"
                placeholder="Search notifications..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              variant={unreadOnly ? 'primary' : 'outline'}
              onClick={handleToggleUnread}
            >
              Unread
            </Button>
          </div>

          <div className="notif-list">
            {loading && items.length === 0 ? (
              <div className="muted text-sm" style={{ padding: 20, textAlign: 'center' }}>
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="muted text-sm" style={{ padding: 24, textAlign: 'center' }}>
                No notifications to display.
              </div>
            ) : (
              items.map((n) => (
                <div key={n.id} className={`notif-item ${n.isRead ? '' : 'unread'}`}>
                  <div className="notif-item-meta">
                    <Badge variant={EVENT_VARIANT[n.eventType] || 'neutral'}>
                      {EVENT_LABEL[n.eventType] || n.eventType}
                    </Badge>
                    <span>{formatDate(n.scheduledForDate)}</span>
                  </div>
                  <div className="font-semibold text-sm">{n.title}</div>
                  <div className="text-xs secondary">{n.message}</div>
                  <div className="row-between" style={{ marginTop: 4 }}>
                    {n.applicationId ? (
                      <button
                        type="button"
                        className="link-btn text-xs row-flex"
                        style={{ gap: 4 }}
                        onClick={() => {
                          setOpen(false);
                          onOpenApplication?.(n.applicationId);
                        }}
                      >
                        <ExternalLink size={11} />
                        {n.applicationLabel || 'Open application'}
                      </button>
                    ) : (
                      <span />
                    )}
                    {!n.isRead ? (
                      <button
                        type="button"
                        className="link-btn text-xs"
                        onClick={() => markRead(n.id)}
                      >
                        Mark read
                      </button>
                    ) : (
                      <span className="text-xs muted">Read</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border)', fontSize: 11.5 }} className="muted">
            In-app only • Checks run daily while the local app is open.
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
