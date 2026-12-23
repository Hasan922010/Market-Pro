import React, { useState, useEffect } from 'react';
import { useListProducts, useListCustomers, useListSuppliers } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import { MoneyInput } from '@/components/MoneyInput';
import {
  Wallet, Package, Users, Truck, CheckCircle2, AlertCircle, Info,
  ChevronRight, Save,
} from 'lucide-react';
import { formatMoney } from '@/lib/utils';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

async function apiPost(path: string, body: object) {
  const r = await fetch(`${BASE}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

async function apiGet(path: string) {
  const r = await fetch(`${BASE}/api${path}`, { credentials: 'include' });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

interface ProductRow { productId: number; name: string; unit: string; currentQty: number; openingQty: number; purchasePrice: number; salePrice: number; }
interface EntityRow { id: number; name: string; amount: number; dueDate: string; }

export default function OpeningBalance() {
  const [activeTab, setActiveTab] = useState('info');
  const [status, setStatus] = useState<{ done: boolean; cashOpeningBalance: number } | null>(null);

  // Kassa
  const [cashAmount, setCashAmount] = useState(0);
  const [cashSaving, setCashSaving] = useState(false);
  const [cashSaved, setCashSaved] = useState(false);

  // Products
  const [productRows, setProductRows] = useState<ProductRow[]>([]);
  const [productSaving, setProductSaving] = useState(false);
  const [productSaved, setProductSaved] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  // Customers
  const [customerRows, setCustomerRows] = useState<EntityRow[]>([]);
  const [customerSaving, setCustomerSaving] = useState(false);
  const [customerSaved, setCustomerSaved] = useState(false);

  // Suppliers
  const [supplierRows, setSupplierRows] = useState<EntityRow[]>([]);
  const [supplierSaving, setSupplierSaving] = useState(false);
  const [supplierSaved, setSupplierSaved] = useState(false);

  const { data: products } = useListProducts({});
  const { data: customers } = useListCustomers({});
  const { data: suppliers } = useListSuppliers();

  useEffect(() => {
    apiGet('/opening-balance/status').then(setStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (products && productRows.length === 0) {
      setProductRows(products.map(p => ({
        productId: p.id,
        name: p.name,
        unit: p.unit,
        currentQty: parseFloat(String(p.quantity)) || 0,
        openingQty: 0,
        purchasePrice: p.purchasePrice,
        salePrice: p.salePrice,
      })));
    }
  }, [products]);

  useEffect(() => {
    if (customers && customerRows.length === 0) {
      setCustomerRows(customers.map(c => ({ id: c.id, name: c.name, amount: 0, dueDate: '' })));
    }
  }, [customers]);

  useEffect(() => {
    if (suppliers && supplierRows.length === 0) {
      setSupplierRows(suppliers.map(s => ({ id: s.id, name: s.name, amount: 0, dueDate: '' })));
    }
  }, [suppliers]);

  const handleCashSave = async () => {
    setCashSaving(true);
    try {
      await apiPost('/opening-balance/cash', { amount: cashAmount });
      setCashSaved(true);
      setStatus(s => s ? { ...s, cashOpeningBalance: cashAmount } : null);
      toast({ title: 'Kassa qoldig\'i saqlandi', description: `${formatMoney(cashAmount)}` });
    } catch {
      toast({ title: 'Xato', variant: 'destructive' });
    } finally { setCashSaving(false); }
  };

  const handleProductSave = async () => {
    const items = productRows.filter(r => r.openingQty > 0);
    if (!items.length) { toast({ title: 'Hech qanday miqdor kiritilmadi', variant: 'destructive' }); return; }
    setProductSaving(true);
    try {
      await apiPost('/opening-balance/products', {
        items: items.map(r => ({
          productId: r.productId,
          quantity: r.openingQty,
          purchasePrice: r.purchasePrice || undefined,
          salePrice: r.salePrice || undefined,
        }))
      });
      setProductSaved(true);
      toast({ title: 'Tovar qoldiqları saqlandi', description: `${items.length} ta tovar kirim qilindi` });
    } catch {
      toast({ title: 'Xato', variant: 'destructive' });
    } finally { setProductSaving(false); }
  };

  const handleCustomerSave = async () => {
    const items = customerRows.filter(r => r.amount > 0);
    if (!items.length) { toast({ title: 'Hech qanday qarz kiritilmadi', variant: 'destructive' }); return; }
    setCustomerSaving(true);
    try {
      await apiPost('/opening-balance/customers', {
        items: items.map(r => ({ customerId: r.id, amount: r.amount, dueDate: r.dueDate || undefined }))
      });
      setCustomerSaved(true);
      toast({ title: 'Mijozlar qarzlari saqlandi', description: `${items.length} ta mijozga qarz kiritildi` });
    } catch {
      toast({ title: 'Xato', variant: 'destructive' });
    } finally { setCustomerSaving(false); }
  };

  const handleSupplierSave = async () => {
    const items = supplierRows.filter(r => r.amount > 0);
    if (!items.length) { toast({ title: 'Hech qanday qarz kiritilmadi', variant: 'destructive' }); return; }
    setSupplierSaving(true);
    try {
      await apiPost('/opening-balance/suppliers', {
        items: items.map(r => ({ supplierId: r.id, amount: r.amount, dueDate: r.dueDate || undefined }))
      });
      setSupplierSaved(true);
      toast({ title: 'Yetkazuvchilar qarzlari saqlandi', description: `${items.length} ta yetkazuvchiga qarz kiritildi` });
    } catch {
      toast({ title: 'Xato', variant: 'destructive' });
    } finally { setSupplierSaving(false); }
  };

  const handleComplete = async () => {
    try {
      await apiPost('/opening-balance/complete', {});
      setStatus(s => s ? { ...s, done: true } : null);
      toast({ title: 'Boshlang\'ich qoldiq yakunlandi!', description: 'Tizim foydalanishga tayyor' });
    } catch {
      toast({ title: 'Xato', variant: 'destructive' });
    }
  };

  const filteredProducts = productRows.filter(r =>
    !productSearch || r.name.toLowerCase().includes(productSearch.toLowerCase())
  );
  const totalProductQty = productRows.filter(r => r.openingQty > 0).length;
  const totalCustomerDebt = customerRows.reduce((s, r) => s + r.amount, 0);
  const totalSupplierDebt = supplierRows.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Boshlang'ich qoldiq</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Tizimni ishlatishdan oldin joriy qoldiqlarni kiriting
          </p>
        </div>
        {status?.done && (
          <Badge className="bg-green-100 text-green-800 border-green-300 px-3 py-1.5 text-sm gap-1.5">
            <CheckCircle2 className="w-4 h-4" />Yakunlangan
          </Badge>
        )}
      </div>

      {/* Progress cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Kassa', icon: Wallet, done: cashSaved || (status?.cashOpeningBalance ?? 0) > 0, value: formatMoney(status?.cashOpeningBalance ?? cashAmount), tab: 'cash' },
          { label: 'Tovarlar', icon: Package, done: productSaved, value: `${totalProductQty} ta`, tab: 'products' },
          { label: 'Mijozlar', icon: Users, done: customerSaved, value: formatMoney(totalCustomerDebt), tab: 'customers' },
          { label: 'Yetkazuvchilar', icon: Truck, done: supplierSaved, value: formatMoney(totalSupplierDebt), tab: 'suppliers' },
        ].map(item => (
          <Card
            key={item.tab}
            className={`cursor-pointer transition-all hover:shadow-md ${activeTab === item.tab ? 'ring-2 ring-primary' : ''} ${item.done ? 'border-green-300 bg-green-50' : ''}`}
            onClick={() => setActiveTab(item.tab)}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${item.done ? 'bg-green-100' : 'bg-muted'}`}>
                <item.icon className={`w-4 h-4 ${item.done ? 'text-green-600' : 'text-muted-foreground'}`} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="text-sm font-semibold truncate">{item.done ? item.value : '—'}</p>
              </div>
              {item.done && <CheckCircle2 className="w-4 h-4 text-green-500 ml-auto flex-shrink-0" />}
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-2 flex-wrap h-auto max-w-full">
          <TabsTrigger value="info"><Info className="w-3.5 h-3.5 mr-1.5" />Ma'lumot</TabsTrigger>
          <TabsTrigger value="cash"><Wallet className="w-3.5 h-3.5 mr-1.5" />Kassa</TabsTrigger>
          <TabsTrigger value="products"><Package className="w-3.5 h-3.5 mr-1.5" />Tovarlar</TabsTrigger>
          <TabsTrigger value="customers"><Users className="w-3.5 h-3.5 mr-1.5" />Mijozlar</TabsTrigger>
          <TabsTrigger value="suppliers"><Truck className="w-3.5 h-3.5 mr-1.5" />Yetkazuvchilar</TabsTrigger>
        </TabsList>

        {/* INFO */}
        <TabsContent value="info">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="w-5 h-5 text-primary" />
                Boshlang'ich qoldiq nima?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>
                Tizimni birinchi marta ishlatishdan oldin, avvalgi hisobotlar va jismoniy holatni kiritishingiz kerak.
                Bu bir martalik jarayon bo'lib, quyidagilarni o'z ichiga oladi:
              </p>
              <div className="space-y-3">
                {[
                  { icon: Wallet, color: 'text-blue-600 bg-blue-50', title: "Kassa qoldig'i", desc: "Kassadagi mavjud naqd pul miqdorini kiriting. Bu kassa hisobotlarining to'g'ri boshlanish nuqtasini ta'minlaydi." },
                  { icon: Package, color: 'text-purple-600 bg-purple-50', title: "Tovar qoldiqları", desc: "Omborxonada mavjud bo'lgan har bir tovarning boshlang'ich miqdorini kiriting. Omborxona harakatlari jurnalida 'Boshlang'ich qoldiq' sifatida ko'rsatiladi." },
                  { icon: Users, color: 'text-green-600 bg-green-50', title: "Mijozlar qarzi", desc: "Sizga qarz bo'lgan mijozlarning joriy qarz miqdorini kiriting. Ular qarzlar bo'limida ko'rinadi." },
                  { icon: Truck, color: 'text-orange-600 bg-orange-50', title: "Yetkazuvchilarga qarz", desc: "Yetkazuvchilarga to'lash kerak bo'lgan joriy qarz miqdorini kiriting." },
                ].map(item => (
                  <div key={item.title} className="flex gap-3 p-3 rounded-lg bg-muted/40">
                    <div className={`p-2 rounded-lg ${item.color} flex-shrink-0`}>
                      <item.icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{item.title}</p>
                      <p className="text-xs mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <p className="text-xs">
                  <span className="font-semibold">Diqqat:</span> Boshlang'ich qoldiqni bir marta kiritilgandan so'ng, o'zgartirish uchun omborxona harakatlari va qarzlar bo'limlaridan foydalaning.
                </p>
              </div>
              <Button onClick={() => setActiveTab('cash')} className="w-full mt-2">
                Boshlash <ChevronRight className="w-4 h-4 ml-1.5" />
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* KASSA */}
        <TabsContent value="cash">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Wallet className="w-5 h-5 text-blue-600" />
                Kassa boshlang'ich qoldig'i
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-muted-foreground">
                Tizimni ishlatishga boshlaydigan kunda kassadagi mavjud naqd pul miqdorini kiriting.
              </p>
              <div className="max-w-xs">
                <label className="text-sm font-medium mb-1.5 block">Kassadagi mavjud pul (so'm)</label>
                <MoneyInput value={cashAmount} onChange={setCashAmount} placeholder="0" className="text-lg h-12" />
              </div>
              {cashSaved && (
                <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm">
                  <CheckCircle2 className="w-4 h-4" />{formatMoney(cashAmount)} saqlandi
                </div>
              )}
              <div className="flex gap-3">
                <Button onClick={handleCashSave} disabled={cashSaving} className="bg-blue-600 hover:bg-blue-700 text-white">
                  <Save className="w-4 h-4 mr-1.5" />
                  {cashSaving ? 'Saqlanmoqda...' : 'Saqlash'}
                </Button>
                <Button variant="outline" onClick={() => setActiveTab('products')}>
                  Tovarlar <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TOVARLAR */}
        <TabsContent value="products">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="w-5 h-5 text-purple-600" />
                  Tovar boshlang'ich qoldiqları
                </CardTitle>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  {totalProductQty > 0 && (
                    <Badge className="bg-purple-100 text-purple-800 border-purple-300">
                      {totalProductQty} ta tovar kiritildi
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Har bir tovar uchun omborxonadagi mavjud miqdorni kiriting. Miqdori 0 bo'lgan tovarlar saqlanmaydi.
              </p>
              <div className="relative">
                <input
                  className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  placeholder="Tovar nomini qidirish..."
                  value={productSearch}
                  onChange={e => setProductSearch(e.target.value)}
                />
              </div>
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Tovar nomi</TableHead>
                      <TableHead className="w-20">Birlik</TableHead>
                      <TableHead className="w-28 text-center">Joriy qoldiq</TableHead>
                      <TableHead className="w-36 text-center">Kiritilayotgan miqdor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="h-20 text-center text-muted-foreground">Tovar topilmadi</TableCell></TableRow>
                    ) : filteredProducts.map(row => (
                      <TableRow key={row.productId} className={row.openingQty > 0 ? 'bg-purple-50' : ''}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">{row.unit}</TableCell>
                        <TableCell className="text-center text-sm">
                          <span className={row.currentQty > 0 ? 'text-green-700 font-medium' : 'text-muted-foreground'}>
                            {row.currentQty}
                          </span>
                        </TableCell>
                        <TableCell>
                          <input
                            type="number"
                            min={0}
                            step={0.001}
                            value={row.openingQty || ''}
                            placeholder="0"
                            onChange={e => setProductRows(prev => prev.map(r =>
                              r.productId === row.productId
                                ? { ...r, openingQty: parseFloat(e.target.value) || 0 }
                                : r
                            ))}
                            className="w-full text-center border rounded px-2 py-1 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {productSaved && (
                <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm">
                  <CheckCircle2 className="w-4 h-4" />{totalProductQty} ta tovar qoldig'i saqlandi
                </div>
              )}
              <div className="flex gap-3">
                <Button onClick={handleProductSave} disabled={productSaving || totalProductQty === 0} className="bg-purple-600 hover:bg-purple-700 text-white">
                  <Save className="w-4 h-4 mr-1.5" />
                  {productSaving ? 'Saqlanmoqda...' : `Saqlash (${totalProductQty} ta)`}
                </Button>
                <Button variant="outline" onClick={() => setActiveTab('customers')}>
                  Mijozlar <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* MIJOZLAR */}
        <TabsContent value="customers">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-green-600" />
                Mijozlar boshlang'ich qarzi
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Sizga qarz bo'lgan mijozlarning joriy qarz miqdorini kiriting. Qarz miqdori 0 bo'lganlar saqlanmaydi.
              </p>
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Mijoz nomi</TableHead>
                      <TableHead className="w-44 text-center">Qarz miqdori (so'm)</TableHead>
                      <TableHead className="w-36">To'lov sanasi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customerRows.length === 0 ? (
                      <TableRow><TableCell colSpan={3} className="h-20 text-center text-muted-foreground">Mijozlar yo'q</TableCell></TableRow>
                    ) : customerRows.map(row => (
                      <TableRow key={row.id} className={row.amount > 0 ? 'bg-green-50' : ''}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell>
                          <input
                            type="number"
                            min={0}
                            value={row.amount || ''}
                            placeholder="0"
                            onChange={e => setCustomerRows(prev => prev.map(r =>
                              r.id === row.id ? { ...r, amount: parseFloat(e.target.value) || 0 } : r
                            ))}
                            className="w-full text-right border rounded px-2 py-1 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                        </TableCell>
                        <TableCell>
                          <input
                            type="date"
                            value={row.dueDate}
                            onChange={e => setCustomerRows(prev => prev.map(r =>
                              r.id === row.id ? { ...r, dueDate: e.target.value } : r
                            ))}
                            className="w-full border rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {totalCustomerDebt > 0 && (
                <div className="text-sm text-right text-muted-foreground">
                  Jami qarz: <span className="font-bold text-foreground text-base">{formatMoney(totalCustomerDebt)}</span>
                </div>
              )}
              {customerSaved && (
                <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm">
                  <CheckCircle2 className="w-4 h-4" />Mijozlar qarzi saqlandi
                </div>
              )}
              <div className="flex gap-3">
                <Button onClick={handleCustomerSave} disabled={customerSaving || totalCustomerDebt === 0} className="bg-green-600 hover:bg-green-700 text-white">
                  <Save className="w-4 h-4 mr-1.5" />
                  {customerSaving ? 'Saqlanmoqda...' : 'Saqlash'}
                </Button>
                <Button variant="outline" onClick={() => setActiveTab('suppliers')}>
                  Yetkazuvchilar <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* YETKAZUVCHILAR */}
        <TabsContent value="suppliers">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Truck className="w-5 h-5 text-orange-600" />
                Yetkazuvchilarga boshlang'ich qarz
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Yetkazuvchilarga to'lash kerak bo'lgan joriy qarz miqdorini kiriting. Qarz miqdori 0 bo'lganlar saqlanmaydi.
              </p>
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Yetkazuvchi nomi</TableHead>
                      <TableHead className="w-44 text-center">Qarz miqdori (so'm)</TableHead>
                      <TableHead className="w-36">To'lov sanasi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supplierRows.length === 0 ? (
                      <TableRow><TableCell colSpan={3} className="h-20 text-center text-muted-foreground">Yetkazuvchilar yo'q</TableCell></TableRow>
                    ) : supplierRows.map(row => (
                      <TableRow key={row.id} className={row.amount > 0 ? 'bg-orange-50' : ''}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell>
                          <input
                            type="number"
                            min={0}
                            value={row.amount || ''}
                            placeholder="0"
                            onChange={e => setSupplierRows(prev => prev.map(r =>
                              r.id === row.id ? { ...r, amount: parseFloat(e.target.value) || 0 } : r
                            ))}
                            className="w-full text-right border rounded px-2 py-1 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                        </TableCell>
                        <TableCell>
                          <input
                            type="date"
                            value={row.dueDate}
                            onChange={e => setSupplierRows(prev => prev.map(r =>
                              r.id === row.id ? { ...r, dueDate: e.target.value } : r
                            ))}
                            className="w-full border rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {totalSupplierDebt > 0 && (
                <div className="text-sm text-right text-muted-foreground">
                  Jami qarz: <span className="font-bold text-foreground text-base">{formatMoney(totalSupplierDebt)}</span>
                </div>
              )}
              {supplierSaved && (
                <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm">
                  <CheckCircle2 className="w-4 h-4" />Yetkazuvchilar qarzi saqlandi
                </div>
              )}
              <div className="flex gap-3">
                <Button onClick={handleSupplierSave} disabled={supplierSaving || totalSupplierDebt === 0} className="bg-orange-600 hover:bg-orange-700 text-white">
                  <Save className="w-4 h-4 mr-1.5" />
                  {supplierSaving ? 'Saqlanmoqda...' : 'Saqlash'}
                </Button>
              </div>

              {/* Yakunlash */}
              <div className="mt-6 pt-6 border-t">
                <div className="p-4 rounded-xl bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/20 space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                    Boshlang'ich qoldiqni yakunlash
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Barcha ma'lumotlarni kiritib bo'lgach, "Yakunlash" tugmasini bosing. Tizim foydalanishga tayyor bo'ladi.
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex justify-between px-3 py-2 bg-background rounded-lg">
                      <span className="text-muted-foreground">Kassa</span>
                      <span className="font-medium">{formatMoney(status?.cashOpeningBalance ?? cashAmount)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-2 bg-background rounded-lg">
                      <span className="text-muted-foreground">Tovarlar</span>
                      <span className="font-medium">{totalProductQty} ta</span>
                    </div>
                    <div className="flex justify-between px-3 py-2 bg-background rounded-lg">
                      <span className="text-muted-foreground">Mijozlar qarzi</span>
                      <span className="font-medium">{formatMoney(totalCustomerDebt)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-2 bg-background rounded-lg">
                      <span className="text-muted-foreground">Yetkazuvchi qarzi</span>
                      <span className="font-medium">{formatMoney(totalSupplierDebt)}</span>
                    </div>
                  </div>
                  <Button
                    onClick={handleComplete}
                    disabled={status?.done}
                    className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                    size="lg"
                  >
                    {status?.done ? (
                      <><CheckCircle2 className="w-4 h-4 mr-2" />Yakunlangan</>
                    ) : (
                      <><CheckCircle2 className="w-4 h-4 mr-2" />Boshlang'ich qoldiqni yakunlash</>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
