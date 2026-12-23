import React, { useState, useEffect, useRef } from 'react';
import { useGetSettings, useUpdateSettings, getGetSettingsQueryKey } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Save, Store, Phone, MapPin, FileText, AlertCircle, Upload, X, Image, Code2, Mail, Globe, MessageCircle } from 'lucide-react';
import { LicenseCard } from '@/components/ActivationGate';

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const update = useUpdateSettings();
  const qc = useQueryClient();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    storeName: '',
    storePhone: '',
    storeAddress: '',
    receiptFooter: '',
    lowStockThreshold: 5,
    logoUrl: '',
    devName: '',
    devPhone: '',
    devEmail: '',
    devTelegram: '',
    devWebsite: '',
    devDescription: '',
  });

  useEffect(() => {
    if (settings) {
      setForm({
        storeName: settings.storeName || '',
        storePhone: settings.storePhone || '',
        storeAddress: settings.storeAddress || '',
        receiptFooter: settings.receiptFooter || '',
        lowStockThreshold: settings.lowStockThreshold || 5,
        logoUrl: settings.logoUrl || '',
        devName: settings.devName || '',
        devPhone: settings.devPhone || '',
        devEmail: settings.devEmail || '',
        devTelegram: settings.devTelegram || '',
        devWebsite: settings.devWebsite || '',
        devDescription: settings.devDescription || '',
      });
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      await update.mutateAsync({ data: form });
      qc.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
      toast({ title: 'Sozlamalar saqlandi' });
    } catch {
      toast({ title: 'Xato', variant: 'destructive' });
    }
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      toast({ title: 'Xato', description: "Logo 500 KB dan kichik bo'lishi kerak", variant: 'destructive' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm(p => ({ ...p, logoUrl: reader.result as string }));
    reader.readAsDataURL(file);
  };

  if (isLoading) return <div className="p-6 text-muted-foreground">Yuklanmoqda...</div>;

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold">Sozlamalar</h1>

      {/* Logo va dastur nomi */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Image className="w-5 h-5" />Do'kon logosi va nomi</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 rounded-xl border-2 border-dashed border-muted-foreground/30 flex items-center justify-center bg-muted/20 flex-shrink-0 overflow-hidden">
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="Logo" className="w-full h-full object-contain p-1" />
              ) : (
                <Store className="w-8 h-8 text-muted-foreground/40" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <p className="text-sm font-medium">Logo rasmi</p>
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={() => logoInputRef.current?.click()} className="gap-1.5">
                  <Upload className="w-3.5 h-3.5" />Rasm yuklash
                </Button>
                {form.logoUrl && (
                  <Button variant="ghost" size="sm" onClick={() => setForm(p => ({ ...p, logoUrl: '' }))} className="gap-1.5 text-red-600 hover:bg-red-50">
                    <X className="w-3.5 h-3.5" />O'chirish
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">PNG, JPG — maksimal 500 KB. Sidebar va cheklarda ko'rinadi.</p>
              <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoFile} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-2"><Store className="w-4 h-4" />Do'kon / Dastur nomi</Label>
            <Input
              value={form.storeName}
              onChange={e => setForm(p => ({ ...p, storeName: e.target.value }))}
              placeholder="MarketPro POS"
            />
            <p className="text-xs text-muted-foreground">Bu nom sidebar, login sahifasi va cheklarida ko'rinadi</p>
          </div>
        </CardContent>
      </Card>

      {/* Aloqa ma'lumotlari */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Phone className="w-5 h-5" />Aloqa ma'lumotlari</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="flex items-center gap-2"><Phone className="w-4 h-4" />Telefon raqami</Label>
            <Input value={form.storePhone} onChange={e => setForm(p => ({ ...p, storePhone: e.target.value }))} placeholder="+998 xx xxx xx xx" />
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-2"><MapPin className="w-4 h-4" />Manzil</Label>
            <Input value={form.storeAddress} onChange={e => setForm(p => ({ ...p, storeAddress: e.target.value }))} placeholder="Shahar, ko'cha, uy" />
          </div>
        </CardContent>
      </Card>

      {/* Chek sozlamalari */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="w-5 h-5" />Chek sozlamalari</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-1.5">
            <Label>Chek pastki qismi (footer)</Label>
            <Input value={form.receiptFooter} onChange={e => setForm(p => ({ ...p, receiptFooter: e.target.value }))} placeholder="Xaridingiz uchun rahmat!" />
          </div>
        </CardContent>
      </Card>

      {/* Ombor */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><AlertCircle className="w-5 h-5" />Ombor sozlamalari</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-1.5">
            <Label>Kam qolish chegarasi (dona)</Label>
            <Input type="number" value={form.lowStockThreshold} onChange={e => setForm(p => ({ ...p, lowStockThreshold: Number(e.target.value) }))} min={1} />
            <p className="text-xs text-muted-foreground">Agar tovar miqdori bu raqamdan kam bo'lsa, ogohlantirish ko'rsatiladi</p>
          </div>
        </CardContent>
      </Card>

      {/* Dasturchi ma'lumotlari */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Code2 className="w-5 h-5" />Dasturchi ma'lumotlari</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">"Dastur haqida" sahifasida ko'rinadigan ma'lumotlar</p>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-2"><Store className="w-4 h-4" />Dasturchi / Kompaniya nomi</Label>
            <Input value={form.devName} onChange={e => setForm(p => ({ ...p, devName: e.target.value }))} placeholder="Dev Studio UZ" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-2"><Phone className="w-4 h-4" />Telefon</Label>
              <Input value={form.devPhone} onChange={e => setForm(p => ({ ...p, devPhone: e.target.value }))} placeholder="+998 90 123 45 67" />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-2"><Mail className="w-4 h-4" />Email</Label>
              <Input value={form.devEmail} onChange={e => setForm(p => ({ ...p, devEmail: e.target.value }))} placeholder="info@example.uz" />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-2"><MessageCircle className="w-4 h-4" />Telegram</Label>
              <Input value={form.devTelegram} onChange={e => setForm(p => ({ ...p, devTelegram: e.target.value }))} placeholder="@username" />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-2"><Globe className="w-4 h-4" />Veb-sayt</Label>
              <Input value={form.devWebsite} onChange={e => setForm(p => ({ ...p, devWebsite: e.target.value }))} placeholder="example.uz" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Qo'shimcha ma'lumot</Label>
            <Textarea
              value={form.devDescription}
              onChange={e => setForm(p => ({ ...p, devDescription: e.target.value }))}
              placeholder="Muammo yoki savollar bo'lsa bog'laning..."
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Litsenziya */}
      <LicenseCard />

      <Button onClick={handleSave} disabled={update.isPending} className="w-full" size="lg">
        <Save className="w-4 h-4 mr-2" />
        {update.isPending ? 'Saqlanmoqda...' : 'Saqlash'}
      </Button>
    </div>
  );
}
