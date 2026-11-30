import React, { useState, useMemo } from 'react';
import {
  useListExpenses, useCreateExpense, useUpdateExpense, useDeleteExpense,
  Expense, CreateExpenseBody, getListExpensesQueryKey
} from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatMoney, formatDate } from '@/lib/utils';
import { MoneyInput } from '@/components/MoneyInput';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Plus, Edit, Trash, Receipt, Calendar, ChevronDown, ChevronRight, Filter, X, Download } from 'lucide-react';
import { exportToExcel } from '@/lib/excel';

const CATEGORIES = ['Ish haqi', 'Ijara', 'Kommunal', 'Transport', 'Reklama', 'Jihozlar', 'Boshqa'];
const CAT_COLORS: Record<string, string> = {
  'Ish haqi': 'bg-blue-100 text-blue-800',
  'Ijara': 'bg-purple-100 text-purple-800',
  'Kommunal': 'bg-yellow-100 text-yellow-800',
  'Transport': 'bg-green-100 text-green-800',
  'Reklama': 'bg-pink-100 text-pink-800',
  'Jihozlar': 'bg-orange-100 text-orange-800',
  'Boshqa': 'bg-gray-100 text-gray-800',
};

const emptyForm = (): CreateExpenseBody => ({ name: '', amount: 0, category: 'Boshqa', note: '' });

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

export default function Expenses() {
  const [dialog, setDialog] = useState<{ open: boolean; editing: Expense | null }>({ open: false, editing: null });
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [form, setForm] = useState<CreateExpenseBody>(emptyForm());
  const [filterFrom, setFilterFrom] = useState(monthStart());
  const [filterTo, setFilterTo] = useState(today());
  const [filterCategory, setFilterCategory] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());

  const filterParams: any = {};
  if (filterFrom) filterParams.dateFrom = filterFrom;
  if (filterTo) filterParams.dateTo = filterTo;
  if (filterCategory !== 'all') filterParams.category = filterCategory;

  const { data: expenses, isLoading } = useListExpenses(filterParams);
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const remove = useDeleteExpense();
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: getListExpensesQueryKey({}) });

  const openCreate = () => { setForm(emptyForm()); setDialog({ open: true, editing: null }); };
  const openEdit = (e: Expense) => {
    setForm({ name: e.name, amount: e.amount, category: e.category || 'Boshqa', note: e.note || '' });
    setDialog({ open: true, editing: e });
  };

  const handleSave = async () => {
    if (!form.name || !form.amount) { toast({ title: 'Xato', description: "Majburiy maydonlarni to'ldiring", variant: 'destructive' }); return; }
    try {
      if (dialog.editing) {
        await update.mutateAsync({ id: dialog.editing.id, data: form });
        toast({ title: 'Yangilandi' });
      } else {
        await create.mutateAsync({ data: form });
        toast({ title: "Qo'shildi" });
      }
      invalidate();
      setDialog({ open: false, editing: null });
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync({ id: deleteTarget.id });
      invalidate();
      toast({ title: "O'chirildi" });
      setDeleteTarget(null);
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const total = expenses?.reduce((s, e) => s + (e.amount || 0), 0) ?? 0;
  const hasFilters = filterCategory !== 'all' || filterFrom !== monthStart() || filterTo !== today();

  const handleExport = () => {
    if (!expenses?.length) return;
    exportToExcel([{
      name: 'Xarajatlar',
      headers: ['#', 'Nomi', 'Kategoriya', "Summa (so'm)", 'Izoh', 'Sana'],
      rows: expenses.map((e, i) => [i + 1, e.name, e.category || '', Math.round(e.amount || 0), e.note || '', e.createdAt ? e.createdAt.slice(0, 10) : '']),
      colWidths: [4, 24, 14, 16, 22, 12],
    }], `Xarajatlar_${filterFrom}_${filterTo}`);
  };

  const clearFilters = () => {
    setFilterFrom(monthStart());
    setFilterTo(today());
    setFilterCategory('all');
  };

  // Group by date
  const grouped = useMemo(() => {
    if (!expenses) return [];
    const map = new Map<string, Expense[]>();
    for (const e of expenses) {
      const day = e.createdAt ? e.createdAt.slice(0, 10) : 'nomalum';
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(e);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [expenses]);

  const toggleDate = (key: string) => {
    setCollapsedDates(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Xarajatlar</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowFilters(v => !v)} className={showFilters ? 'border-primary text-primary' : ''}>
            <Filter className="w-4 h-4 mr-1.5" />Filter
            {hasFilters && <span className="ml-1.5 w-2 h-2 rounded-full bg-primary inline-block" />}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!expenses?.length}>
            <Download className="w-4 h-4 mr-1.5" />Excel
          </Button>
          <Button onClick={openCreate} data-testid="btn-add-expense"><Plus className="w-4 h-4 mr-2" />Xarajat qo'shish</Button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Boshlanish sanasi</Label>
                <Input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Tugash sanasi</Label>
                <Input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Kategoriya</Label>
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Barchasi" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barchasi</SelectItem>
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-orange-100 rounded-full"><Receipt className="w-6 h-6 text-orange-600" /></div>
          <div><p className="text-sm text-muted-foreground">Filtrlangan xarajatlar</p><p className="text-2xl font-bold">{formatMoney(total)}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-blue-100 rounded-full"><Receipt className="w-6 h-6 text-blue-600" /></div>
          <div><p className="text-sm text-muted-foreground">Yozuvlar soni</p><p className="text-2xl font-bold">{expenses?.length ?? 0} ta</p></div>
        </CardContent></Card>
      </div>

      {/* Grouped table */}
      <Card>
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Receipt className="w-4 h-4" />
            Jami: <span className="font-semibold text-foreground">{expenses?.length ?? 0}</span> ta —
            <span className="font-bold text-foreground">{formatMoney(total)}</span>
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
              <Receipt className="w-8 h-8 opacity-30" />
              Xarajatlar yo'q
            </div>
          ) : grouped.map(([dateKey, dayExpenses]) => {
            const isCollapsed = collapsedDates.has(dateKey);
            const dayTotal = dayExpenses.reduce((s, e) => s + (e.amount || 0), 0);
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
                    <span className="text-muted-foreground">{dayExpenses.length} ta</span>
                    <span className="font-bold text-foreground">{formatMoney(dayTotal)}</span>
                  </span>
                </button>

                {!isCollapsed && (
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/10">
                        <TableHead className="pl-12">Nomi</TableHead>
                        <TableHead>Kategoriya</TableHead>
                        <TableHead>Summa</TableHead>
                        <TableHead>Izoh</TableHead>
                        <TableHead>Vaqt</TableHead>
                        <TableHead className="text-right">Amallar</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dayExpenses.map((e: Expense) => (
                        <TableRow key={e.id}>
                          <TableCell className="font-medium pl-12">{e.name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={CAT_COLORS[e.category || 'Boshqa'] || CAT_COLORS['Boshqa']}>
                              {e.category || '-'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold">{formatMoney(e.amount)}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">{e.note || '-'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {e.createdAt ? new Date(e.createdAt).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) : '-'}
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button variant="ghost" size="icon" onClick={() => openEdit(e)}><Edit className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => setDeleteTarget(e)}>
                              <Trash className="w-4 h-4" />
                            </Button>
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

      <Dialog open={dialog.open} onOpenChange={(o) => !o && setDialog({ open: false, editing: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog.editing ? 'Xarajatni tahrirlash' : 'Yangi xarajat'}</DialogTitle>
            <DialogDescription className="sr-only">Xarajat ma'lumotlarini kiriting</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nomi *</Label>
              <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Xarajat nomi" />
            </div>
            <div className="space-y-1.5">
              <Label>Kategoriya</Label>
              <Select value={form.category} onValueChange={v => setForm(p => ({ ...p, category: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Summa *</Label>
              <MoneyInput value={form.amount} onChange={v => setForm(p => ({ ...p, amount: v }))} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <Label>Izoh</Label>
              <Input value={form.note || ''} onChange={e => setForm(p => ({ ...p, note: e.target.value }))} placeholder="Qo'shimcha ma'lumot" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, editing: null })}>Bekor</Button>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending}>Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xarajatni o'chirish</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleteTarget?.name}</strong> ({formatMoney(deleteTarget?.amount)}) xarajatini o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">O'chirish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
