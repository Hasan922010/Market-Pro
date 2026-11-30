import React, { useState } from 'react';
import {
  useListCustomers, useCreateCustomer, useUpdateCustomer, useDeleteCustomer, useGetCustomerPurchaseHistory,
  Customer, Sale, CreateCustomerBody, getListCustomersQueryKey, getGetCustomerPurchaseHistoryQueryKey
} from '@workspace/api-client-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { formatMoney, formatDate } from '@/lib/utils';
import { MoneyInput } from '@/components/MoneyInput';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Search, Plus, Edit, Users, History, Download, Gift, Trash } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { exportToExcel } from '@/lib/excel';

const emptyForm = (): CreateCustomerBody & { discountPercent?: number } => ({ name: '', phone: '', address: '', discountPercent: 0 });

const PAY_LABEL: Record<string, string> = {
  naqd: 'Naqd', karta: 'Karta', click: 'Click', qarz: 'Qarz', aralash: 'Aralash',
};
const PAY_COLOR: Record<string, string> = {
  naqd: 'bg-green-100 text-green-800',
  karta: 'bg-blue-100 text-blue-800',
  click: 'bg-purple-100 text-purple-800',
  qarz: 'bg-red-100 text-red-800',
  aralash: 'bg-orange-100 text-orange-800',
};

export default function Customers() {
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<{ open: boolean; editing: Customer | null }>({ open: false, editing: null });
  const [form, setForm] = useState<CreateCustomerBody>(emptyForm());
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: customers, isLoading } = useListCustomers({ search });
  const { data: purchaseHistory, isLoading: historyLoading } = useGetCustomerPurchaseHistory(
    historyCustomer?.id ?? 0,
    { query: { enabled: !!historyCustomer, queryKey: getGetCustomerPurchaseHistoryQueryKey(historyCustomer?.id ?? 0) } }
  );
  const create = useCreateCustomer();
  const update = useUpdateCustomer();
  const deleteMutation = useDeleteCustomer();
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: getListCustomersQueryKey({ search }) });

  const openCreate = () => { setForm(emptyForm()); setDialog({ open: true, editing: null }); };
  const openEdit = (c: Customer) => {
    setForm({ name: c.name, phone: c.phone || '', address: c.address || '', discountPercent: (c as any).discountPercent ?? 0 });
    setDialog({ open: true, editing: c });
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteMutation.mutateAsync({ id: deleteId });
      toast({ title: "Mijoz o'chirildi" });
      qc.invalidateQueries({ queryKey: getListCustomersQueryKey({}) });
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
    finally { setDeleteId(null); }
  };

  const handleExport = () => {
    if (!customers?.length) return;
    exportToExcel([{
      name: 'Mijozlar',
      headers: ['#', 'Ismi', 'Telefon', 'Manzil', 'Chegirma %', 'Jami xaridlar', 'Qarzdorlik'],
      rows: customers.map((c: any, i: number) => [i + 1, c.name, c.phone || '', c.address || '', c.discountPercent ?? 0, Math.round(c.totalPurchases || 0), Math.round(c.totalDebt || 0)]),
      colWidths: [4, 22, 16, 22, 12, 18, 14],
    }], `Mijozlar_${new Date().toISOString().slice(0, 10)}`);
  };

  const handleSave = async () => {
    if (!form.name) { toast({ title: 'Xato', description: 'Ismi majburiy', variant: 'destructive' }); return; }
    try {
      if (dialog.editing) {
        await update.mutateAsync({ id: dialog.editing.id, data: form });
        toast({ title: 'Yangilandi' });
      } else {
        await create.mutateAsync({ data: form });
        toast({ title: 'Qo\'shildi' });
      }
      qc.invalidateQueries({ queryKey: getListCustomersQueryKey({}) });
      setDialog({ open: false, editing: null });
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const historyItems = (purchaseHistory as Sale[] | undefined) ?? [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Mijozlar</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!customers?.length}>
            <Download className="w-4 h-4 mr-1.5" />Excel
          </Button>
          <Button onClick={openCreate} data-testid="btn-add-customer"><Plus className="w-4 h-4 mr-2" />Yangi mijoz</Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Ism yoki telefon raqami..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ismi</TableHead>
                <TableHead>Telefon</TableHead>
                <TableHead>Manzil</TableHead>
                <TableHead>Chegirma</TableHead>
                <TableHead>Jami xaridlar</TableHead>
                <TableHead>Qarzdorlik</TableHead>
                <TableHead>Ro'yxatdan o'tgan</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">Yuklanmoqda...</TableCell></TableRow>
              ) : !customers?.length ? (
                <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  {search ? 'Topilmadi' : 'Mijozlar yo\'q'}
                </TableCell></TableRow>
              ) : customers.map((c: Customer) => (
                <TableRow key={c.id} className="cursor-pointer hover:bg-muted/30">
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.phone || '-'}</TableCell>
                  <TableCell>{c.address || '-'}</TableCell>
                  <TableCell>
                    {(c as any).discountPercent > 0 ? (
                      <Badge className="bg-green-100 text-green-800 border-green-200 gap-1">
                        <Gift className="w-3 h-3" />{(c as any).discountPercent}%
                      </Badge>
                    ) : <span className="text-muted-foreground text-xs">—</span>}
                  </TableCell>
                  <TableCell>{formatMoney(c.totalPurchases)}</TableCell>
                  <TableCell>
                    <span className={(c.totalDebt || 0) > 0 ? 'text-red-600 font-bold' : 'text-muted-foreground'}>
                      {formatMoney(c.totalDebt)}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(c.createdAt)}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="icon" title="Xaridlar tarixi" onClick={() => setHistoryCustomer(c)}>
                      <History className="w-4 h-4 text-blue-600" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Edit className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" title="O'chirish" onClick={() => setDeleteId(c.id)}>
                      <Trash className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit/Create dialog */}
      <Dialog open={dialog.open} onOpenChange={(o) => !o && setDialog({ open: false, editing: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog.editing ? 'Mijozni tahrirlash' : 'Yangi mijoz'}</DialogTitle>
            <DialogDescription className="sr-only">Mijoz ma'lumotlarini kiriting</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5"><Label>Ismi *</Label><Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="To'liq ismi" /></div>
            <div className="space-y-1.5"><Label>Telefon</Label><Input value={form.phone || ''} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+998 xx xxx xx xx" /></div>
            <div className="space-y-1.5"><Label>Manzil</Label><Input value={form.address || ''} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} placeholder="Shahar, ko'cha" /></div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5"><Gift className="w-3.5 h-3.5 text-green-600" />Shaxsiy chegirma (%)</Label>
              <div className="flex items-center gap-3">
                <Input
                  type="number" min={0} max={100} step={1}
                  value={(form as any).discountPercent ?? 0}
                  onChange={e => setForm(p => ({ ...p, discountPercent: Math.min(100, Math.max(0, parseInt(e.target.value) || 0)) } as any))}
                  className="w-24"
                />
                <div className="flex gap-1">
                  {[0, 3, 5, 10, 15].map(n => (
                    <button key={n} onClick={() => setForm(p => ({ ...p, discountPercent: n } as any))}
                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${(form as any).discountPercent === n ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted border-border'}`}>
                      {n === 0 ? "Yo'q" : `${n}%`}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Sotishda avtomatik chegirma qo'llaniladi</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, editing: null })}>Bekor</Button>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending}>Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History dialog */}
      <Dialog open={!!historyCustomer} onOpenChange={(o) => !o && setHistoryCustomer(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-5 h-5 text-blue-600" />
              {historyCustomer?.name} — pul harakati tarixi
            </DialogTitle>
            <DialogDescription className="sr-only">Mijoz xaridlari va to'lovlar tarixi</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto">
            {historyLoading ? (
              <div className="py-12 text-center text-muted-foreground">Yuklanmoqda...</div>
            ) : !historyItems.length ? (
              <div className="py-12 text-center text-muted-foreground">
                <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                Xaridlar tarixi topilmadi
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Chek raqami</TableHead>
                    <TableHead>To'lov turi</TableHead>
                    <TableHead className="text-right">Jami summa</TableHead>
                    <TableHead className="text-right">Chegirma</TableHead>
                    <TableHead>Sana</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historyItems.map((s: Sale) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-sm">{s.receiptNumber}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={PAY_COLOR[s.paymentType] || ''}>
                          {PAY_LABEL[s.paymentType] || s.paymentType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-bold">{formatMoney(s.totalAmount)}</TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {(s.discountAmount ?? 0) > 0 ? <span className="text-green-600">-{formatMoney(s.discountAmount ?? 0)}</span> : '—'}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(s.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <div className="border-t pt-3 flex justify-between items-center text-sm">
            <span className="text-muted-foreground">Jami {historyItems.length} ta xarid</span>
            <span className="font-bold">{formatMoney(historyItems.reduce((sum, s) => sum + (s.totalAmount || 0), 0))}</span>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryCustomer(null)}>Yopish</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mijozni o'chirish</AlertDialogTitle>
            <AlertDialogDescription>
              Bu mijozni o'chirsangiz, uning barcha ma'lumotlari o'chib ketadi. Davom etasizmi?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'O\'chirilmoqda...' : 'O\'chirish'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
