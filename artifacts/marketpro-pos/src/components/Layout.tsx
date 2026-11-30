import React from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '../contexts/AuthContext';
import { useGetSettings } from '@workspace/api-client-react';
import {
  LayoutDashboard, ShoppingCart, Package, Tags, Warehouse,
  Users, Truck, Wallet, Receipt, FileText, ArrowLeftRight,
  UserCog, Settings, LogOut, Store, Info, BookOpen
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useLogout } from '@workspace/api-client-react';
import { NotificationBell } from './NotificationBell';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { user, logout: clearAuth } = useAuth();
  const logoutMutation = useLogout();
  const { data: settings } = useGetSettings();

  if (!user) return <>{children}</>;

  const handleLogout = async () => {
    try { await logoutMutation.mutateAsync(); } catch (e) {}
    clearAuth();
  };

  const role = user.role;
  const appName = settings?.storeName || 'MarketPro POS';
  const logoUrl = settings?.logoUrl || '';

  const menuItems = [
    { id: 'dashboard', path: '/', label: 'Bosh sahifa', icon: LayoutDashboard, roles: ['admin', 'director'] },
    { id: 'savdo', path: '/savdo', label: 'Savdo', icon: ShoppingCart, roles: ['admin', 'director', 'seller'] },
    { id: 'tovarlar', path: '/tovarlar', label: 'Tovarlar', icon: Package, roles: ['admin', 'warehouse'] },
    { id: 'kategoriyalar', path: '/kategoriyalar', label: 'Kategoriyalar', icon: Tags, roles: ['admin', 'warehouse'] },
    { id: 'ombor', path: '/ombor', label: 'Ombor', icon: Warehouse, roles: ['admin', 'director', 'warehouse'] },
    { id: 'mijozlar', path: '/mijozlar', label: 'Mijozlar', icon: Users, roles: ['admin', 'director'] },
    { id: 'yetkazuvchilar', path: '/yetkazuvchilar', label: 'Yetkazuvchilar', icon: Truck, roles: ['admin', 'director', 'warehouse'] },
    { id: 'qarzlar', path: '/qarzlar', label: 'Qarzlar', icon: Wallet, roles: ['admin', 'director'] },
    { id: 'xarajatlar', path: '/xarajatlar', label: 'Xarajatlar', icon: Receipt, roles: ['admin', 'director'] },
    { id: 'hisobotlar', path: '/hisobotlar', label: 'Hisobotlar', icon: FileText, roles: ['admin', 'director'] },
    { id: 'cheklar', path: '/cheklar', label: 'Cheklar', icon: FileText, roles: ['admin', 'director', 'seller'] },
    { id: 'qaytarishlar', path: '/qaytarishlar', label: 'Qaytarishlar', icon: ArrowLeftRight, roles: ['admin'] },
    { id: 'foydalanuvchilar', path: '/foydalanuvchilar', label: 'Foydalanuvchilar', icon: UserCog, roles: ['admin'] },
    { id: 'sozlamalar', path: '/sozlamalar', label: 'Sozlamalar', icon: Settings, roles: ['admin'] },
    { id: 'boshlangich-qoldiq', path: '/boshlangich-qoldiq', label: "Boshlang'ich qoldiq", icon: BookOpen, roles: ['admin', 'warehouse'] },
    { id: 'haqida', path: '/haqida', label: 'Dastur haqida', icon: Info, roles: ['admin', 'director', 'seller', 'warehouse'] },
  ];

  const visibleItems = menuItems.filter(item => item.roles.includes(role));

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar border-r flex flex-col">
        <div className="px-4 border-b h-16 flex items-center gap-2">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="w-8 h-8 object-contain rounded-md flex-shrink-0" />
          ) : (
            <Store className="w-7 h-7 text-primary flex-shrink-0" />
          )}
          <h1 className="text-base font-bold text-sidebar-foreground truncate flex-1">{appName}</h1>
          {(role === 'admin' || role === 'director' || role === 'warehouse') && (
            <NotificationBell />
          )}
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {visibleItems.map((item) => {
            const isActive = location === item.path || (item.path !== '/' && location.startsWith(item.path));
            return (
              <Link
                key={item.id}
                href={item.path}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
                data-testid={`nav-${item.id}`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t text-sidebar-foreground">
          <div className="text-sm mb-1 truncate font-medium">{user.fullName}</div>
          <div className="text-xs text-sidebar-foreground/60 mb-3 capitalize">{
            role === 'seller' ? 'Sotuvchi' :
            role === 'admin' ? 'Admin' :
            role === 'director' ? 'Direktor' :
            role === 'warehouse' ? 'Omborchi' : role
          }</div>
          <Button
            variant="destructive"
            className="w-full justify-start gap-2"
            onClick={handleLogout}
            data-testid="btn-logout"
          >
            <LogOut className="w-4 h-4" />
            Chiqish
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
