import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, getTenantId } from '../lib/supabaseClient';

interface Notification {
  id: string;
  type: 'low_stock' | 'expiry' | 'credit';
  message: string;
  productId?: string;
  read: boolean;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  markAsRead: () => {},
  markAllAsRead: () => {}
});

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    const tenantId = getTenantId();
    if (!tenantId) return;

    const checkNotifications = async () => {
      try {
        const { data: products } = await supabase
          .from('products')
          .select('id, name, stock, min_stock')
          .eq('tenant_id', tenantId);

        const newNotifications: Notification[] = [];
        if (products) {
          products.forEach((p: any) => {
            if (p.min_stock > 0 && p.stock <= p.min_stock) {
              newNotifications.push({
                id: `low_${p.id}`,
                type: 'low_stock',
                message: `مخزون منخفض: ${p.name} (${p.stock} متبقي)`,
                productId: p.id,
                read: false
              });
            }
          });
        }
        setNotifications(newNotifications);
      } catch (err) {
        console.error('Notifications error:', err);
      }
    };

    checkNotifications();
    const interval = setInterval(checkNotifications, 60000);
    return () => clearInterval(interval);
  }, []);

  const markAsRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount: notifications.filter(n => !n.read).length,
      markAsRead,
      markAllAsRead
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
