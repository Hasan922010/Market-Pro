import React, { useState } from 'react';
import {
  useListCategories, useCreateCategory, useUpdateCategory, useDeleteCategory,
  Category, getListCategoriesQueryKey
} from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Plus, Edit, Trash, Tags } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export default function Categories() {
  const { user } = useAuth();
  const canDelete = user?.role === 'admin' || user?.role === 'director';

  const [dialog, setDialog] = useState<{ open: boolean; editing: Category | null }>({ open: false, editing: null });
  const [name, setName] = useState('');
  const { data: categories, isLoading } = useListCategories();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const remove = useDeleteCategory();
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: getListCategoriesQueryKey() });

  const openCreate = () => { setName(''); setDialog({ open: true, editing: null }); };
  const openEdit = (c: Category) => { setName(c.name); setDialog({ open: true, editing: c }); };

  const handleSave = async () => {
    if (!name.trim()) { toast({ title: 'Xato', description: 'Kategoriya nomi majburiy', variant: 'destructive' }); return; }
    try {
      if (dialog.editing) {
        await update.mutateAsync({ id: dialog.editing.id, data: { name } });
        toast({ title: 'Yangilandi' });
      } else {
        await create.mutateAsync({ data: { name } });
        toast({ title: 'Qo\'shildi' });
      }
      invalidate();
      setDialog({ open: false, editing: null });
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Kategoriyani o\'chirish?')) return;
    try { await remove.mutateAsync({ id }); invalidate(); toast({ title: 'O\'chirildi' }); }
    catch { toast({ title: 'Xato', description: 'Tovarlar bog\'langan bo\'lishi mumkin', variant: 'destructive' }); }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Kategoriyalar</h1>
        <Button onClick={openCreate} data-testid="btn-add-category"><Plus className="w-4 h-4 mr-2" />Yangi kategoriya</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">ID</TableHead>
                <TableHead>Nomi</TableHead>
                <TableHead>Tovarlar soni</TableHead>
                <TableHead className="text-right">Amallar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">Yuklanmoqda...</TableCell></TableRow>
              ) : !categories?.length ? (
                <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  <Tags className="w-8 h-8 mx-auto mb-2 opacity-30" />Kategoriyalar yo'q
                </TableCell></TableRow>
              ) : categories.map((c: Category) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-muted-foreground">{c.id}</TableCell>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{(c as any).productCount || 0} ta</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Edit className="w-4 h-4" /></Button>
                    {canDelete && <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => handleDelete(c.id)}><Trash className="w-4 h-4" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialog.open} onOpenChange={(o) => !o && setDialog({ open: false, editing: null })}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{dialog.editing ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya'}</DialogTitle><DialogDescription className="sr-only">Kategoriya nomini kiriting</DialogDescription></DialogHeader>
          <div className="py-2 space-y-1.5">
            <Label>Kategoriya nomi *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Masalan: Nonvoylik mahsulotlar" onKeyDown={e => e.key === 'Enter' && handleSave()} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, editing: null })}>Bekor</Button>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending}>Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
