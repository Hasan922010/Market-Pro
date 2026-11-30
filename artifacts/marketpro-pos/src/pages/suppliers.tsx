import React, { useState } from 'react';
import {
  useListSuppliers, useCreateSupplier, useUpdateSupplier, useDeleteSupplier,
  useListSupplierDebts, usePaySupplierDebt,
  useGetSupplierPayments, useCreateSupplierPayment,
  Supplier, CreateSupplierBody, SupplierDebt,
  getListSuppliersQueryKey, getListSupplierDebtsQueryKey, getGetSupplierPaymentsQueryKey
} from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatMoney, formatDate } from '@/lib/utils';
import { MoneyInput } from '@/components/MoneyInput';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Plus, Edit, Trash, Search, Truck, Wallet, AlertCircle, ArrowDownCircle, ArrowUpCircle, Receipt, History } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const emptyForm = (): CreateSupplierBody => ({ name: '', phone: '', address: '' });

const statusColor = (s: string) => ({
  active: 'bg-orange-100 text-orange-800 border-orange-200',
  paid: 'bg-green-100 text-green-800 border-green-200',
  overdue: 'bg-red-100 text-red-800 border-red-200',
}[s] ?? '');
const statusLabel = (s: string) => ({ active: 'Aktiv', paid: "To'langan", overdue: "Muddati o'tgan" }[s] ?? s);

const payMethodLabel = (m: string | null | undefined) => ({ naqd: 'Naqd', karta: 'Karta', click: 'Click/Payme' }[m ?? ''] ?? m ?? '-');

export default function Suppliers() {
  const { user } = useAuth();
  const canDelete = user?.role === 'admin' || user?.role === 'director';

  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<{ open: boolean; editing: Supplier | null }>({ open: false, editing: null });
  const [form, setForm] = useState<CreateSupplierBody>(emptyForm());
  const [debtSheet, setDebtSheet] = useState<Supplier | null>(null);
  const [debtSheetTab, setDebtSheetTab] = useState<'debts' | 'history'>('debts');
  const [payDialog, setPayDialog] = useState<SupplierDebt | null>(null);
  const [payForm, setPayForm] = useState<{ amount: number; method: string; note: string }>({ amount: 0, method: 'naqd', note: '' });
  const [directPayDialog, setDirectPayDialog] = useState(false);
  const [directPayForm, setDirectPayForm] = useState<{ amount: number; method: string; note: string }>({ amount: 0, method: 'naqd', note: '' });

  const { data: suppliers, isLoading } = useListSuppliers();
  const { data: debts } = useListSupplierDebts(debtSheet?.id ?? 0, {
    query: { enabled: !!debtSheet, queryKey: getListSupplierDebtsQueryKey(debtSheet?.id ?? 0) }
  });
  const { data: paymentHistory } = useGetSupplierPayments(debtSheet?.id ?? 0, {
    query: { enabled: !!debtSheet, queryKey: getGetSupplierPaymentsQueryKey(debtSheet?.id ?? 0) }
  });
  const create = useCreateSupplier();
  const update = useUpdateSupplier();
  const remove = useDeleteSupplier();
  const payDebt = usePaySupplierDebt();
  const createPayment = useCreateSupplierPayment();
  const qc = useQueryClient();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
    if (debtSheet) {
      qc.invalidateQueries({ queryKey: getListSupplierDebtsQueryKey(debtSheet.id) });
      qc.invalidateQueries({ queryKey: getGetSupplierPaymentsQueryKey(debtSheet.id) });
    }
  };
  const filtered = suppliers?.filter(s => !search || s.name.toLowerCase().includes(search.toLowerCase()) || (s.phone && s.phone.includes(search))) ?? [];

  const openCreate = () => { setForm(emptyForm()); setDialog({ open: true, editing: null }); };
  const openEdit = (s: Supplier) => {
    setForm({ name: s.name, phone: s.phone || '', address: s.address || '' });
    setDialog({ open: true, editing: s });
  };

  const handleSave = async () => {
    if (!form.name) { toast({ title: 'Xato', description: 'Nomi majburiy', variant: 'destructive' }); return; }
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

  const handleDelete = async (id: number) => {
    if (!confirm("Yetkazuvchini o'chirish?")) return;
    try { await remove.mutateAsync({ id }); invalidate(); toast({ title: "O'chirildi" }); }
    catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const handlePay = async () => {
    if (!payDialog || !payForm.amount) {
      toast({ title: 'Xato', description: "To'lov miqdorini kiriting", variant: 'destructive' }); return;
    }
    try {
      await payDebt.mutateAsync({
        id: payDialog.id,
        data: { amount: payForm.amount, paymentMethod: payForm.method as any, note: payForm.note || undefined }
      });
      toast({ title: "To'lov amalga oshirildi", description: `${formatMoney(payForm.amount)} to'landi` });
      setPayDialog(null);
      setPayForm({ amount: 0, method: 'naqd', note: '' });
      invalidate();
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const handleDirectPay = async () => {
    if (!debtSheet || !directPayForm.amount) {
      toast({ title: 'Xato', description: "To'lov miqdorini kiriting", variant: 'destructive' }); return;
    }
    try {
      await createPayment.mutateAsync({
        id: debtSheet.id,
        data: { amount: directPayForm.amount, paymentMethod: directPayForm.method as any, note: directPayForm.note || undefined }
      });
      toast({ title: "To'lov amalga oshirildi", description: `${formatMoney(directPayForm.amount)} to'landi` });
      setDirectPayDialog(false);
      setDirectPayForm({ amount: 0, method: 'naqd', note: '' });
      invalidate();
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const activeDebts = debts?.filter(d => d.status !== 'paid') ?? [];
  const summary = paymentHistory?.summary;

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Yetkazuvchilar</h1>
        <Button onClick={openCreate} data-testid="btn-add-supplier"><Plus className="w-4 h-4 mr-2" />Yetkazuvchi qo'shish</Button>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Ism yoki telefon..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nomi</TableHead>
                <TableHead>Telefon</TableHead>
                <TableHead>Manzil</TableHead>
                <TableHead>Qarzdorlik</TableHead>
                <TableHead>Ro'yxatga olingan</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">Yuklanmoqda...</TableCell></TableRow>
              ) : !filtered.length ? (
                <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  <Truck className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  {search ? 'Topilmadi' : "Yetkazuvchilar yo'q"}
                </TableCell></TableRow>
              ) : filtered.map((s: Supplier) => (
                <TableRow key={s.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setDebtSheet(s)}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell>{s.phone || '-'}</TableCell>
                  <TableCell>{s.address || '-'}</TableCell>
                  <TableCell>
                    {s.balance && s.balance > 0 ? (
                      <span className="flex items-center gap-1 text-red-600 font-semibold">
                        <AlertCircle className="w-3.5 h-3.5" />{formatMoney(s.balance)}
                      </span>
                    ) : <span className="text-green-600 font-medium">Qarz yo'q</span>}
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(s.createdAt)}</TableCell>
                  <TableCell className="text-right space-x-1" onClick={e => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" title="Pul harakati tarixi" onClick={() => { setDebtSheet(s); setDebtSheetTab('history'); }}>
                      <History className="w-4 h-4 text-blue-600" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Hisob-kitob" onClick={() => { setDebtSheet(s); setDebtSheetTab('debts'); }}>
                      <Wallet className="w-4 h-4 text-orange-500" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(s)}><Edit className="w-4 h-4" /></Button>
                    {canDelete && <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => handleDelete(s.id)}><Trash className="w-4 h-4" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Supplier dialog */}
      <Dialog open={dialog.open} onOpenChange={(o) => !o && setDialog({ open: false, editing: null })}>
        <DialogContent>
          <DialogHeader><DialogTitle>{dialog.editing ? 'Yetkazuvchini tahrirlash' : 'Yangi yetkazuvchi'}</DialogTitle><DialogDescription className="sr-only">Yetkazuvchi ma'lumotlarini kiriting</DialogDescription></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5"><Label>Nomi *</Label><Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Kompaniya nomi" /></div>
            <div className="space-y-1.5"><Label>Telefon</Label><Input value={form.phone || ''} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+998 xx xxx xx xx" /></div>
            <div className="space-y-1.5"><Label>Manzil</Label><Input value={form.address || ''} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} placeholder="Shahar, ko'cha, uy" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, editing: null })}>Bekor</Button>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending}>Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hisob-kitob side panel */}
      <Sheet open={!!debtSheet} onOpenChange={(o) => { if (!o) { setDebtSheet(null); setDebtSheetTab('debts'); } }}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Truck className="w-5 h-5" />{debtSheet?.name}
            </SheetTitle>
            <SheetDescription>
              {debtSheet?.balance && debtSheet.balance > 0
                ? <span className="text-red-600 font-medium">Jami qarz: {formatMoney(debtSheet.balance)}</span>
                : <span className="text-green-600">Qarz yo'q</span>}
            </SheetDescription>
          </SheetHeader>

          {/* Summary cards */}
          {summary && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="p-3">
                  <p className="text-xs text-blue-600 font-medium">Jami kelgan tovar</p>
                  <p className="text-base font-bold text-blue-800">{formatMoney(summary.totalReceived)}</p>
                  <p className="text-xs text-blue-500">{summary.shipmentsCount} ta kirim</p>
                </CardContent>
              </Card>
              <Card className="bg-green-50 border-green-200">
                <CardContent className="p-3">
                  <p className="text-xs text-green-600 font-medium">Jami to'langan</p>
                  <p className="text-base font-bold text-green-800">{formatMoney(summary.totalPaid)}</p>
                </CardContent>
              </Card>
              <Card className={`${(debtSheet?.balance ?? 0) > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50'}`}>
                <CardContent className="p-3">
                  <p className="text-xs text-muted-foreground font-medium">Qoldiq qarz</p>
                  <p className={`text-base font-bold ${(debtSheet?.balance ?? 0) > 0 ? 'text-red-700' : 'text-green-700'}`}>
                    {formatMoney(debtSheet?.balance ?? 0)}
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <Button size="sm" onClick={() => { setDirectPayForm({ amount: 0, method: 'naqd', note: '' }); setDirectPayDialog(true); }}>
              <ArrowUpCircle className="w-4 h-4 mr-1.5" />To'lov qilish
            </Button>
          </div>

          <Tabs value={debtSheetTab} onValueChange={v => setDebtSheetTab(v as 'debts' | 'history')} className="mt-4">
            <TabsList className="w-full">
              <TabsTrigger value="debts" className="flex-1">
                Qarzlar {activeDebts.length > 0 && <Badge className="ml-1.5 bg-orange-500 text-white text-[10px]">{activeDebts.length}</Badge>}
              </TabsTrigger>
              <TabsTrigger value="history" className="flex-1">
                To'lovlar tarixi {paymentHistory?.payments.length ? <Badge className="ml-1.5 bg-blue-500 text-white text-[10px]">{paymentHistory.payments.length}</Badge> : null}
              </TabsTrigger>
            </TabsList>

            {/* Debts tab */}
            <TabsContent value="debts">
              <div className="space-y-3 mt-3">
                {!debts?.length ? (
                  <div className="text-center py-10 text-muted-foreground">
                    <Wallet className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p>Bu yetkazuvchiga hech qanday qarz yo'q</p>
                    <p className="text-xs mt-1">Tovar kirim qilganda "Qarzga olish" ni yoqing</p>
                  </div>
                ) : debts.map((d: SupplierDebt) => (
                  <Card key={d.id} className={d.status === 'paid' ? 'opacity-60' : ''}>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={statusColor(d.status)}>{statusLabel(d.status)}</Badge>
                            {d.productName && <span className="text-sm font-medium">{d.productName}</span>}
                          </div>
                          <p className="text-xs text-muted-foreground">{formatDate(d.createdAt)}</p>
                          {d.note && <p className="text-xs text-muted-foreground">{d.note}</p>}
                          {d.dueDate && <p className="text-xs text-orange-600">Muddati: {new Date(d.dueDate).toLocaleDateString('uz-UZ')}</p>}
                        </div>
                        <div className="text-right space-y-1">
                          <p className="text-sm text-muted-foreground">Jami: {formatMoney(d.totalAmount)}</p>
                          <p className="text-sm text-green-600">To'landi: {formatMoney(d.paidAmount)}</p>
                          <p className="font-bold text-red-600">{formatMoney(d.remainingAmount)}</p>
                        </div>
                      </div>
                      {d.status !== 'paid' && (
                        <Button
                          className="w-full mt-3"
                          size="sm"
                          variant="outline"
                          onClick={() => { setPayDialog(d); setPayForm({ amount: d.remainingAmount, method: 'naqd', note: '' }); }}
                        >
                          <Wallet className="w-3.5 h-3.5 mr-1.5" />To'lash
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* Payment history tab */}
            <TabsContent value="history">
              <div className="mt-3">
                {!paymentHistory?.payments.length ? (
                  <div className="text-center py-10 text-muted-foreground">
                    <Receipt className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p>To'lovlar tarixi bo'sh</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {paymentHistory.payments.map(p => (
                      <div key={p.id} className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className={`p-1.5 rounded-full ${p.type === "to'lov" ? 'bg-green-100' : 'bg-blue-100'}`}>
                            <ArrowUpCircle className={`w-4 h-4 ${p.type === "to'lov" ? 'text-green-600' : 'text-blue-600'}`} />
                          </div>
                          <div>
                            <p className="text-sm font-medium">
                              {p.type === "to'lov" ? "To'lov" : "Qarz to'lovi"}
                              {p.productName && <span className="text-muted-foreground ml-1">— {p.productName}</span>}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {payMethodLabel(p.paymentMethod)} · {formatDate(p.createdAt)}
                            </p>
                            {p.note && <p className="text-xs text-muted-foreground italic">{p.note}</p>}
                          </div>
                        </div>
                        <span className="font-bold text-green-600">+{formatMoney(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>

      {/* Qarzni to'lash dialogi */}
      <Dialog open={!!payDialog} onOpenChange={(o) => !o && setPayDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Qarzni to'lash</DialogTitle>
            <DialogDescription>
              {payDialog?.productName && <span>Tovar: <strong>{payDialog.productName}</strong> — </span>}
              Qoldiq: <strong className="text-red-600">{formatMoney(payDialog?.remainingAmount)}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>To'lov miqdori *</Label>
              <MoneyInput value={payForm.amount} onChange={v => setPayForm(p => ({ ...p, amount: v }))} placeholder="0" />
              {payForm.amount > 0 && <p className="text-sm text-muted-foreground">{formatMoney(payForm.amount)}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>To'lov usuli</Label>
              <Select value={payForm.method} onValueChange={v => setPayForm(p => ({ ...p, method: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="naqd">Naqd pul</SelectItem>
                  <SelectItem value="karta">Bank kartasi</SelectItem>
                  <SelectItem value="click">Click/Payme</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Izoh</Label>
              <Input value={payForm.note} onChange={e => setPayForm(p => ({ ...p, note: e.target.value }))} placeholder="Ixtiyoriy" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialog(null)}>Bekor</Button>
            <Button onClick={handlePay} disabled={payDebt.isPending}>
              {payDebt.isPending ? 'Saqlanmoqda...' : `${formatMoney(payForm.amount)} to'lash`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* To'g'ridan-to'g'ri to'lov dialogi */}
      <Dialog open={directPayDialog} onOpenChange={o => !o && setDirectPayDialog(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>To'lov qilish</DialogTitle>
            <DialogDescription>
              {debtSheet?.name} ga to'lov yozing
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>To'lov miqdori *</Label>
              <MoneyInput value={directPayForm.amount} onChange={v => setDirectPayForm(p => ({ ...p, amount: v }))} placeholder="0" />
              {directPayForm.amount > 0 && <p className="text-sm text-muted-foreground">{formatMoney(directPayForm.amount)}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>To'lov usuli</Label>
              <Select value={directPayForm.method} onValueChange={v => setDirectPayForm(p => ({ ...p, method: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="naqd">Naqd pul</SelectItem>
                  <SelectItem value="karta">Bank kartasi</SelectItem>
                  <SelectItem value="click">Click/Payme</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Izoh</Label>
              <Input value={directPayForm.note} onChange={e => setDirectPayForm(p => ({ ...p, note: e.target.value }))} placeholder="Ixtiyoriy" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDirectPayDialog(false)}>Bekor</Button>
            <Button onClick={handleDirectPay} disabled={createPayment.isPending}>
              {createPayment.isPending ? 'Saqlanmoqda...' : `${formatMoney(directPayForm.amount)} to'lash`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
