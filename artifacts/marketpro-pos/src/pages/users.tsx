import React, { useState } from 'react';
import {
  useListUsers, useCreateUser, useUpdateUser, useDeleteUser,
  User, getListUsersQueryKey
} from '@workspace/api-client-react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { formatDate } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Plus, Edit, Trash, UserCog } from 'lucide-react';

const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'director', label: 'Direktor' },
  { value: 'seller', label: 'Sotuvchi' },
  { value: 'warehouse', label: 'Omborchi' },
];
const roleColor = (r: string) => {
  if (r === 'admin') return 'bg-purple-100 text-purple-800 border-purple-200';
  if (r === 'director') return 'bg-blue-100 text-blue-800 border-blue-200';
  if (r === 'seller') return 'bg-green-100 text-green-800 border-green-200';
  return 'bg-orange-100 text-orange-800 border-orange-200';
};
const roleLabel = (r: string) => ROLES.find(x => x.value === r)?.label ?? r;

interface FormState { username: string; fullName: string; password: string; role: string; isActive: boolean; }
const emptyForm = (): FormState => ({ username: '', fullName: '', password: '', role: 'seller', isActive: true });

export default function Users() {
  const { user: currentUser } = useAuth();
  const [dialog, setDialog] = useState<{ open: boolean; editing: User | null }>({ open: false, editing: null });
  const [form, setForm] = useState<FormState>(emptyForm());
  const { data: users, isLoading } = useListUsers();
  const create = useCreateUser();
  const update = useUpdateUser();
  const remove = useDeleteUser();
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: getListUsersQueryKey() });

  const openCreate = () => { setForm(emptyForm()); setDialog({ open: true, editing: null }); };
  const openEdit = (u: User) => {
    setForm({ username: u.username, fullName: u.fullName, password: '', role: u.role, isActive: u.isActive ?? true });
    setDialog({ open: true, editing: u });
  };

  const handleSave = async () => {
    if (!form.username || !form.fullName) {
      toast({ title: 'Xato', description: "Majburiy maydonlarni to'ldiring", variant: 'destructive' }); return;
    }
    try {
      if (dialog.editing) {
        const payload: any = { username: form.username, fullName: form.fullName, role: form.role as any, isActive: form.isActive };
        if (form.password) payload.password = form.password;
        await update.mutateAsync({ id: dialog.editing.id, data: payload });
        toast({ title: 'Yangilandi' });
      } else {
        await create.mutateAsync({ data: { username: form.username, fullName: form.fullName, password: form.password || 'default123', role: form.role as any } });
        toast({ title: 'Yaratildi' });
      }
      invalidate();
      setDialog({ open: false, editing: null });
    } catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  const handleDelete = async (id: number) => {
    if (id === currentUser?.id) {
      toast({ title: "Mumkin emas", description: "O'z hisobingizni o'chira olmaysiz", variant: 'destructive' });
      return;
    }
    if (!confirm("Foydalanuvchini o'chirish?")) return;
    try { await remove.mutateAsync({ id }); invalidate(); toast({ title: "O'chirildi" }); }
    catch { toast({ title: 'Xato', variant: 'destructive' }); }
  };

  return (
    <TooltipProvider>
      <div className="p-6 space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold">Foydalanuvchilar</h1>
          <Button onClick={openCreate} data-testid="btn-add-user"><Plus className="w-4 h-4 mr-2" />Foydalanuvchi qo'shish</Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>To'liq ismi</TableHead>
                  <TableHead>Login</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Yaratilgan</TableHead>
                  <TableHead className="text-right">Amallar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">Yuklanmoqda...</TableCell></TableRow>
                ) : !users?.length ? (
                  <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    <UserCog className="w-8 h-8 mx-auto mb-2 opacity-30" />Foydalanuvchilar yo'q
                  </TableCell></TableRow>
                ) : users.map((u: User) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <TableRow key={u.id} className={isSelf ? 'bg-primary/5' : ''}>
                      <TableCell className="font-medium">
                        {u.fullName}
                        {isSelf && <Badge variant="outline" className="ml-2 text-[10px] px-1 py-0 border-primary/40 text-primary">Siz</Badge>}
                      </TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">{u.username}</TableCell>
                      <TableCell><Badge variant="outline" className={roleColor(u.role)}>{roleLabel(u.role)}</Badge></TableCell>
                      <TableCell>
                        <Badge variant="outline" className={u.isActive ? 'bg-green-100 text-green-800 border-green-200' : 'bg-gray-100 text-gray-500'}>
                          {u.isActive ? 'Faol' : 'Bloklangan'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(u.createdAt)}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(u)}><Edit className="w-4 h-4" /></Button>
                        {isSelf ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span>
                                <Button variant="ghost" size="icon" className="text-red-300 cursor-not-allowed" disabled>
                                  <Trash className="w-4 h-4" />
                                </Button>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>O'z hisobingizni o'chira olmaysiz</TooltipContent>
                          </Tooltip>
                        ) : (
                          <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" onClick={() => handleDelete(u.id)}>
                            <Trash className="w-4 h-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={dialog.open} onOpenChange={(o) => !o && setDialog({ open: false, editing: null })}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{dialog.editing ? 'Foydalanuvchini tahrirlash' : 'Yangi foydalanuvchi'}</DialogTitle>
              <DialogDescription className="sr-only">Foydalanuvchi ma'lumotlarini kiriting</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5"><Label>To'liq ismi *</Label><Input value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} placeholder="Ism Familiya" /></div>
              <div className="space-y-1.5"><Label>Login *</Label><Input value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} placeholder="foydalanuvchi_nomi" /></div>
              <div className="space-y-1.5">
                <Label>Rol</Label>
                <Select value={form.role} onValueChange={v => setForm(p => ({ ...p, role: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {dialog.editing && (
                <div className="flex items-center gap-3">
                  <Switch checked={form.isActive} onCheckedChange={v => setForm(p => ({ ...p, isActive: v }))} />
                  <Label>Faol</Label>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialog({ open: false, editing: null })}>Bekor</Button>
              <Button onClick={handleSave} disabled={create.isPending || update.isPending}>Saqlash</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
