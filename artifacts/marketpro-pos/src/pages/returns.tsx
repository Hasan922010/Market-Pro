import React, { useState } from 'react';
import {
  useListReturns, useCreateReturn, useListReceipts, useListProducts, CreateReturnBodyReturnType,
  getListReturnsQueryKey
} from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatMoney } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Plus, ArrowLeftRight, Search } from 'lucide-react';

interface ReturnForm { saleId: string; productId: string; quantity: string; reason: string; returnType: string; }
const emptyForm = (): ReturnForm => ({ saleId: '', productId: '', quantity: '1', reason: '', returnType: 'refund' });

export default function Returns() {
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState<ReturnForm>(emptyForm());
  const [receiptSearch, setReceiptSearch] = useState('');

  const { data: returns_, isLoading } = useListReturns();
  const { data: products } = useListProducts({});
  const { data: receipts } = useListReceipts({});
  const create = useCreateReturn();
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: getListReturnsQueryKey() });

  const filteredReceipts = receipts?.filter(r =>
    !receiptSearch || (r.receiptNumber || '').toLowerCase().includes(receiptSearch.toLowerCase())
  ).slice(0, 20) ?? [];

  const selectedReceipt = receipts?.find(r => String(r.saleId) === form.saleId);

  const handleSave = async () => {
    if (!form.productId || !form.saleId || !form.quantity) {
      toast({ title: 'Xato', description: 'Chek, tovar va miqdorni kiriting', variant: 'destructive' }); return;
    }
    try {
      await create.mutateAsync({
        data: {
          saleId: Number(form.saleId),
          productId: Number(form.productId),
          quantity: Number(form.quantity),
          reason: form.reason,
          returnType: form.returnType === 'exchange'
            ? CreateReturnBodyReturnType.exchange
            : CreateReturnBodyReturnType.refund,
        }
      });
      toast({ title: 'Qaytarish qayd etildi' });
      invalidate();
      setDialog(false);
      setForm(emptyForm());
      setReceiptSearch('');
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const returnTypeLabel = (t: string) => t === 'refund' ? 'Qaytarish' : 'Almashtirish';

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Qaytarishlar</h1>
        <Button onClick={() => { setForm(emptyForm()); setReceiptSearch(''); setDialog(true); }} data-testid="btn-add-return">
          <Plus className="w-4 h-4 mr-2" />Qaytarish qo'shish
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tovar</TableHead>
                <TableHead>Miqdor</TableHead>
                <TableHead>Sabab</TableHead>
                <TableHead>Turi</TableHead>
                <TableHead>Sana</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">Yuklanmoqda...</TableCell></TableRow>
              ) : !(returns_ as any[])?.length ? (
                <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  <ArrowLeftRight className="w-8 h-8 mx-auto mb-2 opacity-30" />Qaytarishlar yo'q
                </TableCell></TableRow>
              ) : (returns_ as any[]).map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.productName}</TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell className="text-muted-foreground">{r.reason || '-'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={r.returnType === 'refund' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}>
                      {returnTypeLabel(r.returnType)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialog} onOpenChange={(o) => { setDialog(o); if (!o) { setForm(emptyForm()); setReceiptSearch(''); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Yangi qaytarish</DialogTitle>
            <DialogDescription className="sr-only">Qaytarish ma'lumotlarini kiriting</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">

            {/* Chek qidirish */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5"><Search className="w-3.5 h-3.5" />Chek raqami bo'yicha qidirish</Label>
              <Input
                value={receiptSearch}
                onChange={e => setReceiptSearch(e.target.value)}
                placeholder="Chek raqamini kiriting..."
                className="font-mono"
              />
              {receiptSearch && filteredReceipts.length > 0 && (
                <div className="border rounded-lg max-h-40 overflow-y-auto divide-y">
                  {filteredReceipts.map(r => (
                    <button
                      key={r.id}
                      className="w-full text-left px-3 py-2 hover:bg-muted text-sm flex justify-between items-center"
                      onClick={() => {
                        setForm(p => ({ ...p, saleId: String(r.saleId) }));
                        setReceiptSearch(r.receiptNumber || '');
                      }}
                    >
                      <span className="font-mono font-medium">{r.receiptNumber}</span>
                      <span className="text-muted-foreground">{formatMoney(r.totalAmount)}</span>
                    </button>
                  ))}
                </div>
              )}
              {selectedReceipt && (
                <div className="flex items-center gap-2 p-2 bg-green-50 border border-green-200 rounded text-sm text-green-700">
                  <span>Chek: <strong>{selectedReceipt.receiptNumber}</strong> — {formatMoney(selectedReceipt.totalAmount)}</span>
                </div>
              )}
            </div>

            {/* Tovar */}
            <div className="space-y-1.5">
              <Label>Tovar *</Label>
              <Select value={form.productId} onValueChange={v => setForm(p => ({ ...p, productId: v }))}>
                <SelectTrigger><SelectValue placeholder="Tovarni tanlang" /></SelectTrigger>
                <SelectContent>
                  {products?.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Miqdor */}
            <div className="space-y-1.5">
              <Label>Miqdor *</Label>
              <Input value={form.quantity} onChange={e => setForm(p => ({ ...p, quantity: e.target.value }))} type="number" min="1" />
            </div>

            {/* Turi */}
            <div className="space-y-1.5">
              <Label>Qaytarish turi</Label>
              <Select value={form.returnType} onValueChange={v => setForm(p => ({ ...p, returnType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="refund">Qaytarish (pul qaytariladi)</SelectItem>
                  <SelectItem value="exchange">Almashtirish</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Sabab */}
            <div className="space-y-1.5">
              <Label>Sabab</Label>
              <Input value={form.reason} onChange={e => setForm(p => ({ ...p, reason: e.target.value }))} placeholder="Qaytarish sababi" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialog(false); setReceiptSearch(''); }}>Bekor</Button>
            <Button onClick={handleSave} disabled={create.isPending}>Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
