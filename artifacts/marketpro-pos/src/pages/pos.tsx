import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  useListProducts, useCreateSale, useListCustomers, useGetSettings,
  getListStockMovementsQueryKey,
  Product, CreateSaleBodyPaymentType, getProductByBarcode
} from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { formatMoney } from '@/lib/utils';
import { MoneyInput } from '@/components/MoneyInput';
import { toast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { Search, ScanLine, Trash2, Plus, Minus, CreditCard, Banknote, Users, Shuffle, Printer, CheckCircle2, Tag, Delete } from 'lucide-react';

const WEIGHT_UNITS = ['kg', 'litr'];
const isWeightUnit = (unit?: string | null) => WEIGHT_UNITS.includes(unit ?? '');

interface ScaleBarcodeResult {
  plu: string;
  weightGrams: number;
}

function parseScaleBarcode(code: string): ScaleBarcodeResult | null {
  if (!/^2\d{11,12}$/.test(code)) return null;
  const plu = code.substring(1, 6);
  const weightStr = code.substring(6, 11);
  const weightGrams = parseInt(weightStr, 10);
  if (isNaN(weightGrams) || weightGrams <= 0) return null;
  return { plu, weightGrams };
}

function formatWeight(qty: number, unit: string): string {
  if (unit === 'kg') {
    const grams = Math.round(qty * 1000);
    if (grams < 1000) return `${grams} g`;
    const kg = Math.floor(grams / 1000);
    const g = grams % 1000;
    return g > 0 ? `${kg} kg ${g} g` : `${kg} kg`;
  }
  if (unit === 'litr') {
    const ml = Math.round(qty * 1000);
    if (ml < 1000) return `${ml} ml`;
    const l = Math.floor(ml / 1000);
    const m = ml % 1000;
    return m > 0 ? `${l} l ${m} ml` : `${l} l`;
  }
  return `${qty} ${unit}`;
}

function formatReceiptQty(qty: number, unit?: string | null): string {
  const u = unit ?? 'dona';
  if (isWeightUnit(u)) return `${formatWeight(qty, u)}`;
  return `${qty} ${u}`;
}

interface CartItem extends Product { cartId: string; cartQuantity: number; discount: number; }

interface ReceiptData {
  receiptNumber: string;
  createdAt: string;
  items: CartItem[];
  totalAmount: number;
  totalDiscount: number;
  grandTotal: number;
  paymentType: string;
  cashAmount: number;
  change: number;
  mixCash: number;
  mixCard: number;
  customerName?: string;
  storeName: string;
  storePhone: string;
  storeAddress: string;
  receiptFooter: string;
}

const PAYMENT_LABEL: Record<string, string> = {
  naqd: 'Naqd pul',
  karta: 'Karta',
  click: 'Click',
  qarz: 'Qarz',
  aralash: 'Aralash',
};

function ReceiptPrint({ data }: { data: ReceiptData }) {
  const now = new Date(data.createdAt);
  const dateStr = now.toLocaleDateString('uz-UZ', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const timeStr = now.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });

  return (
    <div id="receipt-content" className="font-mono text-xs w-full max-w-[300px] mx-auto space-y-1 text-black bg-white p-4">
      <div className="text-center space-y-0.5 mb-3">
        <div className="font-bold text-base">{data.storeName || 'MarketPro POS'}</div>
        {data.storeAddress && <div className="text-[11px]">{data.storeAddress}</div>}
        {data.storePhone && <div className="text-[11px]">Tel: {data.storePhone}</div>}
      </div>

      <div className="flex justify-between text-[11px]">
        <span>Chek raqami:</span>
        <span className="font-bold">{data.receiptNumber}</span>
      </div>
      <div className="flex justify-between text-[11px]">
        <span>Sana:</span>
        <span>{dateStr} {timeStr}</span>
      </div>
      {data.customerName && (
        <div className="flex justify-between text-[11px]">
          <span>Mijoz:</span>
          <span className="font-bold">{data.customerName}</span>
        </div>
      )}

      <div className="border-t border-dashed border-black my-2" />

      <table className="w-full text-[11px]">
        <thead>
          <tr className="border-b border-dashed border-black">
            <th className="text-left font-bold pb-1">Tovar</th>
            <th className="text-center font-bold pb-1">Soni</th>
            <th className="text-right font-bold pb-1">Narx</th>
            <th className="text-right font-bold pb-1">Jami</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item, i) => (
            <tr key={i} className="border-b border-dotted border-gray-300">
              <td className="py-0.5 max-w-[100px] break-words">{item.name}</td>
              <td className="text-center py-0.5">{formatReceiptQty(item.cartQuantity, item.unit)}</td>
              <td className="text-right py-0.5 whitespace-nowrap">{(item.salePrice / 1000).toFixed(0)}k</td>
              <td className="text-right py-0.5 whitespace-nowrap font-bold">{formatMoney(item.salePrice * item.cartQuantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border-t border-dashed border-black mt-2 pt-2 space-y-0.5">
        {data.totalDiscount > 0 && (
          <>
            <div className="flex justify-between text-[11px]">
              <span>Oraliq summa:</span>
              <span>{formatMoney(data.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-green-700">
              <span>Chegirma:</span>
              <span>- {formatMoney(data.totalDiscount)}</span>
            </div>
          </>
        )}
        <div className="flex justify-between font-bold text-sm pt-1">
          <span>JAMI:</span>
          <span>{formatMoney(data.grandTotal)}</span>
        </div>
      </div>

      <div className="border-t border-dashed border-black pt-2 space-y-0.5">
        <div className="flex justify-between text-[11px]">
          <span>To'lov turi:</span>
          <span className="font-bold">{PAYMENT_LABEL[data.paymentType] || data.paymentType}</span>
        </div>
        {data.paymentType === 'naqd' && data.cashAmount > 0 && (
          <>
            <div className="flex justify-between text-[11px]">
              <span>Berildi:</span>
              <span>{formatMoney(data.cashAmount)}</span>
            </div>
            {data.change > 0 && (
              <div className="flex justify-between text-[11px] font-bold">
                <span>Qaytim:</span>
                <span>{formatMoney(data.change)}</span>
              </div>
            )}
          </>
        )}
        {data.paymentType === 'aralash' && (
          <>
            {data.mixCash > 0 && (
              <div className="flex justify-between text-[11px]">
                <span>Naqd:</span>
                <span>{formatMoney(data.mixCash)}</span>
              </div>
            )}
            {data.mixCard > 0 && (
              <div className="flex justify-between text-[11px]">
                <span>Karta:</span>
                <span>{formatMoney(data.mixCard)}</span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="border-t border-dashed border-black mt-2 pt-2 text-center text-[11px] space-y-0.5">
        {data.receiptFooter
          ? <div>{data.receiptFooter}</div>
          : <div>Xarid uchun rahmat!</div>}
        <div className="text-gray-500">MarketPro POS tizimi</div>
      </div>
    </div>
  );
}

export default function Pos() {
  const [barcode, setBarcode] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentType, setPaymentType] = useState<CreateSaleBodyPaymentType>(CreateSaleBodyPaymentType.naqd);
  const [cashAmount, setCashAmount] = useState<number>(0);
  const [mixCash, setMixCash] = useState<number>(0);
  const [mixCard, setMixCard] = useState<number>(0);
  const [mixClick, setMixClick] = useState<number>(0);
  const [customerId, setCustomerId] = useState<string>('');
  const [priceMode, setPriceMode] = useState<'retail' | 'wholesale'>('retail');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [weightInputProduct, setWeightInputProduct] = useState<Product | null>(null);
  const [weightGrams, setWeightGrams] = useState<string>('');

  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();

  const { data: products } = useListProducts({ search });
  const { data: customers } = useListCustomers({});
  const { data: settings } = useGetSettings();
  const createSale = useCreateSale();

  const selectedCustomer = customers?.find(c => String(c.id) === customerId);
  const customerDiscount = (selectedCustomer as any)?.discountPercent ?? 0;

  const getEffectivePrice = useCallback((product: Product) => {
    const wp = (product as any).wholesalePrice ?? 0;
    if (priceMode === 'wholesale' && wp > 0) return wp;
    return product.salePrice;
  }, [priceMode]);

  const addToCartWithQty = useCallback((product: Product, qty: number) => {
    const effectivePrice = getEffectivePrice(product);
    setCart(prev => {
      const existing = prev.find(p => p.id === product.id);
      if (existing) {
        const newQty = parseFloat((existing.cartQuantity + qty).toFixed(3));
        if (newQty > (product.quantity ?? 0)) {
          toast({ title: 'Yetarli emas', description: `Faqat ${isWeightUnit(product.unit) ? formatWeight(product.quantity ?? 0, product.unit!) : `${product.quantity} ${product.unit || 'dona'}`} mavjud`, variant: 'destructive' });
          return prev;
        }
        return prev.map(p => p.id === product.id ? { ...p, cartQuantity: newQty } : p);
      }
      return [...prev, { ...product, salePrice: effectivePrice, cartId: Math.random().toString(36), cartQuantity: qty, discount: 0 }];
    });
  }, [getEffectivePrice]);

  const addToCart = useCallback((product: Product) => {
    if ((product.quantity ?? 0) <= 0) {
      toast({ title: 'Tovar tugagan', description: `${product.name} omborda yo'q`, variant: 'destructive' });
      return;
    }
    if (product.expiryDate) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      if (new Date(product.expiryDate) < today) {
        toast({ title: 'Yaroqsiz tovar', description: `${product.name} muddati o'tgan — sotib bo'lmaydi`, variant: 'destructive' });
        return;
      }
    }
    if (isWeightUnit(product.unit)) {
      setWeightInputProduct(product);
      setWeightGrams('');
      return;
    }
    addToCartWithQty(product, 1);
  }, [addToCartWithQty]);

  const handleWeightConfirm = useCallback(() => {
    if (!weightInputProduct) return;
    const grams = parseInt(weightGrams, 10);
    if (!grams || grams <= 0) return;
    const kgQty = parseFloat((grams / 1000).toFixed(3));
    const available = weightInputProduct.quantity ?? 0;
    if (kgQty > available) {
      toast({ title: 'Yetarli emas', description: `Faqat ${formatWeight(available, weightInputProduct.unit!)} mavjud`, variant: 'destructive' });
      return;
    }
    addToCartWithQty(weightInputProduct, kgQty);
    toast({ title: "Qo'shildi", description: `${weightInputProduct.name} — ${formatWeight(kgQty, weightInputProduct.unit!)}` });
    setWeightInputProduct(null);
    setWeightGrams('');
  }, [weightInputProduct, weightGrams, addToCartWithQty]);

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcode.trim();
    if (!code) return;
    setBarcodeLoading(true);
    try {
      let product = await getProductByBarcode(code).catch(() => null);
      let scaleWeightGrams: number | null = null;

      if (!product) {
        const parsed = parseScaleBarcode(code);
        if (parsed) {
          scaleWeightGrams = parsed.weightGrams;
          product = await getProductByBarcode(parsed.plu).catch(() => null);
          if (!product) {
            const pluNoZeros = parsed.plu.replace(/^0+/, '');
            if (pluNoZeros) product = await getProductByBarcode(pluNoZeros).catch(() => null);
          }
        }
      }

      if (product) {
        if (scaleWeightGrams !== null && isWeightUnit(product.unit)) {
          const kgQty = parseFloat((scaleWeightGrams / 1000).toFixed(3));
          const available = product.quantity ?? 0;
          if (kgQty > available) {
            toast({ title: 'Yetarli emas', description: `Faqat ${formatWeight(available, product.unit!)} mavjud`, variant: 'destructive' });
          } else {
            addToCartWithQty(product, kgQty);
            toast({ title: "Tarozidan o'qildi ✓", description: `${product.name} — ${formatWeight(kgQty, product.unit!)}` });
          }
        } else {
          addToCart(product);
          if (!isWeightUnit(product.unit)) toast({ title: "Qo'shildi", description: product.name });
        }
      } else {
        toast({ title: "Topilmadi", description: `Shtrix kod: ${code}`, variant: "destructive" });
      }
    } catch {
      toast({ title: "Xato", description: "Barcode qidirishda xatolik", variant: "destructive" });
    } finally {
      setBarcodeLoading(false);
      setBarcode('');
      barcodeInputRef.current?.focus();
    }
  };

  const updateQuantity = (cartId: string, delta: number) =>
    setCart(prev => prev.map(item => {
      if (item.cartId !== cartId) return item;
      const step = isWeightUnit(item.unit) ? 0.1 : 1;
      const rawQty = item.cartQuantity + delta * step;
      const newQty = parseFloat(Math.max(step, rawQty).toFixed(3));
      if (newQty > (item.quantity ?? 0)) {
        const avail = isWeightUnit(item.unit) ? formatWeight(item.quantity ?? 0, item.unit!) : `${item.quantity} ${item.unit || 'dona'}`;
        toast({ title: 'Yetarli emas', description: `Faqat ${avail} mavjud`, variant: 'destructive' });
        return item;
      }
      return { ...item, cartQuantity: newQty };
    }));

  const removeItem = (cartId: string) => setCart(prev => prev.filter(item => item.cartId !== cartId));

  const totalAmount = cart.reduce((sum, item) => sum + item.salePrice * item.cartQuantity, 0);
  const baseDiscount = cart.reduce((sum, item) => sum + item.discount * item.cartQuantity, 0);
  const loyaltyDiscount = customerDiscount > 0 ? Math.round(totalAmount * customerDiscount / 100) : 0;
  const totalDiscount = baseDiscount + loyaltyDiscount;
  const grandTotal = totalAmount - totalDiscount;
  const change = paymentType === 'naqd' && cashAmount > grandTotal ? cashAmount - grandTotal : 0;
  const mixRemaining = grandTotal - mixCash - mixCard - mixClick;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (paymentType === 'qarz' && !customerId) {
      toast({ title: 'Xato', description: 'Qarz uchun mijozni tanlang', variant: 'destructive' });
      return;
    }
    if (paymentType === 'aralash' && mixRemaining !== 0) {
      toast({ title: 'Xato', description: `Aralash to'lov summasi mos kelmadi. Qoldiq: ${formatMoney(Math.abs(mixRemaining))}`, variant: 'destructive' });
      return;
    }

    const snapshotCart = [...cart];
    const snapshotPaymentType = paymentType;
    const snapshotCashAmount = cashAmount;
    const snapshotChange = change;
    const snapshotMixCash = mixCash;
    const snapshotMixCard = mixCard;
    const snapshotTotalAmount = totalAmount;
    const snapshotTotalDiscount = totalDiscount;
    const snapshotGrandTotal = grandTotal;
    const customer = customers?.find(c => String(c.id) === customerId);

    try {
      const paymentData: Record<string, number | undefined> = {};
      if (paymentType === 'naqd') paymentData.cashAmount = grandTotal;
      else if (paymentType === 'karta') paymentData.cardAmount = grandTotal;
      else if (paymentType === 'click') paymentData.clickAmount = grandTotal;
      else if (paymentType === 'qarz') paymentData.debtAmount = grandTotal;
      else if (paymentType === 'aralash') {
        paymentData.cashAmount = mixCash > 0 ? mixCash : undefined;
        paymentData.cardAmount = mixCard > 0 ? mixCard : undefined;
        paymentData.clickAmount = mixClick > 0 ? mixClick : undefined;
      }

      const result = await createSale.mutateAsync({
        data: {
          items: cart.map(item => ({ productId: item.id, quantity: item.cartQuantity, unitPrice: item.salePrice, discount: item.discount })),
          paymentType,
          customerId: customerId ? Number(customerId) : undefined,
          discountAmount: totalDiscount || undefined,
          ...paymentData,
        }
      });

      qc.invalidateQueries({ queryKey: getListStockMovementsQueryKey({}) });

      setReceiptData({
        receiptNumber: (result as any)?.receiptNumber || `CHK-${Date.now()}`,
        createdAt: new Date().toISOString(),
        items: snapshotCart,
        totalAmount: snapshotTotalAmount,
        totalDiscount: snapshotTotalDiscount,
        grandTotal: snapshotGrandTotal,
        paymentType: snapshotPaymentType,
        cashAmount: snapshotCashAmount,
        change: snapshotChange,
        mixCash: snapshotMixCash,
        mixCard: snapshotMixCard,
        customerName: customer?.name,
        storeName: settings?.storeName || 'MarketPro POS',
        storePhone: settings?.storePhone || '',
        storeAddress: settings?.storeAddress || '',
        receiptFooter: settings?.receiptFooter || '',
      });

      setCart([]);
      setCashAmount(0);
      setMixCash(0);
      setMixCard(0);
      setMixClick(0);
      setCustomerId('');
    } catch {
      toast({ title: "Xato", description: "Savdoni amalga oshirishda xatolik", variant: "destructive" });
    }
  };

  const handlePrintReceipt = () => {
    const content = document.getElementById('receipt-content');
    if (!content) return;
    const win = window.open('', '_blank', 'width=400,height=600');
    if (!win) return;
    win.document.write(`
      <!DOCTYPE html><html><head><title>Chek</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Courier New', monospace; font-size: 11px; background: white; color: black; }
        @media print { @page { margin: 5mm; size: 80mm auto; } }
      </style></head>
      <body>${content.innerHTML}</body></html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 300);
  };

  const handleCloseReceipt = () => {
    setReceiptData(null);
    barcodeInputRef.current?.focus();
  };

  useEffect(() => { barcodeInputRef.current?.focus(); }, []);

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col md:flex-row gap-4 p-4">
      {/* LEFT — Cart */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <ScanLine className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
            <Input
              ref={barcodeInputRef}
              value={barcode}
              onChange={e => setBarcode(e.target.value)}
              placeholder="Shtrix kodni skanerlang..."
              className="pl-10 h-12 text-lg"
              disabled={barcodeLoading}
            />
          </div>
          <Button type="submit" size="lg" className="h-12" disabled={barcodeLoading}>
            {barcodeLoading ? '...' : 'Izlash'}
          </Button>
          <Button
            type="button"
            size="lg"
            variant={priceMode === 'wholesale' ? 'default' : 'outline'}
            className={`h-12 px-3 text-xs whitespace-nowrap ${priceMode === 'wholesale' ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : ''}`}
            onClick={() => setPriceMode(m => m === 'retail' ? 'wholesale' : 'retail')}
            title="Ulgurji / Chakana narxni almashtirish"
          >
            {priceMode === 'wholesale' ? 'Ulgurji' : 'Chakana'}
          </Button>
        </form>

        {/* Customer discount banner */}
        {selectedCustomer && customerDiscount > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
            <Tag className="w-4 h-4 text-green-600 flex-shrink-0" />
            <span>
              <span className="font-semibold">{selectedCustomer.name}</span> — loyalti chegirma:{' '}
              <span className="font-bold text-green-700">{customerDiscount}%</span>
              {loyaltyDiscount > 0 && <span className="ml-2 text-green-600">(-{formatMoney(loyaltyDiscount)})</span>}
            </span>
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tovar nomini kiriting..."
            className="pl-10"
          />
        </div>

        {search && products && products.length > 0 && (
          <Card className="max-h-52 overflow-auto shadow-lg border-primary/20">
            <CardContent className="p-1">
              {products.map(p => {
                const outOfStock = (p.quantity ?? 0) <= 0;
                const inCart = cart.find(c => c.id === p.id);
                const cartQty = inCart?.cartQuantity ?? 0;
                const remaining = (p.quantity ?? 0) - cartQty;
                return (
                  <button
                    key={p.id}
                    disabled={outOfStock}
                    className={`w-full text-left px-3 py-2 rounded-md flex justify-between items-center text-sm gap-2 ${outOfStock ? 'opacity-50 cursor-not-allowed' : 'hover:bg-muted'}`}
                    onClick={() => {
                      if (outOfStock) return;
                      setSearch('');
                      addToCart(p);
                      if (!isWeightUnit(p.unit) && (p.quantity ?? 0) > 0) toast({ title: "Qo'shildi", description: p.name });
                    }}
                  >
                    <span className="font-medium flex-1 truncate">{p.name}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded font-medium whitespace-nowrap ${outOfStock ? 'bg-red-100 text-red-700' : remaining <= 5 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                      {outOfStock ? 'Tugagan' : `${p.quantity} ${p.unit || 'dona'}`}
                    </span>
                    <span className="text-primary font-bold whitespace-nowrap">{formatMoney(p.salePrice)}</span>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        )}

        <Card className="flex-1 flex flex-col overflow-hidden">
          <div className="overflow-auto flex-1">
            <Table>
              <TableHeader className="sticky top-0 bg-background shadow-sm z-10">
                <TableRow>
                  <TableHead>Tovar nomi</TableHead>
                  <TableHead className="w-32 text-center">Miqdor</TableHead>
                  <TableHead className="text-right">Narx</TableHead>
                  <TableHead className="text-right">Jami</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cart.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                      <ScanLine className="w-10 h-10 mx-auto mb-2 opacity-20" />
                      Savat bo'sh. Tovarni skanerlang yoki qidiring.
                    </TableCell>
                  </TableRow>
                ) : cart.map(item => (
                  <TableRow key={item.cartId}>
                    <TableCell className="font-medium">
                      {item.name}
                      <div className="flex items-center gap-2 mt-0.5">
                        {item.barcode && <span className="text-xs text-muted-foreground font-mono">{item.barcode}</span>}
                        <span className={`text-xs font-medium ${item.cartQuantity >= (item.quantity ?? 0) ? 'text-red-500' : item.cartQuantity >= (item.quantity ?? 0) * 0.8 ? 'text-yellow-600' : 'text-green-600'}`}>
                          qoldiq: {isWeightUnit(item.unit)
                            ? formatWeight(Math.max(0, (item.quantity ?? 0) - item.cartQuantity), item.unit!)
                            : `${Math.max(0, (item.quantity ?? 0) - item.cartQuantity)} ${item.unit || 'dona'}`}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQuantity(item.cartId, -1)}>
                            <Minus className="h-3 w-3" />
                          </Button>
                          {isWeightUnit(item.unit) ? (
                            <button
                              onClick={() => { setWeightInputProduct(item as unknown as Product); setWeightGrams(String(Math.round(item.cartQuantity * 1000))); }}
                              className="min-w-[64px] px-2 text-center font-bold border rounded h-7 text-sm bg-background hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
                            >
                              {formatWeight(item.cartQuantity, item.unit!)}
                            </button>
                          ) : (
                            <input
                              type="number"
                              min="1"
                              max={item.quantity ?? 9999}
                              value={item.cartQuantity}
                              onChange={e => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v) && v > 0) {
                                  if (v > (item.quantity ?? 0)) {
                                    toast({ title: 'Yetarli emas', description: `Faqat ${item.quantity} ${item.unit || 'dona'} mavjud`, variant: 'destructive' });
                                    return;
                                  }
                                  setCart(prev => prev.map(ci =>
                                    ci.cartId === item.cartId ? { ...ci, cartQuantity: v } : ci
                                  ));
                                }
                              }}
                              className="w-12 text-center font-bold border rounded h-7 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                            />
                          )}
                          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQuantity(item.cartId, 1)}>
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        {isWeightUnit(item.unit) && (
                          <span className="text-[10px] text-muted-foreground">±100{item.unit === 'litr' ? 'ml' : 'g'}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-sm">{formatMoney(item.salePrice)}</TableCell>
                    <TableCell className="text-right font-bold">{formatMoney(item.salePrice * item.cartQuantity)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:bg-red-50" onClick={() => removeItem(item.cartId)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>

      {/* RIGHT — Checkout */}
      <div className="w-full md:w-[420px] flex flex-col gap-4">
        <Card className="flex-1 flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between">
              To'lov
              {cart.length > 0 && <Badge variant="secondary">{cart.length} ta tovar</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 space-y-5">
            <div className="space-y-2 bg-muted/40 p-4 rounded-lg border">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Oraliq summa:</span><span>{formatMoney(totalAmount)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Chegirma:</span><span>- {formatMoney(totalDiscount)}</span>
                </div>
              )}
              <div className="pt-2 border-t flex justify-between items-center">
                <span className="text-base font-bold">Jami:</span>
                <span className="text-3xl font-black text-primary">{formatMoney(grandTotal)}</span>
              </div>
            </div>

            <Tabs value={paymentType} onValueChange={v => setPaymentType(v as CreateSaleBodyPaymentType)}>
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="naqd" className="text-xs"><Banknote className="w-3.5 h-3.5 mr-1 hidden sm:inline" />Naqd</TabsTrigger>
                <TabsTrigger value="karta" className="text-xs"><CreditCard className="w-3.5 h-3.5 mr-1 hidden sm:inline" />Karta</TabsTrigger>
                <TabsTrigger value="click" className="text-xs">Click</TabsTrigger>
                <TabsTrigger value="qarz" className="text-xs"><Users className="w-3.5 h-3.5 mr-1 hidden sm:inline" />Qarz</TabsTrigger>
                <TabsTrigger value="aralash" className="text-xs"><Shuffle className="w-3.5 h-3.5 mr-1 hidden sm:inline" />Aralash</TabsTrigger>
              </TabsList>

              <div className="mt-4 min-h-[130px]">
                {/* NAQD */}
                <TabsContent value="naqd" className="space-y-3 mt-0">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Berilgan summa</label>
                    <MoneyInput value={cashAmount} onChange={v => setCashAmount(v)}
                      className="h-12 text-xl font-bold" placeholder="0" />
                  </div>
                  {change > 0 && (
                    <div className="flex justify-between items-center bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md">
                      <span className="font-medium text-blue-700 dark:text-blue-300">Qaytim:</span>
                      <span className="font-bold text-xl text-blue-700 dark:text-blue-300">{formatMoney(change)}</span>
                    </div>
                  )}
                  <div className="flex gap-2 flex-wrap">
                    {[50000, 100000, 200000, 500000].map(amt => (
                      <Button key={amt} variant="outline" size="sm" onClick={() => setCashAmount(amt)}>{(amt / 1000).toFixed(0)}k</Button>
                    ))}
                    <Button variant="outline" size="sm" onClick={() => setCashAmount(grandTotal)}>Aniq</Button>
                  </div>
                </TabsContent>

                {/* KARTA */}
                <TabsContent value="karta" className="mt-0">
                  <div className="flex flex-col items-center justify-center h-28 text-muted-foreground bg-muted/40 rounded-lg border border-dashed gap-2">
                    <CreditCard className="w-8 h-8 opacity-40" />
                    <span className="text-sm">Terminalli to'lov: <span className="font-bold text-foreground">{formatMoney(grandTotal)}</span></span>
                  </div>
                </TabsContent>

                {/* CLICK */}
                <TabsContent value="click" className="mt-0">
                  <div className="flex flex-col items-center justify-center h-28 text-muted-foreground bg-muted/40 rounded-lg border border-dashed gap-2">
                    <span className="text-2xl">📱</span>
                    <span className="text-sm">Click to'lovi: <span className="font-bold text-foreground">{formatMoney(grandTotal)}</span></span>
                  </div>
                </TabsContent>

                {/* QARZ */}
                <TabsContent value="qarz" className="space-y-3 mt-0">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Mijozni tanlang *</label>
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger><SelectValue placeholder="Mijoz tanlang..." /></SelectTrigger>
                      <SelectContent>
                        {customers?.map(c => (
                          <SelectItem key={c.id} value={String(c.id)}>{c.name}{c.phone ? ` — ${c.phone}` : ''}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {customerId && (
                    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3 rounded-md text-sm text-amber-700 dark:text-amber-300">
                      Qarz miqdori: <span className="font-bold">{formatMoney(grandTotal)}</span>
                    </div>
                  )}
                </TabsContent>

                {/* ARALASH */}
                <TabsContent value="aralash" className="space-y-3 mt-0">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="text-xs font-medium flex items-center gap-1"><Banknote className="w-3.5 h-3.5" />Naqd</label>
                      <MoneyInput value={mixCash} onChange={v => { setMixCash(v); }} placeholder="0" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium flex items-center gap-1"><CreditCard className="w-3.5 h-3.5" />Karta</label>
                      <MoneyInput value={mixCard} onChange={v => { setMixCard(v); }} placeholder="0" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium flex items-center gap-1">
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z"/></svg>
                        Click
                      </label>
                      <MoneyInput value={mixClick} onChange={v => { setMixClick(v); }} placeholder="0" />
                    </div>
                  </div>
                  <div className={`flex justify-between text-sm p-2 rounded border ${mixRemaining === 0 ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                    <span>{mixRemaining === 0 ? '✓ To\'lov muvozanatlangan' : 'Qoldiq:'}</span>
                    {mixRemaining !== 0 && <span className="font-bold">{formatMoney(Math.abs(mixRemaining))}</span>}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => { setMixCash(Math.round(grandTotal / 2)); setMixCard(grandTotal - Math.round(grandTotal / 2)); setMixClick(0); }}>
                      Naqd/Karta 50/50
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => { setMixCash(grandTotal); setMixCard(0); setMixClick(0); }}>
                      Barchasini naqd
                    </Button>
                  </div>
                </TabsContent>
              </div>
            </Tabs>
          </CardContent>

          <CardFooter className="p-4 border-t bg-muted/20">
            <Button
              size="lg"
              className="w-full h-14 text-lg font-bold shadow"
              disabled={cart.length === 0 || createSale.isPending}
              onClick={handleCheckout}
            >
              {createSale.isPending ? 'Kutilmoqda...' : `YAKUNLASH — ${formatMoney(grandTotal)}`}
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Weight Input Dialog */}
      <Dialog open={!!weightInputProduct} onOpenChange={(o) => !o && (setWeightInputProduct(null), setWeightGrams(''))}>
        <DialogContent className="max-w-xs p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-2">
            <DialogTitle className="text-base">{weightInputProduct?.name}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Mavjud: {weightInputProduct ? formatWeight(weightInputProduct.quantity ?? 0, weightInputProduct.unit!) : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="px-5 pb-3">
            <div className="bg-muted rounded-xl p-4 text-center mb-3">
              <div className="text-3xl font-black tabular-nums tracking-tight text-primary">
                {weightGrams ? `${weightGrams} g` : <span className="text-muted-foreground">0 g</span>}
              </div>
              {weightGrams && parseInt(weightGrams) > 0 && (
                <div className="text-sm text-muted-foreground mt-1">
                  = {formatWeight(parseInt(weightGrams) / 1000, weightInputProduct?.unit ?? 'kg')}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1','2','3','4','5','6','7','8','9','000','0','⌫'].map(key => (
                <button
                  key={key}
                  onClick={() => {
                    if (key === '⌫') {
                      setWeightGrams(prev => prev.slice(0, -1));
                    } else {
                      setWeightGrams(prev => {
                        const next = prev + key;
                        if (parseInt(next) > 999999) return prev;
                        return next.replace(/^0+/, '') || '0';
                      });
                    }
                  }}
                  className={`h-12 rounded-lg font-bold text-lg transition-colors ${
                    key === '⌫'
                      ? 'bg-red-50 hover:bg-red-100 text-red-600 border border-red-200'
                      : 'bg-muted hover:bg-muted/70 border border-border'
                  }`}
                >
                  {key === '⌫' ? <Delete className="w-5 h-5 mx-auto" /> : key}
                </button>
              ))}
            </div>

            <div className="flex gap-2 mt-3">
              {[100, 250, 500, 1000].map(g => (
                <button
                  key={g}
                  onClick={() => setWeightGrams(String(g))}
                  className="flex-1 py-1.5 text-xs font-semibold rounded-lg border hover:bg-primary hover:text-primary-foreground transition-colors"
                >
                  {g < 1000 ? `${g}g` : '1kg'}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter className="px-5 pb-5 gap-2 flex-row">
            <Button variant="outline" className="flex-1" onClick={() => { setWeightInputProduct(null); setWeightGrams(''); }}>
              Bekor
            </Button>
            <Button
              className="flex-1"
              disabled={!weightGrams || parseInt(weightGrams) <= 0}
              onClick={handleWeightConfirm}
            >
              Qo'shish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Dialog */}
      <Dialog open={!!receiptData} onOpenChange={(o) => !o && handleCloseReceipt()}>
        <DialogContent className="max-w-sm p-0 overflow-hidden">
          <DialogHeader className="px-4 pt-4 pb-0">
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle2 className="w-5 h-5" />
              Savdo muvaffaqiyatli!
            </DialogTitle>
            <DialogDescription className="sr-only">Chek ma'lumotlari</DialogDescription>
          </DialogHeader>

          <Separator className="mt-3" />

          <div className="overflow-y-auto max-h-[60vh] px-1">
            {receiptData && <ReceiptPrint data={receiptData} />}
          </div>

          <Separator />

          <DialogFooter className="px-4 pb-4 pt-3 flex-row gap-2">
            <Button variant="outline" className="flex-1" onClick={handleCloseReceipt}>
              Yopish
            </Button>
            <Button className="flex-1 gap-2" onClick={handlePrintReceipt}>
              <Printer className="w-4 h-4" />
              Chop etish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
