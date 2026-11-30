import React, { useState, useMemo } from 'react';
import { useListReceipts, useGetReceipt, Receipt } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { formatMoney, formatDate } from '@/lib/utils';
import { exportToExcel, formatNum } from '@/lib/excel';
import { Eye, Printer, FileText, Search, Filter, Download, X, Calendar, ChevronDown, ChevronRight } from 'lucide-react';

const PAYMENT_TYPES = [
  { value: 'all', label: 'Barchasi' },
  { value: 'naqd', label: 'Naqd' },
  { value: 'karta', label: 'Karta' },
  { value: 'click', label: 'Click' },
  { value: 'qarz', label: 'Qarz' },
  { value: 'aralash', label: 'Aralash' },
];

const paymentLabel = (t: string) => {
  const m: Record<string, string> = { naqd: 'Naqd', karta: 'Karta', click: 'Click', qarz: 'Qarz', aralash: 'Aralash' };
  return m[t] ?? t;
};

const paymentColor = (t: string) => {
  const m: Record<string, string> = {
    naqd: 'bg-green-100 text-green-800 border-green-200',
    karta: 'bg-blue-100 text-blue-800 border-blue-200',
    click: 'bg-purple-100 text-purple-800 border-purple-200',
    qarz: 'bg-red-100 text-red-800 border-red-200',
    aralash: 'bg-orange-100 text-orange-800 border-orange-200',
  };
  return m[t] ?? '';
};

function today() { return new Date().toISOString().slice(0, 10); }
function monthStart() { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); }

function formatGroupDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  const diff = Math.round((t.getTime() - d.getTime()) / 86400000);
  const weekdays = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const months = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const label = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} — ${weekdays[d.getDay()]}`;
  if (diff === 0) return { label, badge: 'Bugun' };
  if (diff === 1) return { label, badge: 'Kecha' };
  return { label, badge: null };
}

function ReceiptDetail({ receiptId }: { receiptId: number }) {
  const { data, isLoading } = useGetReceipt(receiptId);

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Yuklanmoqda...</div>;
  if (!data) return <div className="p-8 text-center text-muted-foreground">Ma'lumot topilmadi</div>;

  const handlePrint = () => {
    const content = document.getElementById('receipt-print-detail');
    if (!content) return;
    const win = window.open('', '_blank', 'width=400,height=600');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Chek ${data.receiptNumber}</title>
      <style>* { box-sizing: border-box; margin: 0; padding: 0; } body { font-family: 'Courier New', monospace; font-size: 11px; }
      @media print { @page { margin: 5mm; size: 80mm auto; } }</style></head>
      <body>${content.innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 300);
  };

  return (
    <div className="space-y-4">
      <div id="receipt-print-detail" className="font-mono text-xs space-y-2 p-2">
        <div className="text-center space-y-1">
          <p className="font-bold text-base">{data.storeName || "MarketPro Do'kon"}</p>
          {data.storePhone && <p className="text-muted-foreground">{data.storePhone}</p>}
          {data.storeAddress && <p className="text-muted-foreground text-xs">{data.storeAddress}</p>}
        </div>
        <Separator />
        <div className="space-y-1 text-xs">
          <div className="flex justify-between"><span>Chek raqami:</span><span className="font-bold">{data.receiptNumber}</span></div>
          <div className="flex justify-between"><span>Sana:</span><span>{formatDate(data.createdAt)}</span></div>
          {data.sellerName && <div className="flex justify-between"><span>Sotuvchi:</span><span>{data.sellerName}</span></div>}
          {data.customerName && <div className="flex justify-between"><span>Mijoz:</span><span>{data.customerName}</span></div>}
          <div className="flex justify-between"><span>To'lov turi:</span><span>{paymentLabel(data.paymentType)}</span></div>
        </div>
        <Separator />
        <table className="w-full text-xs">
          <thead><tr className="border-b"><th className="text-left py-1">Tovar</th><th className="text-right">Soni</th><th className="text-right">Narx</th><th className="text-right">Jami</th></tr></thead>
          <tbody>
            {(data.items as any[])?.map((item: any, i: number) => (
              <tr key={i} className="border-b border-dashed">
                <td className="py-1 pr-2">{item.productName || item.name}</td>
                <td className="text-right">{item.quantity}</td>
                <td className="text-right">{formatMoney(item.unitPrice)}</td>
                <td className="text-right font-medium">{formatMoney(item.totalPrice ?? item.quantity * item.unitPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Separator />
        <div className="space-y-1 text-sm">
          {(data.discountAmount ?? 0) > 0 && <div className="flex justify-between text-green-600"><span>Chegirma:</span><span>-{formatMoney(data.discountAmount ?? 0)}</span></div>}
          <div className="flex justify-between font-bold text-base"><span>JAMI:</span><span>{formatMoney(data.totalAmount)}</span></div>
          {(data.cashAmount ?? 0) > 0 && <div className="flex justify-between text-xs text-muted-foreground"><span>Naqd:</span><span>{formatMoney(data.cashAmount ?? 0)}</span></div>}
          {(data.cardAmount ?? 0) > 0 && <div className="flex justify-between text-xs text-muted-foreground"><span>Karta:</span><span>{formatMoney(data.cardAmount ?? 0)}</span></div>}
          {(data.clickAmount ?? 0) > 0 && <div className="flex justify-between text-xs text-muted-foreground"><span>Click:</span><span>{formatMoney(data.clickAmount ?? 0)}</span></div>}
        </div>
        <div className="text-center text-xs text-muted-foreground pt-1 border-t">Xarid uchun rahmat!</div>
      </div>
      <div className="flex justify-end">
        <Button size="sm" onClick={handlePrint}><Printer className="w-4 h-4 mr-2" />Chop etish</Button>
      </div>
    </div>
  );
}

export default function Receipts() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [payType, setPayType] = useState('all');
  const [dateFrom, setDateFrom] = useState(monthStart());
  const [dateTo, setDateTo] = useState(today());
  const [showFilters, setShowFilters] = useState(false);
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());

  const activePayType = payType === 'all' ? '' : payType;

  const params = useMemo(() => ({
    ...(dateFrom ? { dateFrom } : {}),
    ...(dateTo ? { dateTo } : {}),
    ...(activePayType ? { paymentType: activePayType } : {}),
  }), [dateFrom, dateTo, activePayType]);

  const { data: receipts, isLoading } = useListReceipts(params);

  const filtered = useMemo(() => {
    if (!receipts) return [];
    if (!search.trim()) return receipts;
    const q = search.trim().toLowerCase();
    return receipts.filter((r: Receipt) =>
      r.receiptNumber?.toLowerCase().includes(q)
    );
  }, [receipts, search]);

  // Group by date (YYYY-MM-DD), sorted newest first
  const grouped = useMemo(() => {
    const map = new Map<string, Receipt[]>();
    for (const r of filtered) {
      const day = r.createdAt ? r.createdAt.slice(0, 10) : 'nomalum';
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(r);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const toggleDate = (dateKey: string) => {
    setCollapsedDates(prev => {
      const next = new Set(prev);
      if (next.has(dateKey)) next.delete(dateKey);
      else next.add(dateKey);
      return next;
    });
  };

  const totalAmount = filtered.reduce((s, r: Receipt) => s + (r.totalAmount || 0), 0);
  const hasFilters = search || payType !== 'all' || dateFrom !== monthStart() || dateTo !== today();

  const clearFilters = () => {
    setSearch('');
    setPayType('all');
    setDateFrom(monthStart());
    setDateTo(today());
  };

  const handleExport = () => {
    exportToExcel([{
      name: 'Cheklar',
      headers: ['Chek raqami', 'Jami summa', "To'lov turi", 'Sana'],
      rows: filtered.map((r: Receipt) => [
        r.receiptNumber,
        formatNum(r.totalAmount),
        paymentLabel(r.paymentType),
        formatDate(r.createdAt),
      ]),
      colWidths: [16, 16, 14, 20],
    }, {
      name: 'Umumiy',
      headers: ["Ko'rsatkich", 'Qiymat'],
      rows: [
        ["Jami cheklar soni", filtered.length],
        ["Jami summa (so'm)", formatNum(totalAmount)],
        ["Hisobot davri", `${dateFrom} — ${dateTo}`],
      ],
    }],
    `Cheklar_${dateFrom}_${dateTo}`);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Cheklar</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowFilters(v => !v)} className={showFilters ? 'border-primary text-primary' : ''}>
            <Filter className="w-4 h-4 mr-1.5" />
            Filter
            {hasFilters && <span className="ml-1.5 w-2 h-2 rounded-full bg-primary inline-block" />}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!filtered.length}>
            <Download className="w-4 h-4 mr-1.5" />
            Excel
          </Button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1"><Search className="w-3.5 h-3.5" />Chek raqami</Label>
                <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="CHK-000001..." className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">To'lov turi</Label>
                <Select value={payType} onValueChange={setPayType}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Barchasi" /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_TYPES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Boshlanish sanasi</Label>
                <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Tugash sanasi</Label>
                <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9" />
              </div>
            </div>
            {hasFilters && (
              <div className="mt-3 flex justify-end">
                <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground h-8">
                  <X className="w-3.5 h-3.5 mr-1" />Filterni tozalash
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {PAYMENT_TYPES.slice(1).map(pt => {
          const count = filtered.filter((r: Receipt) => r.paymentType === pt.value).length;
          const sum = filtered.filter((r: Receipt) => r.paymentType === pt.value).reduce((s, r: Receipt) => s + (r.totalAmount || 0), 0);
          if (!count) return null;
          return (
            <Card key={pt.value} className="cursor-pointer hover:border-primary/40" onClick={() => setPayType(payType === pt.value ? 'all' : pt.value)}>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground">{pt.label}</p>
                <p className="font-bold text-sm">{formatMoney(sum)}</p>
                <p className="text-xs text-muted-foreground">{count} ta</p>
              </CardContent>
            </Card>
          );
        }).filter(Boolean)}
      </div>

      {/* Grouped table */}
      <Card>
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileText className="w-4 h-4" />
            Jami: <span className="font-semibold text-foreground">{filtered.length}</span> ta chek —
            <span className="font-bold text-foreground">{formatMoney(totalAmount)}</span>
          </div>
          {grouped.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => {
                const allKeys = grouped.map(([k]) => k);
                const allCollapsed = allKeys.every(k => collapsedDates.has(k));
                setCollapsedDates(allCollapsed ? new Set() : new Set(allKeys));
              }}
            >
              {grouped.every(([k]) => collapsedDates.has(k)) ? "Barchasini ochish" : "Barchasini yopish"}
            </Button>
          )}
        </div>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">Yuklanmoqda...</div>
          ) : !grouped.length ? (
            <div className="h-24 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
              <FileText className="w-8 h-8 opacity-30" />
              {hasFilters ? "Filter bo'yicha chek topilmadi" : "Cheklar yo'q"}
            </div>
          ) : (
            grouped.map(([dateKey, dayReceipts]) => {
              const isCollapsed = collapsedDates.has(dateKey);
              const dayTotal = dayReceipts.reduce((s, r) => s + (r.totalAmount || 0), 0);
              const { label, badge } = formatGroupDate(dateKey);

              return (
                <div key={dateKey} className="border-b last:border-b-0">
                  {/* Date group header */}
                  <button
                    className="w-full flex items-center gap-3 px-4 py-2.5 bg-muted/40 hover:bg-muted/70 transition-colors text-left"
                    onClick={() => toggleDate(dateKey)}
                  >
                    {isCollapsed
                      ? <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    }
                    <Calendar className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="font-semibold text-sm">{label}</span>
                    {badge && (
                      <Badge variant="secondary" className="text-xs h-5 px-1.5">{badge}</Badge>
                    )}
                    <span className="ml-auto flex items-center gap-3 text-sm">
                      <span className="text-muted-foreground">{dayReceipts.length} ta chek</span>
                      <span className="font-bold text-foreground">{formatMoney(dayTotal)}</span>
                    </span>
                  </button>

                  {/* Receipts for this day */}
                  {!isCollapsed && (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/10">
                          <TableHead className="pl-12">Chek raqami</TableHead>
                          <TableHead>Jami summa</TableHead>
                          <TableHead>To'lov turi</TableHead>
                          <TableHead>Vaqt</TableHead>
                          <TableHead className="text-right">Ko'rish</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dayReceipts.map((r: Receipt) => (
                          <TableRow key={r.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setSelectedId(r.id)}>
                            <TableCell className="font-mono font-bold text-primary pl-12">{r.receiptNumber}</TableCell>
                            <TableCell className="font-medium">{formatMoney(r.totalAmount)}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={paymentColor(r.paymentType)}>{paymentLabel(r.paymentType)}</Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {r.createdAt ? new Date(r.createdAt).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) : ''}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); setSelectedId(r.id); }}>
                                <Eye className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Dialog open={selectedId !== null} onOpenChange={() => setSelectedId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Chek</DialogTitle>
            <DialogDescription className="sr-only">Chek tafsilotlari</DialogDescription>
          </DialogHeader>
          {selectedId !== null && <ReceiptDetail receiptId={selectedId} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
