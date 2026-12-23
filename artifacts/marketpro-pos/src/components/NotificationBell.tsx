import React, { useState, useEffect } from 'react';
import { useGetExpiringProducts, useGetLowStockProducts } from '@workspace/api-client-react';
import { Bell, Package, CalendarClock, AlertCircle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { Link } from 'wouter';

function todayStr() { return new Date().toISOString().slice(0, 10); }

export function NotificationBell({ mobile = false }: { mobile?: boolean }) {
  const [open, setOpen] = useState(false);

  const { data: expiringRaw } = useGetExpiringProducts({ days: 10 });
  const { data: lowStock } = useGetLowStockProducts();

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const expired = (expiringRaw as any[])?.filter((p: any) => {
    if (!p.expiryDate) return false;
    return new Date(p.expiryDate) < now;
  }) ?? [];

  const soonExpiring = (expiringRaw as any[])?.filter((p: any) => {
    if (!p.expiryDate) return false;
    return new Date(p.expiryDate) >= now;
  }) ?? [];

  const lowStockList = (lowStock as any[]) ?? [];
  const totalCount = expired.length + soonExpiring.length + lowStockList.length;

  useEffect(() => {
    if (totalCount === 0) return;
    const lastShown = localStorage.getItem('notif_last_date');
    if (lastShown === todayStr()) return;

    const t = setTimeout(() => {
      localStorage.setItem('notif_last_date', todayStr());
      if (expired.length > 0) {
        toast({
          title: "Muddati o'tgan tovarlar",
          description: `${expired.length} ta tovarning yaroqlilik muddati o'tgan!`,
          variant: 'destructive',
        });
      }
      if (soonExpiring.length > 0) {
        toast({
          title: 'Muddati yaqin tovarlar',
          description: `${soonExpiring.length} ta tovarning muddati tez orada tugaydi`,
        });
      }
      if (lowStockList.length > 0) {
        toast({
          title: 'Kam qolgan tovarlar',
          description: `${lowStockList.length} ta tovar kam qoldi`,
        });
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [totalCount]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative p-2 rounded-md hover:bg-sidebar-accent transition-colors"
          title="Bildirishnomalar"
          aria-label="Bildirishnomalar"
        >
          <Bell className="w-5 h-5 text-sidebar-foreground/70" />
          {totalCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-0.5">
              {totalCount > 99 ? '99+' : totalCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        className="w-[min(20rem,calc(100vw-1.5rem))] p-0"
        align={mobile ? "end" : "start"}
        side={mobile ? "bottom" : "right"}
        sideOffset={6}
      >
        <div className="border-b px-4 py-3 flex items-center justify-between">
          <span className="font-semibold text-sm">Bildirishnomalar</span>
          {totalCount > 0
            ? <Badge variant="destructive" className="text-xs">{totalCount} ta</Badge>
            : <span className="text-xs text-muted-foreground">Hammasi yaxshi</span>
          }
        </div>

        <div className="max-h-72 overflow-y-auto divide-y">
          {expired.length > 0 && (
            <div className="px-3 py-2 bg-red-50">
              <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5 mb-1">
                <AlertCircle className="w-3.5 h-3.5" />Muddati o'tgan ({expired.length} ta)
              </p>
              {expired.slice(0, 5).map((p: any) => (
                <div key={p.id} className="flex justify-between items-center py-0.5">
                  <span className="text-xs text-red-800 truncate max-w-[160px]">{p.name}</span>
                  <span className="text-[10px] text-red-500 ml-2 flex-shrink-0">{p.expiryDate?.slice(0, 10)}</span>
                </div>
              ))}
              {expired.length > 5 && <p className="text-xs text-red-400 mt-1">...va yana {expired.length - 5} ta</p>}
            </div>
          )}

          {soonExpiring.length > 0 && (
            <div className="px-3 py-2 bg-yellow-50">
              <p className="text-xs font-semibold text-yellow-700 flex items-center gap-1.5 mb-1">
                <CalendarClock className="w-3.5 h-3.5" />Muddati yaqin ({soonExpiring.length} ta)
              </p>
              {soonExpiring.slice(0, 5).map((p: any) => (
                <div key={p.id} className="flex justify-between items-center py-0.5">
                  <span className="text-xs text-yellow-800 truncate max-w-[160px]">{p.name}</span>
                  <span className="text-[10px] text-yellow-600 ml-2 flex-shrink-0">{p.expiryDate?.slice(0, 10)}</span>
                </div>
              ))}
              {soonExpiring.length > 5 && <p className="text-xs text-yellow-400 mt-1">...va yana {soonExpiring.length - 5} ta</p>}
            </div>
          )}

          {lowStockList.length > 0 && (
            <div className="px-3 py-2 bg-orange-50">
              <p className="text-xs font-semibold text-orange-700 flex items-center gap-1.5 mb-1">
                <Package className="w-3.5 h-3.5" />Kam qolgan ({lowStockList.length} ta)
              </p>
              {lowStockList.slice(0, 5).map((p: any) => (
                <div key={p.id} className="flex justify-between items-center py-0.5">
                  <span className="text-xs text-orange-800 truncate max-w-[160px]">{p.name}</span>
                  <span className="text-[10px] text-orange-600 ml-2 flex-shrink-0">{p.quantity} {p.unit}</span>
                </div>
              ))}
              {lowStockList.length > 5 && <p className="text-xs text-orange-400 mt-1">...va yana {lowStockList.length - 5} ta</p>}
            </div>
          )}

          {totalCount === 0 && (
            <div className="px-4 py-8 text-center text-muted-foreground text-sm">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
              Hozircha bildirishnoma yo'q
            </div>
          )}
        </div>

        {totalCount > 0 && (
          <div className="border-t px-4 py-2.5">
            <Link href="/ombor">
              <button
                className="text-xs text-primary hover:underline font-medium"
                onClick={() => setOpen(false)}
              >
                Omborni ko'rish →
              </button>
            </Link>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
