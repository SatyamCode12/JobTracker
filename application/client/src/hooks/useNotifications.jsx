import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { api } from '../lib/api';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (params = {}) => {
    setLoading(true);
    try {
      const res = await api.listNotifications(params);
      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // silently keep previous state on transient network glitch
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    // Poll every 5 minutes while app is open to catch 10:00 AM daily check locally.
    const timer = setInterval(() => refresh(), 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [refresh]);

  const markRead = useCallback(
    async (id) => {
      await api.markNotificationRead(id);
      await refresh();
    },
    [refresh]
  );

  const markAllRead = useCallback(async () => {
    await api.markAllNotificationsRead();
    await refresh();
  }, [refresh]);

  return (
    <NotificationContext.Provider
      value={{ items, unreadCount, loading, refresh, markRead, markAllRead }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
