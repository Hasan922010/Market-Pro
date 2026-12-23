import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  useListProducts, useCreateProduct, useUpdateProduct, useDeleteProduct,
  useListCategories, useListSuppliers, useListStockMovements,
  Product, CreateProductBody, StockMovement, getListProductsQueryKey, getListStockMovementsQueryKey
} from '@workspace/api-client-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatMoney } from '@/lib/utils';
import { MoneyInput } from '@/components/MoneyInput';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Search, Plus, Edit, Trash, Package, QrCode, Printer, RefreshCw, Minus, FileUp, Download, CheckCircle, XCircle, Loader2, History, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { QRCodeSVG } from 'qrcode.react';
import Barcode from 'react-barcode';
import { exportToExcel, formatNum } from '@/lib/excel';

const UNITS = ['dona', 'kg', 'litr', 'quti'];
const COPY_OPTIONS = [1, 2, 4, 5, 8, 10, 20, 50];

const MOVEMENT_TYPE_LABEL: Record<string, string> = {
  kirim: 'Kirim', chiqim: 'Chiqim', sale: 'Sotuv', adjustment: 'Tuzatish', return: 'Qaytarish',
};
const MOVEMENT_TYPE_COLOR: Record<string, string> = {
  kirim: 'bg-green-100 text-green-800', chiqim: 'bg-red-100 text-red-800',
  sale: 'bg-blue-100 text-blue-800', adjustment: 'bg-yellow-100 text-yellow-800',
  return: 'bg-purple-100 text-purple-800',
};

function ProductHistoryDialog({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const params = product ? { productId: product.id } : undefined;
  const { data: movements, isLoading } = useListStockMovements(
    params,
    { query: { enabled: !!product, queryKey: getListStockMovementsQueryKey(params) } }
  );

  const items = (movements as StockMovement[] | undefined) ?? [];
  const sorted = [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600" />
            {product?.name} — harakati tarixi
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Joriy qoldiq: <span className="font-semibold text-foreground">{product?.quantity} {product?.unit}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">Yuklanmoqda...</div>
          ) : !sorted.length ? (
            <div className="py-12 text-center text-muted-foreground">
              <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
              Harakatlar tarixi topilmadi
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tur</TableHead>
                  <TableHead className="text-right">Miqdor</TableHead>
                  <TableHead className="text-right">Oldin</TableHead>
                  <TableHead className="text-right">Keyin</TableHead>
                  <TableHead>Izoh</TableHead>
                  <TableHead>Sana</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((m: StockMovement) => {
                  const isIn = m.type === 'kirim';
                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <Badge variant="outline" className={MOVEMENT_TYPE_COLOR[m.type] || ''}>
                          <span className="flex items-center gap-1">
                            {isIn ? <ArrowDownCircle className="w-3 h-3" /> : <ArrowUpCircle className="w-3 h-3" />}
                            {MOVEMENT_TYPE_LABEL[m.type] || m.type}
                          </span>
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-right font-bold ${isIn ? 'text-green-600' : 'text-red-600'}`}>
                        {isIn ? '+' : '-'}{m.quantity}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm">
                        {m.previousQuantity ?? '—'}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium">
                        {m.newQuantity ?? '—'}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[140px] truncate">
                        {m.note || '—'}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleDateString('uz-UZ')}
                        <span className="text-xs text-muted-foreground ml-1">
                          {new Date(m.createdAt).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
        <div className="border-t pt-3 flex justify-between items-center text-sm">
          <span className="text-muted-foreground">Jami {sorted.length} ta harakat</span>
          <div className="flex gap-4 text-xs">
            <span className="text-green-600 font-medium">
              +{sorted.filter(m => m.type === 'kirim').reduce((s, m) => s + m.quantity, 0)} kirim
            </span>
            <span className="text-red-600 font-medium">
              -{sorted.filter(m => m.type !== 'kirim').reduce((s, m) => s + m.quantity, 0)} chiqim
            </span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Yopish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type PaperSize = {
  id: string;
  label: string;
  sublabel: string;
  widthMm: number;
  heightMm: number;
  cols: number;
  barcodeH: number;
  qrSize: number;
  nameFontPx: number;
  priceFontPx: number;
  thermal: boolean;
};

const PAPER_SIZES: PaperSize[] = [
  { id: 'a4',      label: 'A4 — 210×297mm (4 ustun)',          widthMm: 210, heightMm: 297, cols: 4, barcodeH: 50, qrSize: 80, nameFontPx: 11, priceFontPx: 14, thermal: false, sublabel: '' },
  { id: 'xp40x30', label: 'Xprinter — 40×30mm (termik)',        widthMm: 40,  heightMm: 30,  cols: 1, barcodeH: 14, qrSize: 18, nameFontPx: 6,  priceFontPx: 8,  thermal: true,  sublabel: '' },
  { id: 'xp58x40', label: 'Xprinter — 58×40mm (termik)',        widthMm: 58,  heightMm: 40,  cols: 1, barcodeH: 22, qrSize: 24, nameFontPx: 8,  priceFontPx: 10, thermal: true,  sublabel: '' },
  { id: 'xp58x30', label: 'Xprinter — 58×30mm (termik, kichik)', widthMm: 58, heightMm: 30,  cols: 1, barcodeH: 16, qrSize: 20, nameFontPx: 7,  priceFontPx: 9,  thermal: true,  sublabel: '' },
  { id: 'xp80x50', label: 'Xprinter — 80×50mm (termik)',        widthMm: 80,  heightMm: 50,  cols: 1, barcodeH: 30, qrSize: 34, nameFontPx: 10, priceFontPx: 12, thermal: true,  sublabel: '' },
  { id: 'xp80x60', label: 'Xprinter — 80×60mm (termik, katta)', widthMm: 80,  heightMm: 60,  cols: 1, barcodeH: 38, qrSize: 42, nameFontPx: 11, priceFontPx: 13, thermal: true,  sublabel: '' },
];

function generateEAN13(): string {
  const prefix = '869';
  const mid = String(Date.now()).slice(-6) + String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  const digits = (prefix + mid).split('').map(Number);
  const sum = digits.reduce((acc, d, i) => acc + (i % 2 === 0 ? d : d * 3), 0);
  const check = (10 - (sum % 10)) % 10;
  return prefix + mid + check;
}

// empty form factory
const emptyForm = (): Partial<CreateProductBody> => ({
  name: '', barcode: generateEAN13(), categoryId: undefined, supplierId: undefined,
  purchasePrice: 0, salePrice: 0, quantity: 0,
  unit: 'dona', lowStockThreshold: 5, expiryDate: '',
});

function PrintDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const [copies, setCopies] = useState(1);
  const [type, setType] = useState<'barcode' | 'qr'>(product.barcode ? 'barcode' : 'qr');
  const [paperId, setPaperId] = useState('a4');

  const paper = PAPER_SIZES.find(p => p.id === paperId) ?? PAPER_SIZES[0];
  const hasBarcode = !!product.barcode;
  const codeVal = product.barcode || String(product.id);

  // Preview dimensions scaled for UI
  const previewScale = paper.thermal ? 2.8 : 1.5;
  const previewW = Math.round(paper.widthMm * previewScale);

  const handlePrint = () => {
    const labelInner = (i: number) => type === 'barcode' && product.barcode
      ? `<svg id="bc-${i}"></svg><div class="bc-num">${product.barcode}</div>`
      : `<canvas id="qr-${i}" data-value="${codeVal}"></canvas>`;

    const labels = Array.from({ length: copies }, (_, i) => `
      <div class="label">
        <div class="lname">${product.name}</div>
        ${labelInner(i)}
        <div class="lprice">${formatMoney(product.salePrice)}</div>
      </div>`).join('');

    const pageSize = paper.thermal
      ? `@page { size: ${paper.widthMm}mm ${paper.heightMm}mm; margin: 1mm; }`
      : `@page { size: A4 portrait; margin: 8mm; }`;

    const gridCols = paper.thermal ? '1fr' : `repeat(${paper.cols}, 1fr)`;
    const gap = paper.thermal ? '0' : '6px';
    const border = paper.thermal ? 'none' : '1px solid #ccc';
    const borderRadius = paper.thermal ? '0' : '4px';
    const padding = paper.thermal
      ? `${Math.max(1, paper.heightMm * 0.04)}mm ${Math.max(1, paper.widthMm * 0.03)}mm`
      : '8px 6px';

    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Yorliq</title>
<script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"><\/script>
<script src="https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js"><\/script>
<style>
  ${pageSize}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; background: ${paper.thermal ? '#fff' : '#f0f0f0'}; }
  .actions { padding: 12px; text-align: center; background: #f0f0f0; border-bottom: 1px solid #ddd; }
  .actions button { padding: 8px 28px; font-size: 14px; border: none; border-radius: 5px; cursor: pointer; margin: 0 4px; }
  .btn-print { background: #2563eb; color: #fff; }
  .btn-close { background: #6b7280; color: #fff; }
  .grid { display: grid; grid-template-columns: ${gridCols}; gap: ${gap}; padding: ${paper.thermal ? '0' : '8px'}; }
  .label { border: ${border}; border-radius: ${borderRadius}; padding: ${padding}; text-align: center; page-break-inside: avoid; break-inside: avoid; background: #fff; ${paper.thermal ? `width:${paper.widthMm - 2}mm; height:${paper.heightMm - 2}mm; overflow:hidden;` : ''} }
  .lname { font-size: ${paper.nameFontPx}px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-bottom: 1px; }
  .lprice { font-size: ${paper.priceFontPx}px; font-weight: 700; color: #111; margin-top: 1px; }
  .bc-num { font-size: ${Math.max(6, paper.nameFontPx - 2)}px; color: #444; }
  canvas, svg { max-width: 100%; display: block; margin: 0 auto; }
  @media print {
    body { background: #fff; }
    .actions { display: none; }
    .grid { padding: 0; gap: ${paper.thermal ? '0' : '4px'}; }
  }
</style></head><body>
<div class="actions">
  <button class="btn-print" onclick="window.print()">🖨️ Chop etish</button>
  <button class="btn-close" onclick="window.close()">✕ Yopish</button>
  <span style="margin-left:12px;font-size:12px;color:#555">${paper.label} ${paper.sublabel} • ${copies} dona</span>
</div>
<div class="grid">${labels}</div>
<script>
window.onload = function() {
  ${type === 'barcode' && product.barcode ? `
    document.querySelectorAll('svg[id^="bc-"]').forEach(function(svg) {
      try { JsBarcode(svg, '${product.barcode}', {width:${paper.thermal ? 1.0 : 1.5},height:${paper.barcodeH},fontSize:0,displayValue:false,margin:1}); } catch(e) {}
    });` : `
    document.querySelectorAll('canvas[id^="qr-"]').forEach(function(c) {
      QRCode.toCanvas(c, c.dataset.value||'${codeVal}', {width:${paper.qrSize},margin:1}, function(){});
    });`}
  setTimeout(function(){ window.print(); }, 700);
};
<\/script></body></html>`);
    win.document.close();
    win.focus();
  };

  return (
    <div className="space-y-4">
      {/* Kod turi */}
      <div>
        <Label className="text-xs text-muted-foreground mb-1.5 block">Kod turi</Label>
        <div className="flex rounded-lg border overflow-hidden">
          {hasBarcode && (
            <button
              className={`flex-1 py-2 text-sm font-medium transition-colors ${type === 'barcode' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/50 text-muted-foreground'}`}
              onClick={() => setType('barcode')}
            >📊 Shtrix kod</button>
          )}
          <button
            className={`flex-1 py-2 text-sm font-medium transition-colors ${type === 'qr' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/50 text-muted-foreground'}`}
            onClick={() => setType('qr')}
          >⬛ QR kod</button>
        </div>
      </div>

      {/* Qog'oz o'lchami */}
      <div>
        <Label className="text-xs text-muted-foreground mb-1.5 block">Qog'oz o'lchami</Label>
        <Select value={paperId} onValueChange={setPaperId}>
          <SelectTrigger className="h-9 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAPER_SIZES.map(ps => (
              <SelectItem key={ps.id} value={ps.id}>
                {ps.thermal ? '🔥' : '📄'} {ps.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {paper.thermal && (
          <p className="text-xs text-orange-600 mt-1.5">
            🔥 Printer sozlamalarida ham shu o'lchamni tanlang: <span className="font-semibold">{paper.widthMm}×{paper.heightMm}mm</span>
          </p>
        )}
      </div>

      {/* Ko'rib olish */}
      <div>
        <Label className="text-xs text-muted-foreground mb-1.5 block">Ko'rib olish</Label>
        <div className="border rounded-lg p-3 bg-muted/20 flex justify-center">
          <div
            className="bg-white border shadow-sm text-center"
            style={{ width: previewW, padding: paper.thermal ? '4px 3px' : '10px 8px', borderRadius: paper.thermal ? 2 : 8 }}
          >
            <p style={{ fontSize: paper.nameFontPx + 1, fontWeight: 700, marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {product.name}
            </p>
            {type === 'barcode' && product.barcode ? (
              <>
                <div className="flex justify-center">
                  <Barcode value={product.barcode} width={paper.thermal ? 0.9 : 1.2} height={paper.barcodeH} fontSize={0} displayValue={false} margin={1} />
                </div>
                <p style={{ fontSize: Math.max(6, paper.nameFontPx - 2), color: '#666', marginTop: 1 }} className="font-mono">{product.barcode}</p>
              </>
            ) : (
              <div className="flex justify-center my-1">
                <QRCodeSVG value={codeVal} size={paper.qrSize} level="M" />
              </div>
            )}
            <p style={{ fontSize: paper.priceFontPx + 1, fontWeight: 700, color: '#1d4ed8', marginTop: 2 }}>
              {formatMoney(product.salePrice)}
            </p>
          </div>
        </div>
      </div>

      {/* Miqdor */}
      <div>
        <Label className="text-xs text-muted-foreground mb-1.5 block">Necha dona?</Label>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-9 w-9 flex-shrink-0" onClick={() => setCopies(c => Math.max(1, c - 1))}>
            <Minus className="w-4 h-4" />
          </Button>
          <Input
            type="number" min={1} max={500} value={copies}
            onChange={e => setCopies(Math.max(1, Math.min(500, parseInt(e.target.value) || 1)))}
            className="h-9 w-20 text-center font-bold text-lg"
          />
          <Button variant="outline" size="icon" className="h-9 w-9 flex-shrink-0" onClick={() => setCopies(c => Math.min(500, c + 1))}>
            <Plus className="w-4 h-4" />
          </Button>
          <div className="flex gap-1 flex-wrap ml-1">
            {COPY_OPTIONS.map(n => (
              <button key={n} onClick={() => setCopies(n)}
                className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${copies === n ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted border-border'}`}>
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Button className="w-full h-11 text-base" onClick={handlePrint}>
        <Printer className="w-5 h-5 mr-2" />
        {copies} dona yorliq chop etish
      </Button>
    </div>
  );
}

type ImportRow = {
  name: string; barcode: string; purchasePrice: number; wholesalePrice: number;
  salePrice: number; quantity: number; unit: string; expiryDate?: string;
  _status?: 'pending' | 'ok' | 'error'; _error?: string;
};

export default function Products() {
  const { user } = useAuth();
  const canDelete = user?.role === 'admin' || user?.role === 'director';

  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<{ open: boolean; editing: Product | null }>({ open: false, editing: null });
  const [form, setForm] = useState<Partial<CreateProductBody>>(emptyForm());
  const [printProduct, setPrintProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importDone, setImportDone] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);

  const { data: products, isLoading } = useListProducts({ search });
  const { data: categories } = useListCategories();
  const { data: suppliers } = useListSuppliers();
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const remove = useDeleteProduct();
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: getListProductsQueryKey({}) });

  const openCreate = () => { setForm(emptyForm()); setDialog({ open: true, editing: null }); };
  const openEdit = (p: Product) => {
    setForm({
      name: p.name, barcode: p.barcode || '', categoryId: p.categoryId || undefined,
      supplierId: p.supplierId || undefined, purchasePrice: p.purchasePrice,
      wholesalePrice: (p as any).wholesalePrice || 0,
      salePrice: p.salePrice, quantity: p.quantity, unit: p.unit as any,
      lowStockThreshold: p.lowStockThreshold || 5,
      expiryDate: p.expiryDate ? p.expiryDate.slice(0, 10) : '',
    });
    setDialog({ open: true, editing: p });
  };

  const handleSave = async () => {
    if (!form.name || !form.salePrice) {
      toast({ title: 'Xato', description: 'Nomi va narxi majburiy', variant: 'destructive' }); return;
    }
    const payload: any = { ...form, expiryDate: form.expiryDate || undefined };
    try {
      if (dialog.editing) {
        await update.mutateAsync({ id: dialog.editing.id, data: payload });
        toast({ title: 'Yangilandi' });
      } else {
        await create.mutateAsync({ data: payload });
        toast({ title: "Qo'shildi" });
      }
      invalidate();
      setDialog({ open: false, editing: null });
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Xatolik yuz berdi';
      toast({ title: 'Xato', description: msg, variant: 'destructive' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync({ id: deleteTarget.id });
      invalidate();
      toast({ title: "O'chirildi" });
      setDeleteTarget(null);
    } catch { toast({ title: 'Xato', description: "Tovar savdo tarixiga bog'liq bo'lishi mumkin", variant: 'destructive' }); }
  };

  const downloadTemplate = () => {
    exportToExcel([{
      name: 'Shablon',
      headers: ['Nomi *', 'Shtrix kod', 'Kelish narxi *', 'Ulgurji narxi', 'Sotish narxi *', 'Miqdor', "O'lchov birligi", 'Yaroqlilik muddati (YYYY-MM-DD)'],
      rows: [
        ['Olma', '4600000000001', 5000, 0, 8000, 100, 'kg', '2026-12-31'],
        ['Non', '4600000000002', 3000, 0, 5000, 50, 'dona', ''],
      ],
      colWidths: [28, 16, 14, 14, 14, 10, 12, 22],
    }], 'Tovar_import_shablon');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result as string, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][];
        const dataRows = rows.slice(1).filter(r => r[0] && String(r[0]).trim());
        const parsed: ImportRow[] = dataRows.map(r => ({
          name: String(r[0] || '').trim(),
          barcode: r[1] ? String(r[1]).trim() : generateEAN13(),
          purchasePrice: parseFloat(String(r[2]).replace(/\s/g, '')) || 0,
          wholesalePrice: parseFloat(String(r[3]).replace(/\s/g, '')) || 0,
          salePrice: parseFloat(String(r[4]).replace(/\s/g, '')) || 0,
          quantity: parseFloat(String(r[5]).replace(/\s/g, '')) || 0,
          unit: String(r[6] || 'dona').trim() || 'dona',
          expiryDate: r[7] ? String(r[7]).trim() : undefined,
          _status: 'pending',
        }));
        if (!parsed.length) {
          toast({ title: 'Fayl bo\'sh', description: 'Birorta ham tovar topilmadi', variant: 'destructive' });
          return;
        }
        setImportRows(parsed);
        setImportDone(false);
        setImportOpen(true);
      } catch {
        toast({ title: 'Xato', description: 'Fayl o\'qishda xatolik', variant: 'destructive' });
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const handleImport = async () => {
    setImporting(true);
    const updated = [...importRows];
    for (let i = 0; i < updated.length; i++) {
      const row = updated[i];
      try {
        await create.mutateAsync({ data: {
          name: row.name, barcode: row.barcode,
          purchasePrice: row.purchasePrice,
          wholesalePrice: row.wholesalePrice,
          salePrice: row.salePrice,
          quantity: row.quantity,
          unit: row.unit as any,
          expiryDate: row.expiryDate || undefined,
          lowStockThreshold: 5,
        }});
        updated[i] = { ...row, _status: 'ok' };
      } catch (err: any) {
        const msg = err?.response?.data?.error || 'Xatolik';
        updated[i] = { ...row, _status: 'error', _error: msg };
      }
      setImportRows([...updated]);
    }
    setImporting(false);
    setImportDone(true);
    invalidate();
    const ok = updated.filter(r => r._status === 'ok').length;
    const fail = updated.filter(r => r._status === 'error').length;
    toast({ title: `Import tugadi: ${ok} ta qo'shildi, ${fail} ta xato` });
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <h1 className="text-2xl font-bold">Tovarlar</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <input ref={importFileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />
          <Button variant="outline" onClick={downloadTemplate} title="Excel shablon yuklab olish">
            <Download className="w-4 h-4 mr-2" />Shablon
          </Button>
          <Button variant="outline" onClick={() => importFileRef.current?.click()} data-testid="btn-import-excel">
            <FileUp className="w-4 h-4 mr-2" />Excel import
          </Button>
          <Button onClick={openCreate} data-testid="btn-add-product"><Plus className="w-4 h-4 mr-2" />Yangi tovar</Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Nomi yoki shtrix kod..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Shtrix kod</TableHead>
                <TableHead>Nomi</TableHead>
                <TableHead>Kategoriya</TableHead>
                <TableHead>Kelish narxi</TableHead>
                <TableHead>Ulgurji</TableHead>
                <TableHead>Sotish narxi</TableHead>
                <TableHead>Qoldiq</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">Yuklanmoqda...</TableCell></TableRow>
              ) : !products?.length ? (
                <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  {search ? 'Topilmadi' : "Tovarlar yo'q"}
                </TableCell></TableRow>
              ) : products.map((p: Product) => {
                const today = new Date(); today.setHours(0, 0, 0, 0);
                const expDate = p.expiryDate ? new Date(p.expiryDate) : null;
                const isExpired = expDate ? expDate < today : false;
                const soonDate = new Date(today); soonDate.setDate(soonDate.getDate() + 3);
                const isExpiringSoon = expDate ? (!isExpired && expDate <= soonDate) : false;
                return (
                <TableRow key={p.id} className={isExpired ? 'bg-red-50 hover:bg-red-100' : isExpiringSoon ? 'bg-yellow-50 hover:bg-yellow-100' : ''}>
                  <TableCell>
                    {p.barcode ? (
                      <span className="font-mono text-xs text-muted-foreground">{p.barcode}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground/40">—</span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">
                    {p.name}
                    {isExpired && <Badge className="ml-2 bg-red-500 text-white text-[10px]">Yaroqsiz</Badge>}
                    {isExpiringSoon && <Badge className="ml-2 bg-yellow-500 text-white text-[10px]">Muddati yaqin</Badge>}
                  </TableCell>
                  <TableCell><Badge variant="secondary">{p.categoryName || '-'}</Badge></TableCell>
                  <TableCell className="text-muted-foreground">{formatMoney(p.purchasePrice)}</TableCell>
                  <TableCell className="text-muted-foreground">{(p as any).wholesalePrice > 0 ? formatMoney((p as any).wholesalePrice) : <span className="text-xs opacity-40">—</span>}</TableCell>
                  <TableCell className="font-medium">{formatMoney(p.salePrice)}</TableCell>
                  <TableCell>
                    <span className={p.quantity <= (p.lowStockThreshold || 0) ? 'text-red-600 font-bold' : 'text-green-700 font-medium'}>
                      {p.quantity} {p.unit}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost" size="icon"
                      title="Harakati tarixi"
                      onClick={() => setHistoryProduct(p)}
                      className="text-blue-600 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <History className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost" size="icon"
                      title="Yorliq chop etish (QR / Shtrix kod)"
                      onClick={() => setPrintProduct(p)}
                      className="text-purple-600 hover:bg-purple-50 hover:text-purple-700"
                    >
                      <Printer className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Edit className="w-4 h-4" /></Button>
                    {canDelete && <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => setDeleteTarget(p)}><Trash className="w-4 h-4" /></Button>}
                  </TableCell>
                </TableRow>
              );})}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Tovar qo'shish/tahrirlash dialogi */}
      <Dialog open={dialog.open} onOpenChange={(o) => !o && setDialog({ open: false, editing: null })}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dialog.editing ? 'Tovarni tahrirlash' : 'Yangi tovar'}</DialogTitle>
            <DialogDescription className="sr-only">Tovar ma'lumotlarini kiriting</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            <div className="sm:col-span-2 space-y-1.5">
              <Label>Nomi *</Label>
              <Input value={form.name || ''} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Tovar nomi" />
            </div>
            <div className="space-y-1.5">
              <Label>Shtrix kod {!dialog.editing && <span className="text-xs text-muted-foreground">(avtomatik yaratildi)</span>}</Label>
              <div className="flex gap-2">
                <Input value={form.barcode || ''} onChange={e => setForm(p => ({ ...p, barcode: e.target.value }))} placeholder="4600000000000" className="font-mono flex-1" />
                {!dialog.editing && (
                  <Button type="button" variant="outline" size="icon" title="Yangi kod yaratish" onClick={() => setForm(p => ({ ...p, barcode: generateEAN13() }))}>
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>O'lchov birligi</Label>
              <Select value={form.unit || 'dona'} onValueChange={v => setForm(p => ({ ...p, unit: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Kategoriya</Label>
              <Select value={form.categoryId ? String(form.categoryId) : ''} onValueChange={v => setForm(p => ({ ...p, categoryId: Number(v) || undefined }))}>
                <SelectTrigger><SelectValue placeholder="Tanlang" /></SelectTrigger>
                <SelectContent>{categories?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Yetkazuvchi</Label>
              <Select value={form.supplierId ? String(form.supplierId) : ''} onValueChange={v => setForm(p => ({ ...p, supplierId: Number(v) || undefined }))}>
                <SelectTrigger><SelectValue placeholder="Tanlang" /></SelectTrigger>
                <SelectContent>{suppliers?.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Kelish narxi *</Label>
              <MoneyInput value={form.purchasePrice} onChange={v => setForm(p => ({ ...p, purchasePrice: v }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Ulgurji narxi</Label>
              <MoneyInput value={(form as any).wholesalePrice || 0} onChange={v => setForm(p => ({ ...p, wholesalePrice: v } as any))} placeholder="0 (ixtiyoriy)" />
            </div>
            <div className="space-y-1.5">
              <Label>Sotish narxi *</Label>
              <MoneyInput value={form.salePrice} onChange={v => setForm(p => ({ ...p, salePrice: v }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Qoldiq (dona)</Label>
              <MoneyInput value={form.quantity} onChange={v => setForm(p => ({ ...p, quantity: v }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Kam qolish chegarasi</Label>
              <MoneyInput value={form.lowStockThreshold} onChange={v => setForm(p => ({ ...p, lowStockThreshold: v }))} />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <Label>Yaroqlilik muddati</Label>
              <Input type="date" value={form.expiryDate || ''} onChange={e => setForm(p => ({ ...p, expiryDate: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, editing: null })}>Bekor</Button>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending}>Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tovar harakati tarixi dialogi */}
      <ProductHistoryDialog product={historyProduct} onClose={() => setHistoryProduct(null)} />

      {/* Yorliq chop etish dialogi */}
      <Dialog open={!!printProduct} onOpenChange={(o) => !o && setPrintProduct(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-purple-600" />
              Yorliq chop etish
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground truncate">
              {printProduct?.name}
            </DialogDescription>
          </DialogHeader>
          {printProduct && <PrintDialog product={printProduct} onClose={() => setPrintProduct(null)} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tovarni o'chirish</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleteTarget?.name}</strong> tovarini o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">O'chirish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Excel Import Dialog */}
      <Dialog open={importOpen} onOpenChange={(o) => { if (!importing) { setImportOpen(o); if (!o) { setImportRows([]); setImportDone(false); } } }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileUp className="w-5 h-5 text-blue-600" />
              Exceldan tovar import
            </DialogTitle>
            <DialogDescription>
              {importDone
                ? `Natija: ${importRows.filter(r => r._status === 'ok').length} ta qo'shildi, ${importRows.filter(r => r._status === 'error').length} ta xato`
                : `${importRows.length} ta tovar topildi. Ko'rib chiqing va import qiling.`}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <TableHead className="w-8">#</TableHead>
                  <TableHead>Nomi</TableHead>
                  <TableHead>Shtrix kod</TableHead>
                  <TableHead className="text-right">Kelish</TableHead>
                  <TableHead className="text-right">Sotish</TableHead>
                  <TableHead className="text-right">Miqdor</TableHead>
                  <TableHead>Birligi</TableHead>
                  {importDone && <TableHead>Holat</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {importRows.map((r, i) => (
                  <TableRow key={i} className={r._status === 'error' ? 'bg-red-50' : r._status === 'ok' ? 'bg-green-50' : ''}>
                    <TableCell className="text-muted-foreground text-xs">{i + 1}</TableCell>
                    <TableCell className="font-medium max-w-[180px] truncate" title={r.name}>{r.name}</TableCell>
                    <TableCell className="font-mono text-xs">{r.barcode}</TableCell>
                    <TableCell className="text-right text-sm">{formatMoney(r.purchasePrice)}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{formatMoney(r.salePrice)}</TableCell>
                    <TableCell className="text-right text-sm">{r.quantity}</TableCell>
                    <TableCell className="text-sm">{r.unit}</TableCell>
                    {importDone && (
                      <TableCell>
                        {r._status === 'ok'
                          ? <CheckCircle className="w-4 h-4 text-green-600" />
                          : r._status === 'error'
                          ? <span className="flex items-center gap-1 text-red-600"><XCircle className="w-4 h-4" /><span className="text-xs">{r._error}</span></span>
                          : null}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <DialogFooter className="flex-shrink-0 border-t pt-4">
            <Button variant="outline" onClick={() => { setImportOpen(false); setImportRows([]); setImportDone(false); }} disabled={importing}>
              {importDone ? 'Yopish' : 'Bekor'}
            </Button>
            {!importDone && (
              <Button onClick={handleImport} disabled={importing || !importRows.length}>
                {importing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Import qilinmoqda...</> : <><FileUp className="w-4 h-4 mr-2" />{importRows.length} ta tovar import qilish</>}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
