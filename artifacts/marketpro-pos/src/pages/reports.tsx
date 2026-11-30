import React, { useState } from 'react';
import {
  useGetSalesByPeriod, useGetTopProducts, useGetSalesBySeller,
  useGetProfitLoss, useGetPaymentBreakdown, useListExpenses, Expense,
} from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatMoney } from '@/lib/utils';
import { exportToExcel, formatNum } from '@/lib/excel';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { TrendingUp, TrendingDown, Calendar, Download } from 'lucide-react';

const COLORS = ['#2563eb', '#16a34a', '#dc2626', '#d97706', '#7c3aed', '#0891b2'];

function DateRangePicker({ from, to, onFrom, onTo }: { from: string; to: string; onFrom: (v: string) => void; onTo: (v: string) => void }) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <Calendar className="w-4 h-4 text-muted-foreground" />
      <div className="flex items-center gap-2">
        <Label className="text-sm">Dan:</Label>
        <Input type="date" value={from} onChange={e => onFrom(e.target.value)} className="w-36 h-8 text-sm" />
      </div>
      <div className="flex items-center gap-2">
        <Label className="text-sm">Gacha:</Label>
        <Input type="date" value={to} onChange={e => onTo(e.target.value)} className="w-36 h-8 text-sm" />
      </div>
    </div>
  );
}

function today() { return new Date().toISOString().slice(0, 10); }
function monthStart() { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); }

export default function Reports() {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [activeTab, setActiveTab] = useState('sales');

  const params = { dateFrom: from, dateTo: to };

  const { data: salesByPeriod, isLoading: loadingSales } = useGetSalesByPeriod(params);
  const { data: topProducts, isLoading: loadingTop } = useGetTopProducts({ ...params, limit: 10 });
  const { data: bySeller, isLoading: loadingSeller } = useGetSalesBySeller(params);
  const { data: profitLoss, isLoading: loadingPL } = useGetProfitLoss(params);
  const { data: paymentBreakdown, isLoading: loadingPay } = useGetPaymentBreakdown(params);

  const payData = paymentBreakdown ? [
    { name: 'Naqd', value: paymentBreakdown.cash || 0 },
    { name: 'Karta', value: paymentBreakdown.card || 0 },
    { name: 'Click', value: paymentBreakdown.click || 0 },
    { name: 'Qarz', value: paymentBreakdown.debt || 0 },
  ].filter(d => d.value > 0) : [];
  const payTotal = payData.reduce((s, d) => s + d.value, 0);

  const handleExportAll = () => {
    const sheets = [];

    if (profitLoss) {
      sheets.push({
        name: 'Umumiy',
        headers: ["Ko'rsatkich", "Qiymat (so'm)"],
        rows: [
          ['Jami tushum', formatNum(profitLoss.totalRevenue)],
          ['Jami xarajat', formatNum(profitLoss.totalCost)],
          ['Sof foyda', formatNum(profitLoss.netProfit)],
          ['Marjinallik (%)', profitLoss.totalRevenue ? Math.round(((profitLoss.netProfit || 0) / profitLoss.totalRevenue) * 100) : 0],
        ] as (string | number)[][],
        colWidths: [22, 18],
      });
    }

    if (salesByPeriod?.length) {
      sheets.push({
        name: 'Savdo dinamikasi',
        headers: ['Sana', "Savdo (so'm)", 'Savdolar soni'],
        rows: (salesByPeriod as any[]).map((s: any) => [s.date, formatNum(s.sales), s.count ?? 0]),
        colWidths: [14, 18, 16],
      });
    }

    if ((topProducts as any[])?.length) {
      sheets.push({
        name: 'Top tovarlar',
        headers: ['#', 'Tovar nomi', 'Sotilgan (dona)', "Tushum (so'm)", "Foyda (so'm)"],
        rows: (topProducts as any[]).map((p: any, i: number) => [
          i + 1, p.productName, p.quantitySold,
          formatNum(p.totalRevenue), formatNum(p.totalProfit),
        ]),
        colWidths: [4, 28, 16, 18, 18],
      });
    }

    if ((bySeller as any[])?.length) {
      sheets.push({
        name: 'Sotuvchilar',
        headers: ['Sotuvchi', 'Savdolar soni', "Jami tushum (so'm)", "O'rtacha savdo (so'm)"],
        rows: (bySeller as any[]).map((s: any) => [
          s.sellerName, s.salesCount,
          formatNum(s.totalAmount), formatNum(s.avgAmount),
        ]),
        colWidths: [20, 14, 20, 20],
      });
    }

    if (payData.length) {
      sheets.push({
        name: "To'lov turlari",
        headers: ["To'lov turi", "Summa (so'm)", 'Ulushi (%)'],
        rows: payData.map(d => [
          d.name,
          formatNum(d.value),
          Math.round((d.value / (payTotal || 1)) * 100),
        ]),
        colWidths: [14, 18, 14],
      });
    }

    if (!sheets.length) return;
    exportToExcel(sheets, `Hisobot_${from}_${to}`);
  };

  const handleExportTab = () => {
    if (activeTab === 'sales' && salesByPeriod?.length) {
      exportToExcel([{
        name: 'Savdo dinamikasi',
        headers: ['Sana', "Savdo (so'm)", 'Savdolar soni'],
        rows: (salesByPeriod as any[]).map((s: any) => [s.date, formatNum(s.sales), s.count ?? 0]),
        colWidths: [14, 18, 16],
      }], `Savdo_${from}_${to}`);
    } else if (activeTab === 'top' && (topProducts as any[])?.length) {
      exportToExcel([{
        name: 'Top tovarlar',
        headers: ['#', 'Tovar nomi', 'Sotilgan (dona)', "Tushum (so'm)", "Foyda (so'm)"],
        rows: (topProducts as any[]).map((p: any, i: number) => [
          i + 1, p.productName, p.quantitySold,
          formatNum(p.totalRevenue), formatNum(p.totalProfit),
        ]),
        colWidths: [4, 28, 16, 18, 18],
      }], `Top_tovarlar_${from}_${to}`);
    } else if (activeTab === 'seller' && (bySeller as any[])?.length) {
      exportToExcel([{
        name: 'Sotuvchilar',
        headers: ['Sotuvchi', 'Savdolar soni', "Jami tushum (so'm)", "O'rtacha savdo (so'm)"],
        rows: (bySeller as any[]).map((s: any) => [
          s.sellerName, s.salesCount,
          formatNum(s.totalAmount), formatNum(s.avgAmount),
        ]),
        colWidths: [20, 14, 20, 20],
      }], `Sotuvchilar_${from}_${to}`);
    } else if (activeTab === 'payment' && payData.length) {
      exportToExcel([{
        name: "To'lov turlari",
        headers: ["To'lov turi", "Summa (so'm)", 'Ulushi (%)'],
        rows: payData.map(d => [
          d.name,
          formatNum(d.value),
          Math.round((d.value / (payTotal || 1)) * 100),
        ]),
        colWidths: [14, 18, 14],
      }], `Tolov_turlari_${from}_${to}`);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-2xl font-bold">Hisobotlar</h1>
        <div className="flex items-center gap-3 flex-wrap">
          <DateRangePicker from={from} to={to} onFrom={setFrom} onTo={setTo} />
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportTab} className="gap-1.5">
              <Download className="w-4 h-4" />
              Joriy tab
            </Button>
            <Button size="sm" onClick={handleExportAll} className="gap-1.5">
              <Download className="w-4 h-4" />
              Hammasi xlsx
            </Button>
          </div>
        </div>
      </div>

      {/* Profit/Loss summary cards */}
      {loadingPL ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1,2,3].map(i => <Card key={i}><CardContent className="p-5 h-20 animate-pulse bg-muted/40 rounded" /></Card>)}
        </div>
      ) : profitLoss && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 bg-blue-100 rounded-full"><TrendingUp className="w-6 h-6 text-blue-600" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Jami tushum</p>
                <p className="text-2xl font-bold">{formatMoney(profitLoss.totalRevenue)}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 bg-orange-100 rounded-full"><TrendingDown className="w-6 h-6 text-orange-600" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Jami xarajat</p>
                <p className="text-2xl font-bold">{formatMoney(profitLoss.totalCost)}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className={`p-3 rounded-full ${(profitLoss.netProfit || 0) >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
                <TrendingUp className={`w-6 h-6 ${(profitLoss.netProfit || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Sof foyda</p>
                <p className={`text-2xl font-bold ${(profitLoss.netProfit || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {formatMoney(profitLoss.netProfit)}
                </p>
                {profitLoss.totalRevenue > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Marjinallik: {Math.round(((profitLoss.netProfit || 0) / profitLoss.totalRevenue) * 100)}%
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="sales">Savdo dinamikasi</TabsTrigger>
          <TabsTrigger value="top">Top tovarlar</TabsTrigger>
          <TabsTrigger value="seller">Sotuvchilar</TabsTrigger>
          <TabsTrigger value="payment">To'lov turlari</TabsTrigger>
          <TabsTrigger value="expenses">Xarajatlar</TabsTrigger>
        </TabsList>

        {/* SALES */}
        <TabsContent value="sales">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Davr bo'yicha savdo</CardTitle>
              {salesByPeriod?.length ? (
                <Button variant="outline" size="sm" onClick={handleExportTab} className="gap-1.5">
                  <Download className="w-3.5 h-3.5" />xlsx
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="h-[350px]">
              {loadingSales ? <div className="h-full flex items-center justify-center text-muted-foreground">Yuklanmoqda...</div> :
                !salesByPeriod?.length ? <div className="h-full flex items-center justify-center text-muted-foreground">Ma'lumot topilmadi</div> : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={salesByPeriod}>
                      <defs>
                        <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number) => [formatMoney(v), 'Savdo']} />
                      <Area type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={2} fill="url(#colorSales)" name="Savdo" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TOP PRODUCTS */}
        <TabsContent value="top">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Eng ko'p sotiladigan tovarlar (Top 10)</CardTitle>
              {(topProducts as any[])?.length ? (
                <Button variant="outline" size="sm" onClick={handleExportTab} className="gap-1.5">
                  <Download className="w-3.5 h-3.5" />xlsx
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {loadingTop ? <div className="py-12 text-center text-muted-foreground">Yuklanmoqda...</div> :
                !(topProducts as any[])?.length ? <div className="py-12 text-center text-muted-foreground">Ma'lumot topilmadi</div> : (
                  <div className="space-y-4">
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={topProducts as any[]} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                          <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                          <YAxis type="category" dataKey="productName" width={130} tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(v: number) => [formatMoney(v), 'Tushum']} />
                          <Bar dataKey="totalRevenue" fill="#2563eb" radius={[0, 4, 4, 0]} name="Tushum" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Tovar nomi</TableHead>
                          <TableHead className="text-right">Sotilgan</TableHead>
                          <TableHead className="text-right">Tushum</TableHead>
                          <TableHead className="text-right">Foyda</TableHead>
                          <TableHead className="text-right">Marjin</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(topProducts as any[]).map((p: any, i: number) => (
                          <TableRow key={i}>
                            <TableCell className="font-bold text-muted-foreground w-8">{i + 1}</TableCell>
                            <TableCell className="font-medium">{p.productName}</TableCell>
                            <TableCell className="text-right">{p.quantitySold} ta</TableCell>
                            <TableCell className="text-right font-medium">{formatMoney(p.totalRevenue)}</TableCell>
                            <TableCell className="text-right text-green-600 font-medium">{formatMoney(p.totalProfit)}</TableCell>
                            <TableCell className="text-right text-muted-foreground text-sm">
                              {p.totalRevenue > 0 ? Math.round((p.totalProfit / p.totalRevenue) * 100) : 0}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SELLERS */}
        <TabsContent value="seller">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Sotuvchilar bo'yicha</CardTitle>
              {(bySeller as any[])?.length ? (
                <Button variant="outline" size="sm" onClick={handleExportTab} className="gap-1.5">
                  <Download className="w-3.5 h-3.5" />xlsx
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {loadingSeller ? <div className="py-12 text-center text-muted-foreground">Yuklanmoqda...</div> :
                !(bySeller as any[])?.length ? <div className="py-12 text-center text-muted-foreground">Ma'lumot topilmadi</div> : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sotuvchi</TableHead>
                        <TableHead className="text-right">Savdolar soni</TableHead>
                        <TableHead className="text-right">Jami tushum</TableHead>
                        <TableHead className="text-right">O'rtacha savdo</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(bySeller as any[]).map((s: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">{s.sellerName}</TableCell>
                          <TableCell className="text-right">{s.salesCount} ta</TableCell>
                          <TableCell className="text-right font-bold">{formatMoney(s.totalAmount)}</TableCell>
                          <TableCell className="text-right text-muted-foreground">{formatMoney(s.avgAmount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* PAYMENT TYPES */}
        <TabsContent value="payment">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>To'lov turlari bo'yicha taqsimot</CardTitle>
              {payData.length ? (
                <Button variant="outline" size="sm" onClick={handleExportTab} className="gap-1.5">
                  <Download className="w-3.5 h-3.5" />xlsx
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {loadingPay ? <div className="py-12 text-center text-muted-foreground">Yuklanmoqda...</div> :
                !payData.length ? <div className="py-12 text-center text-muted-foreground">Ma'lumot topilmadi</div> : (
                  <div className="flex flex-col md:flex-row items-center gap-8">
                    <div className="h-[280px] w-full md:w-1/2">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={payData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100}
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                            {payData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                          <Tooltip formatter={(v: number) => formatMoney(v)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="w-full md:w-1/2 space-y-3">
                      {payData.map((d, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-lg border">
                          <div className="flex items-center gap-3">
                            <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                            <span className="font-medium">{d.name}</span>
                          </div>
                          <div className="text-right">
                            <div className="font-bold">{formatMoney(d.value)}</div>
                            <div className="text-xs text-muted-foreground">
                              {Math.round((d.value / (payTotal || 1)) * 100)}%
                            </div>
                          </div>
                        </div>
                      ))}
                      <div className="flex justify-between p-3 rounded-lg bg-muted/40 border font-bold">
                        <span>Jami</span>
                        <span>{formatMoney(payData.reduce((s, d) => s + d.value, 0))}</span>
                      </div>
                    </div>
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>
        {/* EXPENSES */}
        <TabsContent value="expenses">
          <ExpensesReport dateFrom={from} dateTo={to} onExport={handleExportTab} activeTab={activeTab} />
        </TabsContent>

      </Tabs>
    </div>
  );
}

function ExpensesReport({ dateFrom, dateTo, onExport, activeTab }: { dateFrom: string; dateTo: string; onExport: () => void; activeTab: string }) {
  const { data: expenses, isLoading } = useListExpenses({ dateFrom, dateTo });

  const CAT_COLORS_MAP: Record<string, string> = {
    'Ish haqi': '#2563eb', 'Ijara': '#7c3aed', 'Kommunal': '#d97706',
    'Transport': '#16a34a', 'Reklama': '#ec4899', 'Jihozlar': '#f97316', 'Boshqa': '#6b7280',
  };

  const byCategory: Record<string, number> = {};
  (expenses || []).forEach((e: Expense) => {
    const cat = e.category || 'Boshqa';
    byCategory[cat] = (byCategory[cat] || 0) + (e.amount || 0);
  });
  const catData = Object.entries(byCategory).map(([name, value]) => ({ name, value }));
  const total = catData.reduce((s, d) => s + d.value, 0);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {dateFrom} — {dateTo} oralig'idagi xarajatlar
        </p>
        {expenses?.length ? (
          <Button variant="outline" size="sm" onClick={onExport} className="gap-1.5">
            <Download className="w-3.5 h-3.5" />xlsx
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <Card><CardContent className="h-40 flex items-center justify-center text-muted-foreground">Yuklanmoqda...</CardContent></Card>
      ) : !expenses?.length ? (
        <Card><CardContent className="h-40 flex items-center justify-center text-muted-foreground">Bu davr uchun xarajatlar topilmadi</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Chart */}
          <Card className="lg:col-span-1">
            <CardHeader><CardTitle className="text-base">Kategoriyalar bo'yicha</CardTitle></CardHeader>
            <CardContent>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={catData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                      {catData.map((d, i) => (
                        <Cell key={i} fill={CAT_COLORS_MAP[d.name] || COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatMoney(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-3">
                {catData.map((d, i) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: CAT_COLORS_MAP[d.name] || COLORS[i % COLORS.length] }} />
                      <span>{d.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-medium">{formatMoney(d.value)}</span>
                      <span className="text-muted-foreground ml-1 text-xs">({Math.round((d.value / (total || 1)) * 100)}%)</span>
                    </div>
                  </div>
                ))}
                <div className="border-t pt-2 flex justify-between font-bold">
                  <span>Jami</span>
                  <span className="text-red-600">{formatMoney(total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Table */}
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-base">Xarajatlar ro'yxati</CardTitle></CardHeader>
            <CardContent className="p-0">
              <div className="max-h-[420px] overflow-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-background">
                    <TableRow>
                      <TableHead>Nomi</TableHead>
                      <TableHead>Kategoriya</TableHead>
                      <TableHead className="text-right">Summa</TableHead>
                      <TableHead>Sana</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {expenses.map((e: Expense) => (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium">{e.name}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">{e.category || '-'}</TableCell>
                        <TableCell className="text-right font-bold">{formatMoney(e.amount)}</TableCell>
                        <TableCell className="text-sm">{e.createdAt ? new Date(e.createdAt).toLocaleDateString('uz-UZ') : '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
