import React from 'react';
import { useGetSettings } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Store, Phone, Mail, Globe, Code2, Shield, Zap,
  Package, Users, BarChart3, Warehouse, CreditCard, HeartHandshake,
  MessageCircle, Info
} from 'lucide-react';

const FEATURES = [
  { icon: CartIcon, label: 'Savdo (POS)', desc: 'Tez va qulay savdo oynasi, shtrix kod, qidiruv' },
  { icon: Package, label: 'Tovar boshqaruvi', desc: 'Kategoriya, narx, qoldiq, shtrix va QR kod' },
  { icon: Warehouse, label: 'Ombor hisobi', desc: 'Kirim/Chiqim, yetkazuvchi qarzlari' },
  { icon: Users, label: 'Mijozlar CRM', desc: 'Mijoz bazasi, xarid tarixi, qarzdorlik' },
  { icon: CreditCard, label: 'Qarz tizimi', desc: "Naqd, karta, Click va qarz to'lash" },
  { icon: BarChart3, label: 'Hisobotlar', desc: 'Savdo dinamikasi, foyda, xarajatlar' },
];

function CartIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
    </svg>
  );
}

function ContactItem({ icon: Icon, label, value, href }: { icon: React.ElementType; label: string; value: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/40 transition-colors group"
    >
      <div className="p-2 bg-primary/10 rounded-lg flex-shrink-0">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium group-hover:text-primary transition-colors truncate">{value}</p>
      </div>
    </a>
  );
}

export default function About() {
  const { data: settings } = useGetSettings();

  const hasDevInfo = settings?.devName || settings?.devPhone || settings?.devEmail || settings?.devTelegram || settings?.devWebsite;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold">Dastur haqida</h1>

      {/* App card */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="p-6 flex items-start gap-6">
          <div className="p-4 bg-primary/10 rounded-2xl flex-shrink-0">
            {settings?.logoUrl ? (
              <img src={settings.logoUrl} alt="Logo" className="w-14 h-14 object-contain rounded-xl" />
            ) : (
              <Store className="w-14 h-14 text-primary" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-2xl font-bold">{settings?.storeName || 'MarketPro POS'}</h2>
              <Badge variant="secondary" className="text-xs">v1.0.0</Badge>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">Oziq-ovqat do'konlari uchun kassa va ombor boshqaruv tizimi</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Badge variant="outline" className="gap-1"><Zap className="w-3 h-3 text-yellow-500" />O'zbek tili</Badge>
              <Badge variant="outline" className="gap-1"><Shield className="w-3 h-3 text-green-500" />Rol tizimi</Badge>
              <Badge variant="outline" className="gap-1"><Code2 className="w-3 h-3 text-blue-500" />React + Node.js</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Developer info — only shown if filled in settings */}
      {hasDevInfo ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-primary" />
              Dasturchi haqida
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {settings?.devName && (
              <>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center text-white text-lg font-bold flex-shrink-0">
                    {settings.devName.charAt(0).toUpperCase()}
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-bold text-lg">{settings.devName}</p>
                    {settings.devDescription && (
                      <p className="text-muted-foreground text-sm">{settings.devDescription}</p>
                    )}
                  </div>
                </div>
                <Separator />
              </>
            )}
            {!settings?.devName && settings?.devDescription && (
              <p className="text-muted-foreground text-sm">{settings.devDescription}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {settings?.devPhone && (
                <ContactItem icon={Phone} label="Telefon" value={settings.devPhone} href={`tel:${settings.devPhone}`} />
              )}
              {settings?.devEmail && (
                <ContactItem icon={Mail} label="Email" value={settings.devEmail} href={`mailto:${settings.devEmail}`} />
              )}
              {settings?.devTelegram && (
                <ContactItem
                  icon={MessageCircle}
                  label="Telegram"
                  value={settings.devTelegram}
                  href={`https://t.me/${settings.devTelegram.replace('@', '')}`}
                />
              )}
              {settings?.devWebsite && (
                <ContactItem
                  icon={Globe}
                  label="Veb-sayt"
                  value={settings.devWebsite}
                  href={settings.devWebsite.startsWith('http') ? settings.devWebsite : `https://${settings.devWebsite}`}
                />
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="p-6 flex items-center gap-4 text-muted-foreground">
            <Info className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">Dasturchi ma'lumotlari hali kiritilmagan. <span className="font-medium text-primary">Sozlamalar</span> sahifasida "Dasturchi ma'lumotlari" bo'limini to'ldiring.</p>
          </CardContent>
        </Card>
      )}

      {/* Features */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary" />
            Imkoniyatlar
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FEATURES.map((f, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/40 transition-colors">
                <div className="p-2 bg-primary/10 rounded-lg flex-shrink-0">
                  <f.icon className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">{f.label}</p>
                  <p className="text-xs text-muted-foreground">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Roles */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Foydalanuvchi rollari
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { role: 'Admin', color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300', desc: "Barcha funksiyalarga to'liq kirish huquqi" },
              { role: 'Direktor', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300', desc: 'Hisobotlar, mijozlar, qarzlar, ombor' },
              { role: 'Sotuvchi', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300', desc: 'Faqat savdo oynasi va cheklar' },
              { role: 'Omborchi', color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300', desc: 'Tovarlar, kategoriyalar, ombor harakati' },
            ].map((r, i) => (
              <div key={i} className="flex items-center gap-3 py-2 border-b last:border-0">
                <Badge className={`${r.color} border-0 font-medium`}>{r.role}</Badge>
                <span className="text-sm text-muted-foreground">{r.desc}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground pb-4">
        © 2024–2026 {settings?.devName || 'MarketPro POS'}. Barcha huquqlar himoyalangan.
      </p>
    </div>
  );
}
