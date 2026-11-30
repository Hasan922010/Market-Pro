import React, { useState, useMemo } from 'react';
import { useListDebts, usePayDebt, Debt, getListDebtsQueryKey, PayDebtBodyPaymentMethod } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatMoney, formatDate } from '@/lib/utils';
import { MoneyInput } from '@/components/MoneyInput';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Wallet, AlertCircle, Calendar, ChevronDown, ChevronRight, Filter, X, Download } from 'lucide-react';
import { exportToExcel } from '@/lib/excel';

const PAYMENT_METHODS = [
  { value: 'naqd', label: 'Naqd pul' },
  { value: 'karta', label: 'Karta' },
  { value: 'click', label: 'Click' },
];

function today() { return new Date().toISOString().slice(0, 10); }
function monthStart() { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); }

function formatGroupDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const diff = Math.round((t.getTime() - d.getTime()) / 86400000);
  const weekdays = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const months = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const label = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} — ${weekdays[d.getDay()]}`;
  if (diff === 0) return { label, badge: 'Bugun' };
  if (diff === 1) return { label, badge: 'Kecha' };
  return { label, badge: null };
}

export default function Debts() {
  const [payDialog, setPayDialog] = useState<Debt | null>(null);
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('naqd');
  const [dateFrom, setDateFrom] = useState(monthStart());
  const [dateTo, setDateTo] = useState(today());
  const [statusFilter, setStatusFilter] = useState('active');
  const [showFilters, setShowFilters] = useState(false);
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());

  const params: any = {};
  if (dateFrom) params.dateFrom = dateFrom;
  if (dateTo) params.dateTo = dateTo;

  const { data: debts, isLoading } = useListDebts(params);
  const payDebt = usePayDebt();
  const qc = useQueryClient();

  const statusColor = (s: string) => {
    if (s === 'paid') return 'bg-green-100 text-green-800 border-green-200';
    if (s === 'overdue') return 'bg-red-100 text-red-800 border-red-200';
    return 'bg-yellow-100 text-yellow-800 border-yellow-200';
  };
  const statusLabel = (s: string) => {
    if (s === 'paid') return "To'langan";
    if (s === 'overdue') return "Muddati o'tgan";
    return 'Faol';
  };

  const openPay = (d: Debt) => {
    setPayDialog(d);
    setAmount(d.remainingAmount || 0);
    setPaymentMethod('naqd');
  };

  const handlePay = async () => {
    if (!payDialog) return;
    if (!amount || amount <= 0) { toast({ title: 'Xato', description: 'Summa kiriting', variant: 'destructive' }); return; }
    try {
      await payDebt.mutateAsync({ id: payDialog.id, data: { amount, paymentMethod: paymentMethod as PayDebtBodyPaymentMethod } });
      qc.invalidateQueries({ queryKey: getListDebtsQueryKey(params) });
      toast({ title: 'Muvaffaqiyatli', description: `Qarz to'landi (${PAYMENT_METHODS.find(m => m.value === paymentMethod)?.label})` });
      setPayDialog(null);
      setAmount(0);
    } catch {
      toast({ title: 'Xato', description: 'Xatolik yuz berdi', variant: 'destructive' });
    }
  };

  const hasFilters = statusFilter !== 'active' || dateFrom !== monthStart() || dateTo !== today();
  const clearFilters = () => { setDateFrom(monthStart()); setDateTo(today()); setStatusFilter('active'); };

  // Filter by status client-side
  const filtered = useMemo(() => {
    if (!debts) return [];
    if (statusFilter === 'all') return debts;
    if (statusFilter === 'active') return debts.filter(d => d.status !== 'paid');
    return debts.filter(d => d.status === statusFilter);
  }, [debts, statusFilter]);

  // Group by date (createdAt)
  const grouped = useMemo(() => {
    const map = new Map<string, Debt[]>();
    for (const d of filtered) {
      const day = d.createdAt ? d.createdAt.slice(0, 10) : 'nomalum';
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(d);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const toggleDate = (key: string) => {
    setCollapsedDates(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const activeDebts = filtered.filter(d => d.status !== 'paid');
  const total = activeDebts.reduce((s, d) => s + (d.remainingAmount || 0), 0);
  const overdue = activeDebts.filter(d => d.status === 'overdue').length;

  const handleExport = () => {
    if (!filtered.length) return;
    exportToExcel([{
      name: 'Qarzlar',
      headers: ['#', 'Mijoz', 'Jami qarz', "Qoldiq (so'm)", 'Status', 'Sana'],
      rows: filtered.map((d, i) => [
        i + 1, d.customerName || '', Math.round(d.totalAmount || 0),
        Math.round(d.remainingAmount || 0),
        d.status === 'paid' ? "To'langan" : d.status === 'overdue' ? "Muddati o'tgan" : 'Faol',
        d.createdAt ? d.createdAt.slice(0, 10) : '',
      ]),
      colWidths: [4, 22, 16, 16, 16, 12],
    }], `Qarzlar_${dateFrom}_${dateTo}`);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Qarzlar</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowFilters(v => !v)} className={showFilters ? 'border-primary text-primary' : ''}>
            <Filter className="w-4 h-4 mr-1.5" />Filter
            {hasFilters && <span className="ml-1.5 w-2 h-2 rounded-full bg-primary inline-block" />}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!filtered.length}>
            <Download className="w-4 h-4 mr-1.5" />Excel
          </Button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Boshlanish sanasi</Label>
                <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Tugash sanasi</Label>
                <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Faollar</SelectItem>
                    <SelectItem value="all">Barchasi</SelectItem>
                    <SelectItem value="paid">To'langanlar</SelectItem>
                    <SelectItem value="overdue">Muddati o'tgan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 gap-1 w-full">
                  <X className="w-3.5 h-3.5" />Tozalash
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-red-100 rounded-full"><AlertCircle className="w-6 h-6 text-red-600" /></div>
          <div><p className="text-sm text-muted-foreground">Jami qarz</p><p className="text-2xl font-bold text-red-600">{formatMoney(total)}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-yellow-100 rounded-full"><Wallet className="w-6 h-6 text-yellow-600" /></div>
          <div><p className="text-sm text-muted-foreground">Muddati o'tgan</p><p className="text-2xl font-bold text-yellow-600">{overdue} ta</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-blue-100 rounded-full"><Wallet className="w-6 h-6 text-blue-600" /></div>
          <div><p className="text-sm text-muted-foreground">Jami qarzdorlar</p><p className="text-2xl font-bold">{activeDebts.length} ta</p></div>
        </CardContent></Card>
      </div>

      {/* Grouped table */}
      <Card>
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Wallet className="w-4 h-4" />
            Jami: <span className="font-semibold text-foreground">{filtered.length}</span> ta qarz —
            <span className="font-bold text-red-600">{formatMoney(total)}</span>
          </div>
          {grouped.length > 1 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground" onClick={() => {
              const allKeys = grouped.map(([k]) => k);
              const allCollapsed = allKeys.every(k => collapsedDates.has(k));
              setCollapsedDates(allCollapsed ? new Set() : new Set(allKeys));
            }}>
              {grouped.every(([k]) => collapsedDates.has(k)) ? 'Barchasini ochish' : 'Barchasini yopish'}
            </Button>
          )}
        </div>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">Yuklanmoqda...</div>
          ) : !grouped.length ? (
            <div className="h-24 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
              <Wallet className="w-8 h-8 opacity-30" />
              Qarzlar yo'q
            </div>
          ) : grouped.map(([dateKey, dayDebts]) => {
            const isCollapsed = collapsedDates.has(dateKey);
            const dayTotal = dayDebts.reduce((s, d) => s + (d.remainingAmount || 0), 0);
            const { label, badge } = formatGroupDate(dateKey);
            return (
              <div key={dateKey} className="border-b last:border-b-0">
                <button
                  className="w-full flex items-center gap-3 px-4 py-2.5 bg-muted/40 hover:bg-muted/70 transition-colors text-left"
                  onClick={() => toggleDate(dateKey)}
                >
                  {isCollapsed ? <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                  <Calendar className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="font-semibold text-sm">{label}</span>
                  {badge && <Badge variant="secondary" className="text-xs h-5 px-1.5">{badge}</Badge>}
                  <span className="ml-auto flex items-center gap-3 text-sm">
                    <span className="text-muted-foreground">{dayDebts.length} ta</span>
                    <span className="font-bold text-red-600">{formatMoney(dayTotal)}</span>
                  </span>
                </button>

                {!isCollapsed && (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/10">
                        <TableHead className="pl-12">Mijoz</TableHead>
                        <TableHead>Chek raqami</TableHead>
                        <TableHead>Jami summa</TableHead>
                        <TableHead>To'langan</TableHead>
                        <TableHead>Qolgan</TableHead>
                        <TableHead>Muddat</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Amal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dayDebts.map((d: Debt) => (
                        <TableRow key={d.id}>
                          <TableCell className="font-medium pl-12">{d.customerName}</TableCell>
                          <TableCell className="font-mono text-xs">{d.receiptNumber}</TableCell>
                          <TableCell>{formatMoney(d.totalAmount)}</TableCell>
                          <TableCell className="text-green-600">{formatMoney(d.paidAmount)}</TableCell>
                          <TableCell className="font-bold text-red-600">{formatMoney(d.remainingAmount)}</TableCell>
                          <TableCell>{d.dueDate ? formatDate(d.dueDate) : '-'}</TableCell>
                          <TableCell><Badge variant="outline" className={statusColor(d.status)}>{statusLabel(d.status)}</Badge></TableCell>
                          <TableCell className="text-right">
                            {d.status !== 'paid' && (
                              <Button size="sm" onClick={() => openPay(d)}>To'lash</Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Dialog open={!!payDialog} onOpenChange={(o) => { if (!o) { setPayDialog(null); setAmount(0); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Qarz to'lash</DialogTitle>
            <DialogDescription className="sr-only">To'lov ma'lumotlarini kiriting</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 bg-muted/40 rounded-lg space-y-1">
              <p className="text-sm text-muted-foreground">Mijoz: <span className="font-medium text-foreground">{payDialog?.customerName}</span></p>
              <p className="text-sm text-muted-foreground">Chek: <span className="font-mono text-xs">{payDialog?.receiptNumber}</span></p>
              <p className="text-sm text-muted-foreground">Qolgan qarz: <span className="font-bold text-red-600">{formatMoney(payDialog?.remainingAmount)}</span></p>
            </div>
            <div className="space-y-1.5">
              <Label>To'lov usuli</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>To'lov summasi</Label>
              <MoneyInput value={amount} onChange={v => setAmount(v)} placeholder="Summani kiriting" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => setAmount(payDialog?.remainingAmount || 0)}>To'liq to'lash</Button>
              <Button variant="outline" size="sm" className="flex-1" onClick={() => setAmount(Math.round((payDialog?.remainingAmount || 0) / 2))}>Yarmini to'lash</Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialog(null)}>Bekor</Button>
            <Button onClick={handlePay} disabled={payDebt.isPending}>
              {payDebt.isPending ? 'Saqlanmoqda...' : "To'lash"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
