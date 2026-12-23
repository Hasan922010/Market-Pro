import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  useListStockMovements, useAddStockMovement, useGetLowStockProducts, useGetExpiringProducts,
  useListProducts, useListSuppliers, StockMovement, getListStockMovementsQueryKey,
  getProductByBarcode, Product,
} from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { formatDate, formatMoney } from '@/lib/utils';
import { MoneyInput } from '@/components/MoneyInput';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import {
  Plus, AlertCircle, CalendarClock, Warehouse as WarehouseIcon,
  TrendingDown, TrendingUp, Scan, Trash2, PackagePlus, ShoppingCart,
  CheckCircle2, Minus, Calendar, ChevronDown, ChevronRight, Filter, X,
  Download, ClipboardList, Search,
} from 'lucide-react';
import { exportToExcel } from '@/lib/excel';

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

const typeColor = (t: string) => {
  if (t === 'kirim') return 'bg-green-100 text-green-800 border-green-200';
  if (t === 'chiqim') return 'bg-red-100 text-red-800 border-red-200';
  if (t === 'savdo') return 'bg-blue-100 text-blue-800 border-blue-200';
  return 'bg-orange-100 text-orange-800 border-orange-200';
};
const typeLabel = (t: string) => ({ kirim: 'Kirim', chiqim: 'Chiqim', savdo: 'Savdo', qaytarish: 'Qaytarish' }[t] ?? t);

// ─── Partiya kirim ───────────────────────────────────────────────────────────

interface CartItem {
  key: string;
  productId: number;
  name: string;
  unit: string;
  currentQty: number;
  qty: number;
  purchasePrice: number;
  salePrice: number;
  expiryDate: string;
}

function BatchKirimDialog({
  open, onClose, products, suppliers, onDone,
}: {
  open: boolean;
  onClose: () => void;
  products: Product[];
  suppliers: { id: number; name: string }[];
  onDone: () => void;
}) {
  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [isDebt, setIsDebt] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const barcodeRef = useRef<HTMLInputElement>(null);
  const addMovement = useAddStockMovement();

  useEffect(() => {
    if (open) {
      setCart([]);
      setBarcode('');
      setSupplierId('');
      setIsDebt(false);
      setDueDate('');
      setNote('');
      setTimeout(() => barcodeRef.current?.focus(), 100);
    }
  }, [open]);

  const addToCart = useCallback((product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === product.id);
      if (existing) {
        return prev.map(i => i.productId === product.id
          ? { ...i, qty: i.qty + 1 }
          : i
        );
      }
      return [...prev, {
        key: String(product.id),
        productId: product.id,
        name: product.name,
        unit: product.unit,
        currentQty: product.quantity,
        qty: 1,
        purchasePrice: product.purchasePrice,
        salePrice: product.salePrice,
        expiryDate: (product as any).expiryDate || '',
      }];
    });
  }, []);

  const handleBarcodeSearch = async () => {
    const val = barcode.trim();
    if (!val) return;
    setLoading(true);
    try {
      const product = await getProductByBarcode(val);
      if (product) {
        addToCart(product as Product);
        setBarcode('');
        barcodeRef.current?.focus();
      } else {
        toast({ title: 'Topilmadi', description: `"${val}" shtrix kodli tovar yo'q`, variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Xato', description: 'Qidirishda xatolik', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectProduct = (productId: string) => {
    const product = products.find(p => String(p.id) === productId);
    if (product) addToCart(product);
  };

  const updateItem = (key: string, field: keyof CartItem, value: number | string) => {
    setCart(prev => prev.map(i => i.key === key ? { ...i, [field]: value } : i));
  };

  const removeItem = (key: string) => {
    setCart(prev => prev.filter(i => i.key !== key));
  };

  const totalSum = cart.reduce((s, i) => s + i.qty * i.purchasePrice, 0);
  const totalItems = cart.reduce((s, i) => s + i.qty, 0);

  const handleSubmit = async () => {
    if (cart.length === 0) {
      toast({ title: 'Savatcha bo\'sh', description: 'Kamida bitta tovar qo\'shing', variant: 'destructive' });
      return;
    }
    if (isDebt && !supplierId) {
      toast({ title: 'Yetkazuvchi tanlang', description: 'Qarzga olish uchun yetkazuvchi kerak', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    let errors = 0;
    for (const item of cart) {
      try {
        await addMovement.mutateAsync({
          data: {
            productId: item.productId,
            type: 'kirim',
            quantity: item.qty,
            purchasePrice: item.purchasePrice > 0 ? item.purchasePrice : undefined,
            salePrice: item.salePrice > 0 ? item.salePrice : undefined,
            supplierId: supplierId ? Number(supplierId) : undefined,
            isDebt: isDebt || undefined,
            dueDate: dueDate || undefined,
            note: note || undefined,
            expiryDate: item.expiryDate || undefined,
          } as any,
        });
      } catch {
        errors++;
      }
    }
    setSubmitting(false);
    if (errors === 0) {
      toast({ title: '✅ Kirim qilindi', description: `${cart.length} xil tovar, jami ${totalItems} dona` });
      onDone();
      onClose();
    } else {
      toast({ title: `${errors} ta tovar kirimda xatolik`, variant: 'destructive' });
      onDone();
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <PackagePlus className="w-5 h-5 text-green-600" />
            Partiya kirim
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Barkod skanerlang yoki ro'yxatdan tanlang — tovarlar savatchaga qo'shiladi
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">

          {/* Barkod + dropdown qidirish */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Scan className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
              <Input
                ref={barcodeRef}
                value={barcode}
                onChange={e => setBarcode(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleBarcodeSearch()}
                placeholder="Barkodni skanerlang yoki yozing..."
                className="pl-9 font-mono"
                disabled={loading}
              />
            </div>
            <Button variant="outline" onClick={handleBarcodeSearch} disabled={loading || !barcode.trim()} className="shrink-0">
              {loading ? '...' : 'Qidirish'}
            </Button>
            <Select onValueChange={handleSelectProduct} value="">
              <SelectTrigger className="w-52 shrink-0">
                <SelectValue placeholder="Ro'yxatdan tanlash" />
              </SelectTrigger>
              <SelectContent>
                {products.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.name}
                    <span className="text-muted-foreground ml-1 text-xs">({p.quantity} {p.unit})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Savatcha */}
          {cart.length === 0 ? (
            <div className="border-2 border-dashed rounded-xl p-10 text-center text-muted-foreground">
              <ShoppingCart className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Savatcha bo'sh</p>
              <p className="text-sm mt-1">Barkod skanerlang yoki ro'yxatdan tanlang</p>
            </div>
          ) : (
            <div className="border rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-6">#</TableHead>
                    <TableHead>Tovar</TableHead>
                    <TableHead className="w-28 text-center">Miqdor</TableHead>
                    <TableHead className="w-32">Kelish narxi</TableHead>
                    <TableHead className="w-32">Sotish narxi</TableHead>
                    <TableHead className="w-32">Yaroqlilik</TableHead>
                    <TableHead className="w-20 text-center">Foyda</TableHead>
                    <TableHead className="w-8"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cart.map((item, idx) => {
                    const profit = item.salePrice - item.purchasePrice;
                    const today = new Date(); today.setHours(0, 0, 0, 0);
                    const expDate = item.expiryDate ? new Date(item.expiryDate) : null;
                    const isExpired = expDate ? expDate < today : false;
                    return (
                      <TableRow key={item.key} className={isExpired ? 'bg-red-50' : ''}>
                        <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                        <TableCell>
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-xs text-muted-foreground">Qoldiq: {item.currentQty} {item.unit}</p>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 justify-center">
                            <button
                              className="w-6 h-6 rounded border flex items-center justify-center hover:bg-muted"
                              onClick={() => item.qty > 1 && updateItem(item.key, 'qty', item.qty - 1)}
                            ><Minus className="w-3 h-3" /></button>
                            <Input
                              type="number" min={1} value={item.qty}
                              onChange={e => updateItem(item.key, 'qty', Math.max(1, parseInt(e.target.value) || 1))}
                              className="h-7 w-14 text-center text-sm px-1"
                            />
                            <button
                              className="w-6 h-6 rounded border flex items-center justify-center hover:bg-muted"
                              onClick={() => updateItem(item.key, 'qty', item.qty + 1)}
                            ><Plus className="w-3 h-3" /></button>
                          </div>
                        </TableCell>
                        <TableCell>
                          <MoneyInput
                            value={item.purchasePrice}
                            onChange={v => updateItem(item.key, 'purchasePrice', v)}
                            placeholder="0"
                            className="h-7 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <MoneyInput
                            value={item.salePrice}
                            onChange={v => updateItem(item.key, 'salePrice', v)}
                            placeholder="0"
                            className="h-7 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="date"
                            value={item.expiryDate || ''}
                            onChange={e => updateItem(item.key, 'expiryDate', e.target.value)}
                            className={`h-7 text-xs px-1 ${isExpired ? 'border-red-400 text-red-600' : ''}`}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          {profit > 0 ? (
                            <span className="text-xs font-semibold text-green-600">+{formatMoney(profit)}</span>
                          ) : profit < 0 ? (
                            <span className="text-xs font-semibold text-red-500">{formatMoney(profit)}</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <button
                            className="w-7 h-7 rounded hover:bg-red-50 flex items-center justify-center text-muted-foreground hover:text-red-500 transition-colors"
                            onClick={() => removeItem(item.key)}
                          ><Trash2 className="w-3.5 h-3.5" /></button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {/* Savatcha jami */}
              <div className="border-t bg-muted/30 px-4 py-2.5 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{cart.length} xil tovar · jami {totalItems} dona</span>
                <span className="font-bold text-base">{formatMoney(totalSum)}</span>
              </div>
            </div>
          )}

          {/* Yetkazuvchi / qarz */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-sm">Yetkazuvchi (ixtiyoriy)</Label>
              <Select value={supplierId || 'none'} onValueChange={v => { const val = v === 'none' ? '' : v; setSupplierId(val); if (!val) setIsDebt(false); }}>
                <SelectTrigger><SelectValue placeholder="Tanlang..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Tanlanmagan —</SelectItem>
                  {suppliers.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Izoh (ixtiyoriy)</Label>
              <Input value={note} onChange={e => setNote(e.target.value)} placeholder="Partiya raqami, izoh..." />
            </div>
          </div>

          {supplierId && (
            <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200">
              <div>
                <p className="text-sm font-medium text-orange-800">Qarzga olish</p>
                <p className="text-xs text-orange-600">
                  Yoqsangiz, {formatMoney(totalSum)} qarz sifatida yoziladi
                </p>
              </div>
              <Switch checked={isDebt} onCheckedChange={setIsDebt} />
            </div>
          )}

          {isDebt && (
            <div className="space-y-1.5">
              <Label className="text-sm">To'lov muddati (ixtiyoriy)</Label>
              <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-48" />
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t flex-shrink-0 gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>Bekor</Button>
          <Button
            onClick={handleSubmit}
            disabled={submitting || cart.length === 0}
            className="bg-green-600 hover:bg-green-700 text-white min-w-36"
          >
            {submitting ? (
              'Saqlanmoqda...'
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                {isDebt ? 'Qarzga kirim' : 'Kirim qilish'}
                {cart.length > 0 && ` (${cart.length} xil)`}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Oddiy harakat (chiqim) ──────────────────────────────────────────────────

interface MoveForm {
  productId: string;
  type: string;
  quantity: number;
  note: string;
  purchasePrice: number;
  salePrice: number;
  supplierId: string;
  isDebt: boolean;
  dueDate: string;
}
const emptyForm = (): MoveForm => ({
  productId: '', type: 'chiqim', quantity: 0, note: '',
  purchasePrice: 0, salePrice: 0, supplierId: '', isDebt: false, dueDate: ''
});

// ─── Asosiy sahifa ───────────────────────────────────────────────────────────

interface InvRow { productId: number; name: string; unit: string; systemQty: number; actualQty: number; diff: number; }

export default function Warehouse() {
  const [batchOpen, setBatchOpen] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState<MoveForm>(emptyForm());
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const barcodeRef = useRef<HTMLInputElement>(null);

  const [movDateFrom, setMovDateFrom] = useState(monthStart());
  const [movDateTo, setMovDateTo] = useState(today());
  const [movTypeFilter, setMovTypeFilter] = useState('all');
  const [showMovFilters, setShowMovFilters] = useState(false);
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());

  // Inventarizatsiya state
  const [invRows, setInvRows] = useState<InvRow[]>([]);
  const [invSubmitting, setInvSubmitting] = useState(false);
  const [invSearch, setInvSearch] = useState('');

  const movParams: any = {};
  if (movDateFrom) movParams.dateFrom = movDateFrom;
  if (movDateTo) movParams.dateTo = movDateTo;

  const { data: movements, isLoading } = useListStockMovements(movParams);
  const { data: lowStock } = useGetLowStockProducts();
  const { data: expiring } = useGetExpiringProducts({});
  const { data: products } = useListProducts({});
  const { data: suppliers } = useListSuppliers();
  const addMovement = useAddStockMovement();
  const qc = useQueryClient();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: getListStockMovementsQueryKey(movParams) });
    qc.invalidateQueries({ queryKey: ['/api/products'] });
    qc.invalidateQueries({ queryKey: ['/api/inventory/low-stock'] });
    qc.invalidateQueries({ queryKey: ['/api/suppliers'] });
  };

  const hasMovFilters = movTypeFilter !== 'all' || movDateFrom !== monthStart() || movDateTo !== today();
  const clearMovFilters = () => { setMovDateFrom(monthStart()); setMovDateTo(today()); setMovTypeFilter('all'); };

  const filteredMovements = useMemo(() => {
    if (!movements) return [];
    if (movTypeFilter === 'all') return movements;
    return movements.filter(m => m.type === movTypeFilter);
  }, [movements, movTypeFilter]);

  const groupedMovements = useMemo(() => {
    const map = new Map<string, StockMovement[]>();
    for (const m of filteredMovements) {
      const day = m.createdAt ? m.createdAt.slice(0, 10) : 'nomalum';
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(m);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredMovements]);

  const toggleDate = (key: string) => {
    setCollapsedDates(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  // Inventarizatsiya functions
  const initInv = () => {
    if (!products?.length) return;
    setInvRows(products.map(p => ({
      productId: p.id,
      name: p.name,
      unit: p.unit,
      systemQty: parseFloat(String(p.quantity)) || 0,
      actualQty: parseFloat(String(p.quantity)) || 0,
      diff: 0,
    })));
  };

  const updateInvActual = (productId: number, actualQty: number) => {
    setInvRows(prev => prev.map(r =>
      r.productId === productId
        ? { ...r, actualQty, diff: actualQty - r.systemQty }
        : r
    ));
  };

  const handleInvSubmit = async () => {
    const diffs = invRows.filter(r => r.diff !== 0);
    if (!diffs.length) { toast({ title: 'Farq yo\'q', description: 'Hamma miqdorlar mos' }); return; }
    setInvSubmitting(true);
    try {
      for (const row of diffs) {
        const absDiff = Math.abs(row.diff);
        await addMovement.mutateAsync({
          data: {
            productId: row.productId,
            type: row.diff > 0 ? 'kirim' : 'chiqim',
            quantity: absDiff,
            note: `Inventarizatsiya: ${row.diff > 0 ? '+' : ''}${row.diff} ${row.unit}`,
          }
        });
      }
      toast({ title: 'Inventarizatsiya yakunlandi', description: `${diffs.length} ta tovar yangilandi` });
      invalidate();
      setInvRows([]);
    } catch {
      toast({ title: 'Xato', description: 'Inventarizatsiyada xatolik', variant: 'destructive' });
    } finally {
      setInvSubmitting(false);
    }
  };

  const invExport = () => {
    if (!invRows.length) return;
    exportToExcel([{
      name: 'Inventarizatsiya',
      headers: ['#', 'Tovar nomi', "O'lchov", 'Tizim miqdori', 'Haqiqiy miqdor', 'Farq'],
      rows: invRows.map((r, i) => [i + 1, r.name, r.unit, r.systemQty, r.actualQty, r.diff]),
      colWidths: [4, 28, 10, 14, 14, 10],
    }], `Inventarizatsiya_${today()}`);
  };

  const filteredInvRows = invRows.filter(r => !invSearch || r.name.toLowerCase().includes(invSearch.toLowerCase()));
  const invDiffs = invRows.filter(r => r.diff !== 0);

  const selectedProduct = products?.find(p => String(p.id) === form.productId);

  const handleProductChange = (productId: string) => {
    const product = products?.find(p => String(p.id) === productId);
    setForm(p => ({
      ...p, productId,
      purchasePrice: product ? product.purchasePrice : 0,
      salePrice: product ? product.salePrice : 0,
    }));
  };

  const handleBarcodeSearch = async () => {
    if (!barcodeInput.trim()) return;
    setBarcodeLoading(true);
    try {
      const product = await getProductByBarcode(barcodeInput.trim());
      if (product) {
        setForm(p => ({
          ...p,
          productId: String(product.id),
          purchasePrice: product.purchasePrice,
          salePrice: product.salePrice,
        }));
        setBarcodeInput('');
        toast({ title: `Topildi: ${product.name}` });
      } else {
        toast({ title: 'Topilmadi', description: 'Bu shtrix kodga tovar yo\'q', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Xato', description: 'Shtrix kod qidirishda xatolik', variant: 'destructive' });
    } finally {
      setBarcodeLoading(false);
    }
  };

  const handleSave = async () => {
    if (!form.productId || !form.quantity) {
      toast({ title: 'Xato', description: 'Tovar va miqdorni kiriting', variant: 'destructive' }); return;
    }
    try {
      await addMovement.mutateAsync({
        data: {
          productId: Number(form.productId),
          type: form.type as 'kirim' | 'chiqim',
          quantity: form.quantity,
          note: form.note || undefined,
          purchasePrice: form.type === 'kirim' && form.purchasePrice > 0 ? form.purchasePrice : undefined,
          salePrice: form.type === 'kirim' && form.salePrice > 0 ? form.salePrice : undefined,
          supplierId: form.type === 'kirim' && form.supplierId ? Number(form.supplierId) : undefined,
          isDebt: form.type === 'kirim' ? form.isDebt || undefined : undefined,
          dueDate: form.type === 'kirim' ? form.dueDate || undefined : undefined,
        }
      });
      toast({ title: 'Muvaffaqiyatli', description: form.type === 'kirim' ? 'Tovar kirim qilindi' : 'Chiqim qayd etildi' });
      invalidate();
      setDialog(false);
      setForm(emptyForm());
    } catch {
      toast({ title: 'Xato', description: 'Amaliyotda xatolik yuz berdi', variant: 'destructive' });
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Ombor</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => { setForm(emptyForm()); setBarcodeInput(''); setDialog(true); }}
            data-testid="btn-add-movement"
          >
            <TrendingDown className="w-4 h-4 mr-2 text-red-500" />
            Chiqim
          </Button>
          <Button
            className="bg-green-600 hover:bg-green-700 text-white"
            onClick={() => setBatchOpen(true)}
            data-testid="btn-batch-kirim"
          >
            <PackagePlus className="w-4 h-4 mr-2" />
            Tovar kirim
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-blue-100 rounded-full"><WarehouseIcon className="w-6 h-6 text-blue-600" /></div>
          <div><p className="text-sm text-muted-foreground">Jami harakatlar</p><p className="text-2xl font-bold">{movements?.length ?? 0}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-red-100 rounded-full"><AlertCircle className="w-6 h-6 text-red-600" /></div>
          <div><p className="text-sm text-muted-foreground">Kam qolgan</p><p className="text-2xl font-bold text-red-600">{lowStock?.length ?? 0} ta</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 bg-yellow-100 rounded-full"><CalendarClock className="w-6 h-6 text-yellow-600" /></div>
          <div><p className="text-sm text-muted-foreground">Muddati yaqin</p><p className="text-2xl font-bold text-yellow-600">{expiring?.length ?? 0} ta</p></div>
        </CardContent></Card>
      </div>

      <Tabs defaultValue="movements">
        <TabsList className="flex-wrap h-auto max-w-full">
          <TabsTrigger value="movements">Harakatlar</TabsTrigger>
          <TabsTrigger value="lowstock">
            Kam qolganlar {lowStock?.length ? <Badge className="ml-2 bg-red-500 text-white">{lowStock.length}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="expiring">
            Muddati yaqin {expiring?.length ? <Badge className="ml-2 bg-yellow-500 text-white">{expiring.length}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="inventory" className="flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5" />Inventarizatsiya
          </TabsTrigger>
        </TabsList>

        <TabsContent value="movements" className="space-y-3">
          {/* Movements Filter */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{filteredMovements.length} ta harakat</span>
            <Button variant="outline" size="sm" onClick={() => setShowMovFilters(v => !v)} className={showMovFilters ? 'border-primary text-primary' : ''}>
              <Filter className="w-4 h-4 mr-1.5" />Filter
              {hasMovFilters && <span className="ml-1.5 w-2 h-2 rounded-full bg-primary inline-block" />}
            </Button>
          </div>

          {showMovFilters && (
            <Card className="border-primary/20">
              <CardContent className="p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Boshlanish sanasi</Label>
                    <Input type="date" value={movDateFrom} onChange={e => setMovDateFrom(e.target.value)} className="h-9" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Tugash sanasi</Label>
                    <Input type="date" value={movDateTo} onChange={e => setMovDateTo(e.target.value)} className="h-9" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Harakat turi</Label>
                    <Select value={movTypeFilter} onValueChange={setMovTypeFilter}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Barchasi</SelectItem>
                        <SelectItem value="kirim">Kirim</SelectItem>
                        <SelectItem value="chiqim">Chiqim</SelectItem>
                        <SelectItem value="savdo">Savdo</SelectItem>
                        <SelectItem value="qaytarish">Qaytarish</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button variant="ghost" size="sm" onClick={clearMovFilters} className="h-9 gap-1 w-full">
                      <X className="w-3.5 h-3.5" />Tozalash
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <WarehouseIcon className="w-4 h-4" />
                Jami: <span className="font-semibold text-foreground">{filteredMovements.length}</span> ta harakat
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                  if (!filteredMovements.length) return;
                  exportToExcel([{
                    name: 'Harakatlar',
                    headers: ['Sana', 'Tovar', 'Turi', 'Miqdor', 'Oldin', 'Keyin', 'Izoh'],
                    rows: filteredMovements.map(m => [
                      m.createdAt ? m.createdAt.slice(0, 10) : '',
                      m.productName || '',
                      typeLabel(m.type),
                      m.quantity,
                      m.previousQuantity,
                      m.newQuantity,
                      m.note || '',
                    ]),
                    colWidths: [12, 24, 10, 10, 10, 10, 22],
                  }], `Harakatlar_${movDateFrom}_${movDateTo}`);
                }} disabled={!filteredMovements.length}>
                  <Download className="w-3.5 h-3.5" />Excel
                </Button>
              {groupedMovements.length > 1 && (
                <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground" onClick={() => {
                  const allKeys = groupedMovements.map(([k]) => k);
                  const allCollapsed = allKeys.every(k => collapsedDates.has(k));
                  setCollapsedDates(allCollapsed ? new Set() : new Set(allKeys));
                }}>
                  {groupedMovements.every(([k]) => collapsedDates.has(k)) ? 'Barchasini ochish' : 'Barchasini yopish'}
                </Button>
              )}
              </div>
            </div>

            <CardContent className="p-0">
              {isLoading ? (
                <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">Yuklanmoqda...</div>
              ) : !groupedMovements.length ? (
                <div className="h-24 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
                  <WarehouseIcon className="w-8 h-8 opacity-30" />
                  Harakatlar yo'q
                </div>
              ) : groupedMovements.map(([dateKey, dayMovements]) => {
                const isCollapsed = collapsedDates.has(dateKey);
                const { label, badge } = formatGroupDate(dateKey);
                const kirimCount = dayMovements.filter(m => m.type === 'kirim').length;
                const chiqimCount = dayMovements.filter(m => m.type === 'chiqim' || m.type === 'savdo').length;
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
                        {kirimCount > 0 && <span className="text-green-600 font-medium">+{kirimCount} kirim</span>}
                        {chiqimCount > 0 && <span className="text-red-600 font-medium">-{chiqimCount} chiqim</span>}
                        <span className="text-muted-foreground">{dayMovements.length} ta</span>
                      </span>
                    </button>

                    {!isCollapsed && (
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/10">
                            <TableHead className="pl-12">Vaqt</TableHead>
                            <TableHead>Tovar</TableHead>
                            <TableHead>Turi</TableHead>
                            <TableHead>Miqdor</TableHead>
                            <TableHead>Oldin</TableHead>
                            <TableHead>Keyin</TableHead>
                            <TableHead>Javobgar</TableHead>
                            <TableHead>Izoh</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {dayMovements.map((m: StockMovement) => (
                            <TableRow key={m.id}>
                              <TableCell className="text-sm text-muted-foreground pl-12">
                                {m.createdAt ? new Date(m.createdAt).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) : '-'}
                              </TableCell>
                              <TableCell className="font-medium">{m.productName}</TableCell>
                              <TableCell><Badge variant="outline" className={typeColor(m.type)}>{typeLabel(m.type)}</Badge></TableCell>
                              <TableCell className={`font-mono font-bold ${m.type === 'kirim' || m.type === 'qaytarish' ? 'text-green-600' : 'text-red-600'}`}>
                                {m.type === 'kirim' || m.type === 'qaytarish' ? '+' : '-'}{m.quantity}
                              </TableCell>
                              <TableCell className="text-muted-foreground">{m.previousQuantity}</TableCell>
                              <TableCell className="font-medium">{m.newQuantity}</TableCell>
                              <TableCell>{m.userName}</TableCell>
                              <TableCell className="text-muted-foreground text-sm">{m.note || '-'}</TableCell>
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
        </TabsContent>

        <TabsContent value="lowstock">
          <Card><CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tovar nomi</TableHead>
                  <TableHead>Kategoriya</TableHead>
                  <TableHead>Qoldiq</TableHead>
                  <TableHead>Chegara</TableHead>
                  <TableHead>Kelish narxi</TableHead>
                  <TableHead>Sotish narxi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!lowStock?.length ? (
                  <TableRow><TableCell colSpan={6} className="h-24 text-center text-green-600">Barcha tovarlar yetarli</TableCell></TableRow>
                ) : lowStock.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.categoryName || '-'}</TableCell>
                    <TableCell className="font-bold text-red-600">{p.quantity} {p.unit}</TableCell>
                    <TableCell className="text-muted-foreground">{p.lowStockThreshold} {p.unit}</TableCell>
                    <TableCell className="text-muted-foreground">{formatMoney(p.purchasePrice)}</TableCell>
                    <TableCell className="font-medium text-primary">{formatMoney(p.salePrice)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="expiring">
          <Card><CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tovar nomi</TableHead>
                  <TableHead>Kategoriya</TableHead>
                  <TableHead>Qoldiq</TableHead>
                  <TableHead>Yaroqlilik muddati</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!expiring?.length ? (
                  <TableRow><TableCell colSpan={4} className="h-24 text-center text-green-600">Muddati yaqin tovar yo'q</TableCell></TableRow>
                ) : expiring.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.categoryName || '-'}</TableCell>
                    <TableCell>{p.quantity} {p.unit}</TableCell>
                    <TableCell className="font-bold text-yellow-600">{p.expiryDate ? new Date(p.expiryDate).toLocaleDateString('uz-UZ') : '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        {/* ───── INVENTARIZATSIYA ───── */}
        <TabsContent value="inventory" className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div className="flex gap-2 items-center">
              {invRows.length === 0 ? (
                <Button onClick={initInv} className="bg-indigo-600 hover:bg-indigo-700 text-white" disabled={!products?.length}>
                  <ClipboardList className="w-4 h-4 mr-2" />Inventarizatsiya boshlash
                </Button>
              ) : (
                <>
                  <Button onClick={handleInvSubmit} disabled={invSubmitting || invDiffs.length === 0} className="bg-green-600 hover:bg-green-700 text-white">
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    {invSubmitting ? 'Saqlanmoqda...' : `Saqlash (${invDiffs.length} ta farq)`}
                  </Button>
                  <Button variant="outline" onClick={invExport} disabled={invRows.length === 0}>
                    <Download className="w-4 h-4 mr-1.5" />Excel
                  </Button>
                  <Button variant="ghost" className="text-red-500" onClick={() => setInvRows([])}>Bekor</Button>
                </>
              )}
            </div>
            {invRows.length > 0 && (
              <div className="flex items-center gap-3 text-sm">
                <span className="text-muted-foreground">Jami: {invRows.length} ta</span>
                {invDiffs.length > 0 && (
                  <Badge className="bg-amber-100 text-amber-800 border-amber-200">{invDiffs.length} ta farq bor</Badge>
                )}
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-muted-foreground" />
                  <input
                    className="pl-8 pr-3 py-1.5 text-sm border rounded-md bg-background w-48"
                    placeholder="Qidirish..."
                    value={invSearch}
                    onChange={e => setInvSearch(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {invRows.length === 0 ? (
            <Card>
              <CardContent className="py-16 flex flex-col items-center gap-4 text-center text-muted-foreground">
                <ClipboardList className="w-16 h-16 opacity-20" />
                <div>
                  <p className="text-base font-medium">Inventarizatsiya</p>
                  <p className="text-sm mt-1">Tizim va haqiqiy miqdorlarni solishtirish uchun boshlang</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="pl-4">Tovar nomi</TableHead>
                      <TableHead>Birlik</TableHead>
                      <TableHead className="text-center">Tizim miqdori</TableHead>
                      <TableHead className="text-center">Haqiqiy miqdor</TableHead>
                      <TableHead className="text-center">Farq</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInvRows.map(row => (
                      <TableRow key={row.productId} className={row.diff !== 0 ? (row.diff > 0 ? 'bg-green-50 hover:bg-green-100' : 'bg-red-50 hover:bg-red-100') : ''}>
                        <TableCell className="font-medium pl-4">{row.name}</TableCell>
                        <TableCell className="text-muted-foreground">{row.unit}</TableCell>
                        <TableCell className="text-center">{row.systemQty}</TableCell>
                        <TableCell className="text-center">
                          <input
                            type="number"
                            min={0}
                            step={0.001}
                            value={row.actualQty}
                            onChange={e => updateInvActual(row.productId, parseFloat(e.target.value) || 0)}
                            className="w-24 text-center border rounded px-2 py-1 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          {row.diff === 0 ? (
                            <span className="text-muted-foreground text-sm">—</span>
                          ) : (
                            <Badge className={row.diff > 0 ? 'bg-green-100 text-green-800 border-green-300' : 'bg-red-100 text-red-800 border-red-300'}>
                              {row.diff > 0 ? '+' : ''}{row.diff.toFixed(2)}
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Partiya kirim dialogi */}
      <BatchKirimDialog
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        products={products ?? []}
        suppliers={(suppliers ?? []) as { id: number; name: string }[]}
        onDone={invalidate}
      />

      {/* Chiqim dialogi */}
      <Dialog open={dialog} onOpenChange={o => { setDialog(o); if (!o) { setForm(emptyForm()); setBarcodeInput(''); } }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-red-500" />
              Chiqim qayd etish
            </DialogTitle>
            <DialogDescription className="sr-only">Tovar chiqim ma'lumotlarini kiriting</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5"><Scan className="w-3.5 h-3.5" />Shtrix kod bilan qidirish</Label>
              <div className="flex gap-2">
                <Input
                  ref={barcodeRef}
                  value={barcodeInput}
                  onChange={e => setBarcodeInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleBarcodeSearch()}
                  placeholder="Shtrix kodni skanerlang..."
                  className="font-mono"
                />
                <Button variant="outline" size="sm" onClick={handleBarcodeSearch}
                  disabled={barcodeLoading || !barcodeInput.trim()} className="shrink-0">
                  {barcodeLoading ? '...' : 'Qidirish'}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Tovar *</Label>
              <Select value={form.productId} onValueChange={handleProductChange}>
                <SelectTrigger><SelectValue placeholder="Tovarni tanlang" /></SelectTrigger>
                <SelectContent>
                  {products?.map(p => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} <span className="text-muted-foreground ml-1">({p.quantity} {p.unit})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Miqdor * {selectedProduct ? `(${selectedProduct.unit})` : ''}</Label>
              <MoneyInput
                value={form.quantity}
                onChange={v => setForm(p => ({ ...p, quantity: v }))}
                placeholder="0"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Izoh</Label>
              <Input
                value={form.note}
                onChange={e => setForm(p => ({ ...p, note: e.target.value }))}
                placeholder="Sababi yoki qo'shimcha ma'lumot"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialog(false); setForm(emptyForm()); }}>Bekor</Button>
            <Button variant="destructive" onClick={handleSave} disabled={addMovement.isPending}>
              {addMovement.isPending ? 'Saqlanmoqda...' : 'Chiqim qilish'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
