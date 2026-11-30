import React from 'react';
import { useGetDashboardStats } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney } from '@/lib/utils';
import { Wallet, TrendingUp, PackageOpen, AlertCircle, CreditCard, Banknote } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line
} from 'recharts';

function calcTrend(today: number, yesterday: number): string {
  if (yesterday === 0) return today > 0 ? '+100%' : '';
  const pct = Math.round(((today - yesterday) / yesterday) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export default function Dashboard() {
  const { data: stats, isLoading } = useGetDashboardStats();

  if (isLoading || !stats) {
    return (
      <div className="p-6 space-y-6">
        <h1 className="text-2xl font-bold">Bosh sahifa</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i}>
              <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
              <CardContent><Skeleton className="h-8 w-32" /></CardContent>
            </Card>
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const salesTrend = calcTrend(stats.todaySales, stats.yesterdaySales);
  const profitTrend = calcTrend(stats.todayProfit, stats.yesterdayProfit);
  const salesTrendPositive = stats.todaySales >= stats.yesterdaySales;
  const profitTrendPositive = stats.todayProfit >= stats.yesterdayProfit;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Bosh sahifa</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Bugungi tushum" 
          value={formatMoney(stats.todaySales)} 
          icon={Wallet} 
          trend={salesTrend}
          trendPositive={salesTrendPositive}
        />
        <StatCard 
          title="Bugungi foyda" 
          value={formatMoney(stats.todayProfit)} 
          icon={TrendingUp} 
          trend={profitTrend}
          trendPositive={profitTrendPositive}
        />
        <StatCard 
          title="Jami tovarlar" 
          value={stats.totalProducts.toString()} 
          icon={PackageOpen} 
        />
        <StatCard 
          title="Kam qolganlar" 
          value={stats.lowStockCount.toString()} 
          icon={AlertCircle} 
          alert={stats.lowStockCount > 0}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Haftalik savdo dinamikasi</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.weeklyChart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip 
                  formatter={(value: number) => formatMoney(value)}
                  labelStyle={{ color: '#000' }}
                />
                <Line yAxisId="left" type="monotone" dataKey="sales" name="Savdo" stroke="#2563eb" strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="profit" name="Foyda" stroke="#16a34a" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bugungi to'lov turlari</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="flex items-center gap-3">
                <Banknote className="w-5 h-5 text-green-600" />
                <span className="font-medium">Naqd</span>
              </div>
              <span className="font-bold">{formatMoney(stats.todayCash)}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="flex items-center gap-3">
                <CreditCard className="w-5 h-5 text-blue-600" />
                <span className="font-medium">Karta</span>
              </div>
              <span className="font-bold">{formatMoney(stats.todayCard)}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-blue-400" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z"/></svg>
                <span className="font-medium">Click</span>
              </div>
              <span className="font-bold">{formatMoney(stats.todayClick)}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-600" />
                <span className="font-medium text-red-600">Jami qarz</span>
              </div>
              <span className="font-bold text-red-600">{formatMoney(stats.totalDebt)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  title, value, icon: Icon, trend, trendPositive, alert
}: {
  title: string;
  value: string;
  icon: any;
  trend?: string;
  trendPositive?: boolean;
  alert?: boolean;
}) {
  const trendClass = trendPositive
    ? 'text-green-600 bg-green-100 dark:bg-green-900/30'
    : 'text-red-600 bg-red-100 dark:bg-red-900/30';

  return (
    <Card className={alert ? "border-red-200 dark:border-red-800" : ""}>
      <CardContent className="p-6 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <div className="flex items-center gap-2 mt-2">
            <h3 className={`text-2xl font-bold ${alert ? 'text-red-600' : ''}`}>{value}</h3>
            {trend && <span className={`text-xs font-medium px-2 py-0.5 rounded ${trendClass}`}>{trend}</span>}
          </div>
        </div>
        <div className={`p-3 rounded-full ${alert ? 'bg-red-100 text-red-600 dark:bg-red-900/30' : 'bg-primary/10 text-primary'}`}>
          <Icon className="w-6 h-6" />
        </div>
      </CardContent>
    </Card>
  );
}
