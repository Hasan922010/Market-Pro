import React, { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '../contexts/AuthContext';
import { useGetSettings, useLogout } from '@workspace/api-client-react';
import {
  LayoutDashboard, ShoppingCart, Package, Tags, Warehouse,
  Users, Truck, Wallet, Receipt, FileText, ArrowLeftRight,
  UserCog, Settings, LogOut, Store, Info, BookOpen, Menu
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { NotificationBell } from './NotificationBell';

interface LayoutProps {
  children: React.ReactNode;
}

const MOBILE_TAB_PRIORITY = [
  'savdo', 'dashboard', 'tovarlar', 'ombor', 'cheklar', 'hisobotlar', 'qarzlar', 'kategoriyalar', 'yetkazuvchilar',
];

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, logout: clearAuth } = useAuth();
  const logoutMutation = useLogout();
  const { data: settings } = useGetSettings();

  if (!user) return <>{children}</>;

  const handleLogout = async () => {
    setDrawerOpen(false);
    try { await logoutMutation.mutateAsync(); } catch (e) {}
    clearAuth();
  };

  const role = user.role;
  const appName = settings?.storeName || 'MarketPro POS';
  const logoUrl = settings?.logoUrl || '';
  const showNotif = role === 'admin' || role === 'director' || role === 'warehouse';

  const menuItems = [
    { id: 'dashboard', path: '/', label: 'Bosh sahifa', shortLabel: 'Bosh', icon: LayoutDashboard, roles: ['admin', 'director'] },
    { id: 'savdo', path: '/savdo', label: 'Savdo', shortLabel: 'Savdo', icon: ShoppingCart, roles: ['admin', 'director', 'seller'] },
    { id: 'tovarlar', path: '/tovarlar', label: 'Tovarlar', shortLabel: 'Tovarlar', icon: Package, roles: ['admin', 'warehouse'] },
    { id: 'kategoriyalar', path: '/kategoriyalar', label: 'Kategoriyalar', shortLabel: 'Turlar', icon: Tags, roles: ['admin', 'warehouse'] },
    { id: 'ombor', path: '/ombor', label: 'Ombor', shortLabel: 'Ombor', icon: Warehouse, roles: ['admin', 'director', 'warehouse'] },
    { id: 'mijozlar', path: '/mijozlar', label: 'Mijozlar', shortLabel: 'Mijozlar', icon: Users, roles: ['admin', 'director'] },
    { id: 'yetkazuvchilar', path: '/yetkazuvchilar', label: 'Yetkazuvchilar', shortLabel: 'Yetkaz.', icon: Truck, roles: ['admin', 'director', 'warehouse'] },
    { id: 'qarzlar', path: '/qarzlar', label: 'Qarzlar', shortLabel: 'Qarzlar', icon: Wallet, roles: ['admin', 'director'] },
    { id: 'xarajatlar', path: '/xarajatlar', label: 'Xarajatlar', shortLabel: 'Xarajat', icon: Receipt, roles: ['admin', 'director'] },
    { id: 'hisobotlar', path: '/hisobotlar', label: 'Hisobotlar', shortLabel: 'Hisobot', icon: FileText, roles: ['admin', 'director'] },
    { id: 'cheklar', path: '/cheklar', label: 'Cheklar', shortLabel: 'Cheklar', icon: FileText, roles: ['admin', 'director', 'seller'] },
    { id: 'qaytarishlar', path: '/qaytarishlar', label: 'Qaytarishlar', shortLabel: 'Qaytar.', icon: ArrowLeftRight, roles: ['admin'] },
    { id: 'foydalanuvchilar', path: '/foydalanuvchilar', label: 'Foydalanuvchilar', shortLabel: 'Xodimlar', icon: UserCog, roles: ['admin'] },
    { id: 'sozlamalar', path: '/sozlamalar', label: 'Sozlamalar', shortLabel: 'Sozlama', icon: Settings, roles: ['admin'] },
    { id: 'boshlangich-qoldiq', path: '/boshlangich-qoldiq', label: "Boshlang'ich qoldiq", shortLabel: 'Qoldiq', icon: BookOpen, roles: ['admin', 'warehouse'] },
    { id: 'haqida', path: '/haqida', label: 'Dastur haqida', shortLabel: 'Haqida', icon: Info, roles: ['admin', 'director', 'seller', 'warehouse'] },
  ];

  const visibleItems = menuItems.filter(item => item.roles.includes(role));
  const isItemActive = (path: string) => location === path || (path !== '/' && location.startsWith(path));
  const activeItem = visibleItems.find(item => isItemActive(item.path));

  const mobileTabs = MOBILE_TAB_PRIORITY
    .map(id => visibleItems.find(item => item.id === id))
    .filter((item): item is (typeof visibleItems)[number] => Boolean(item))
    .slice(0, 4);

  const roleLabel =
    role === 'seller' ? 'Sotuvchi' :
    role === 'admin' ? 'Admin' :
    role === 'director' ? 'Direktor' :
    role === 'warehouse' ? 'Omborchi' : role;

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1" aria-label="Asosiy menyu">
      {visibleItems.map((item) => {
        const isActive = isItemActive(item.path);
        return (
          <Link
            key={item.id}
            href={item.path}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors text-sm font-medium",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )}
            aria-current={isActive ? 'page' : undefined}
            data-testid={`nav-${item.id}`}
          >
            <item.icon className="w-5 h-5 flex-shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const renderUserFooter = () => (
    <div className="p-4 border-t border-sidebar-border text-sidebar-foreground">
      <div className="text-sm mb-0.5 truncate font-medium">{user.fullName}</div>
      <div className="text-xs text-sidebar-foreground/60 mb-3">{roleLabel}</div>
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
  );

  return (
    <div className="flex flex-col lg:flex-row h-[100dvh] bg-gray-50 dark:bg-gray-900 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-sidebar border-r border-sidebar-border flex-col flex-shrink-0">
        <div className="px-4 border-b border-sidebar-border h-16 flex items-center gap-2">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="w-8 h-8 object-contain rounded-md flex-shrink-0" />
          ) : (
            <Store className="w-7 h-7 text-primary flex-shrink-0" />
          )}
          <h1 className="text-base font-bold text-sidebar-foreground truncate flex-1">{appName}</h1>
          {showNotif && <NotificationBell />}
        </div>
        {renderNavLinks()}
        {renderUserFooter()}
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden h-14 bg-sidebar text-sidebar-foreground border-b border-sidebar-border px-2 flex items-center gap-2 flex-shrink-0 z-20">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="h-10 w-10 flex items-center justify-center rounded-md hover:bg-sidebar-accent transition-colors flex-shrink-0"
          aria-label="Menyuni ochish"
          data-testid="btn-mobile-menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        {logoUrl ? (
          <img src={logoUrl} alt="Logo" className="w-7 h-7 object-contain rounded flex-shrink-0" />
        ) : (
          <Store className="w-6 h-6 text-primary flex-shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold truncate leading-tight">
            {activeItem?.label || appName}
          </div>
          <div className="text-[11px] text-sidebar-foreground/60 truncate leading-tight">
            {appName}
          </div>
        </div>
        {showNotif && <NotificationBell mobile />}
      </header>

      {/* Mobile Slide-Over Menu */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-[280px] max-w-[85vw] p-0 bg-sidebar text-sidebar-foreground border-sidebar-border flex flex-col">
          <SheetHeader className="px-4 h-14 border-b border-sidebar-border flex flex-row items-center gap-2 space-y-0 text-left">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="w-7 h-7 object-contain rounded flex-shrink-0" />
            ) : (
              <Store className="w-6 h-6 text-primary flex-shrink-0" />
            )}
            <SheetTitle className="text-base font-bold text-sidebar-foreground truncate">{appName}</SheetTitle>
          </SheetHeader>
          {renderNavLinks(() => setDrawerOpen(false))}
          {renderUserFooter()}
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Tezkor mobil navigatsiya"
        className="lg:hidden border-t bg-background/95 backdrop-blur flex items-stretch justify-around flex-shrink-0 pb-[env(safe-area-inset-bottom)] z-20"
      >
        {mobileTabs.map((item) => {
          const isActive = isItemActive(item.path);
          return (
            <Link
              key={item.id}
              href={item.path}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                "flex-1 min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
              data-testid={`mobile-tab-${item.id}`}
            >
              <item.icon className={cn("w-5 h-5", isActive && "stroke-[2.5]")} />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex-1 min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Barcha bo'limlar"
          data-testid="mobile-tab-menu"
        >
          <Menu className="w-5 h-5" />
          <span>Menyu</span>
        </button>
      </nav>
    </div>
  );
}
