import React, { useState } from 'react';
import { useGetSettings, useActivateLicense, generateLicenseKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { Shield, Key, CheckCircle2, AlertTriangle, Clock, Copy, RefreshCw } from 'lucide-react';

function formatExpiry(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('uz-UZ', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

function daysLeft(dateStr: string | null | undefined): number {
  if (!dateStr) return 0;
  return Math.max(0, Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000));
}

// ─── Activation Screen (blocks the app when inactive/expired) ───────────────

export function ActivationGate({ children }: { children: React.ReactNode }) {
  const { data: settings, isLoading, refetch } = useGetSettings();
  const qc = useQueryClient();
  const [key, setKey] = useState('');
  const [activating, setActivating] = useState(false);
  const activateMutation = useActivateLicense();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <RefreshCw className="w-8 h-8 animate-spin" />
          <p>Yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  const status = settings?.licenseStatus;

  if (status === 'active') return <>{children}</>;

  const isExpired = status === 'expired';

  const handleActivate = async () => {
    if (!key.trim()) {
      toast({ title: 'Kalit kiriting', variant: 'destructive' });
      return;
    }
    setActivating(true);
    try {
      const res = await activateMutation.mutateAsync({ data: { key: key.trim() } });
      qc.invalidateQueries({ queryKey: ['/api/settings'] });
      await refetch();
      toast({ title: '✅ ' + res.message });
    } catch (e: any) {
      const msg = e?.response?.data?.error || "Kalit noto'g'ri yoki server xatosi";
      toast({ title: 'Aktivlashtirish xatosi', description: msg, variant: 'destructive' });
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Shield className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">{settings?.storeName || 'MarketPro POS'}</h1>
          <p className="text-blue-300 text-sm mt-1">Litsenziya boshqaruvi</p>
        </div>

        <Card className="border-0 shadow-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              {isExpired ? (
                <><AlertTriangle className="w-5 h-5 text-yellow-500" />Litsenziya muddati tugagan</>
              ) : (
                <><Key className="w-5 h-5 text-blue-600" />Dasturni aktivlashtiring</>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isExpired ? (
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
                <p className="font-medium">Litsenziya muddati tugagan</p>
                <p className="text-xs mt-0.5 text-yellow-700">Yangi kalit kiritib dasturni qayta aktivlashtiring</p>
              </div>
            ) : (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
                Dasturdan foydalanish uchun litsenziya kaliti kerak.
                Kalitni dasturchi bilan bog'lanib oling.
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Litsenziya kaliti</Label>
              <Input
                value={key}
                onChange={e => setKey(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === 'Enter' && handleActivate()}
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className="font-mono tracking-widest text-center text-base h-11"
                maxLength={19}
              />
              <p className="text-xs text-muted-foreground">Format: XXXX-XXXX-XXXX-XXXX</p>
            </div>

            <Button
              className="w-full h-11 text-base bg-blue-600 hover:bg-blue-700"
              onClick={handleActivate}
              disabled={activating || !key.trim()}
            >
              {activating ? (
                <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Tekshirilmoqda...</>
              ) : (
                <><CheckCircle2 className="w-4 h-4 mr-2" />Aktivlashtirish</>
              )}
            </Button>

            {(settings?.devPhone || settings?.devTelegram) && (
              <p className="text-center text-xs text-muted-foreground pt-1">
                Muammo bo'lsa:{' '}
                {settings.devPhone && <span className="font-medium">{settings.devPhone}</span>}
                {settings.devPhone && settings.devTelegram && ' · '}
                {settings.devTelegram && <span className="font-medium">{settings.devTelegram}</span>}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── License Status Card (for Settings page) ─────────────────────────────────

export function LicenseCard() {
  const { data: settings, refetch } = useGetSettings();
  const qc = useQueryClient();

  const [showActivate, setShowActivate] = useState(false);
  const [activateKey, setActivateKey] = useState('');
  const [activating, setActivating] = useState(false);
  const activateMutation = useActivateLicense();

  // Key generator state (developer-only)
  const [showGenerator, setShowGenerator] = useState(false);
  const [devSecret, setDevSecret] = useState('');
  const [genType, setGenType] = useState<'lifetime' | 'timed'>('lifetime');
  const [genDays, setGenDays] = useState(30);
  const [generatedKey, setGeneratedKey] = useState('');
  const [generating, setGenerating] = useState(false);

  const status = settings?.licenseStatus;
  const expiry = settings?.licenseExpiry;
  const type = settings?.licenseType;

  const handleActivate = async () => {
    if (!activateKey.trim()) {
      toast({ title: 'Kalit kiriting', variant: 'destructive' });
      return;
    }
    setActivating(true);
    try {
      const res = await activateMutation.mutateAsync({ data: { key: activateKey.trim() } });
      qc.invalidateQueries({ queryKey: ['/api/settings'] });
      await refetch();
      toast({ title: '✅ ' + res.message });
      setActivateKey('');
      setShowActivate(false);
    } catch (e: any) {
      const msg = e?.response?.data?.error || "Kalit noto'g'ri";
      toast({ title: 'Xato', description: msg, variant: 'destructive' });
    } finally {
      setActivating(false);
    }
  };

  const handleGenerate = async () => {
    if (!devSecret.trim()) {
      toast({ title: 'Developer sirini kiriting', variant: 'destructive' });
      return;
    }
    setGenerating(true);
    try {
      const res = await generateLicenseKey({
        devSecret,
        type: genType,
        days: genType === 'timed' ? genDays : undefined,
      });
      setGeneratedKey(res.key);
      toast({ title: '✅ Kalit yaratildi' });
    } catch (e: any) {
      const msg = e?.response?.data?.error || "Xato. Developer siri noto'g'ri bo'lishi mumkin.";
      toast({ title: 'Xato', description: msg, variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const copyKey = (k: string) => {
    navigator.clipboard.writeText(k);
    toast({ title: '📋 Kalit nusxalandi' });
  };

  const statusBadge = () => {
    if (status === 'active' && type === 'lifetime')
      return <Badge className="bg-green-100 text-green-800 border-green-200 hover:bg-green-100">✅ Cheksiz (Lifetime)</Badge>;
    if (status === 'active' && type === 'timed')
      return <Badge className="bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-100">⏳ Muddatli · {daysLeft(expiry)} kun qoldi</Badge>;
    if (status === 'expired')
      return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100">⚠️ Muddati tugagan</Badge>;
    return <Badge className="bg-red-100 text-red-800 border-red-200 hover:bg-red-100">🔴 Aktivlanmagan</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          Litsenziya
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="text-sm text-muted-foreground mb-1">Holat</p>
            {statusBadge()}
          </div>
          {status === 'active' && type === 'timed' && expiry && (
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Muddat tugaydi</p>
              <div className="flex items-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-blue-500" />
                <span className="text-sm font-medium">{formatExpiry(expiry)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => setShowActivate(v => !v)}>
            <Key className="w-3.5 h-3.5 mr-1.5" />
            {status === 'active' ? 'Kalitni yangilash' : 'Aktivlashtirish'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowGenerator(v => !v)}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Kalit yaratish
          </Button>
        </div>

        {/* Activate form */}
        {showActivate && (
          <div className="space-y-3 p-3 border rounded-lg bg-muted/30">
            <p className="text-sm font-medium">Kalit kiritish</p>
            <div className="flex gap-2">
              <Input
                value={activateKey}
                onChange={e => setActivateKey(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === 'Enter' && handleActivate()}
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className="font-mono tracking-widest"
                maxLength={19}
              />
              <Button onClick={handleActivate} disabled={activating} size="sm" className="shrink-0">
                {activating ? '...' : 'Aktiv'}
              </Button>
            </div>
          </div>
        )}

        {/* Developer key generator */}
        {showGenerator && (
          <div className="space-y-3 p-3 border rounded-lg bg-orange-50/50">
            <p className="text-sm font-medium text-orange-800">Kalit generatsiyasi (dasturchi uchun)</p>

            <div className="space-y-1.5">
              <Label className="text-xs">Developer siri</Label>
              <Input
                type="password"
                value={devSecret}
                onChange={e => setDevSecret(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Tur</Label>
                <div className="flex gap-1">
                  {(['lifetime', 'timed'] as const).map(t => (
                    <button key={t} onClick={() => setGenType(t)}
                      className={`flex-1 py-1.5 rounded text-xs font-medium border transition-colors ${genType === t ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted border-border'}`}>
                      {t === 'lifetime' ? 'Cheksiz' : 'Muddatli'}
                    </button>
                  ))}
                </div>
              </div>
              {genType === 'timed' && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Kun soni</Label>
                  <div className="flex gap-1 flex-wrap">
                    {[30, 90, 180, 365].map(d => (
                      <button key={d} onClick={() => setGenDays(d)}
                        className={`px-2 py-1 rounded text-xs border transition-colors ${genDays === d ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted border-border'}`}>
                        {d}k
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Button onClick={handleGenerate} disabled={generating} size="sm" className="w-full">
              {generating
                ? <><RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />Yaratilmoqda...</>
                : <><Key className="w-3.5 h-3.5 mr-1.5" />Kalit yaratish</>}
            </Button>

            {generatedKey && (
              <div className="p-3 bg-white border-2 border-green-300 rounded-lg">
                <p className="text-xs text-muted-foreground mb-1">Yaratilgan kalit:</p>
                <div className="flex items-center gap-2">
                  <code className="font-mono text-base font-bold text-green-700 tracking-widest flex-1 break-all">
                    {generatedKey}
                  </code>
                  <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={() => copyKey(generatedKey)}>
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">
                  {genType === 'lifetime' ? '♾️ Cheksiz litsenziya' : `⏳ ${genDays} kunlik litsenziya`}
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
