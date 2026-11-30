import { useEffect, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/format';
import { initials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/layout/app-shell';
import { useToast } from '@/components/ui/toast';
import type { Customer } from '@/lib/types';

export default function Customers() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [saving, setSaving] = useState(false);

  function load(query = q) {
    api.get<{ customers: Customer[]; total: number }>(`/customers?q=${encodeURIComponent(query)}`).then((r) => { setRows(r.customers); setTotal(r.total); });
  }
  useEffect(() => { const id = setTimeout(() => load(), 220); return () => clearTimeout(id); }, [q]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/customers', { name: form.name, phone: form.phone, email: form.email || undefined });
      push(t('cust.added')); setOpen(false); setForm({ name: '', phone: '', email: '' }); load('');
    } finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title={t('cust.title')} subtitle={t('cust.subtitle')}
        actions={<Button size="sm" onClick={() => setOpen(true)}><UserPlus className="h-4 w-4" />{t('cust.new')}</Button>} />
      <div className="mb-4 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('cust.search')} className="ps-9" />
        </div>
        <span className="text-xs text-muted-foreground">{total}</span>
      </div>
      {rows.length === 0 ? <EmptyState title={t('common.noResults')} hint={t('cust.search')} /> : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {rows.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-[10px] font-semibold text-accent-foreground">{initials(c.name)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.name}</p>
                  <p className="text-[11px] text-muted-foreground" dir="ltr">{c.phone}</p>
                </div>
                <div className="hidden text-end text-[11px] text-muted-foreground sm:block">
                  <p>{c.bookings ?? 0} {t('cust.visits').toLowerCase()}</p>
                  <p>{c.last_visit ? formatDate(c.last_visit, lang) : '—'}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('cust.new')}</DialogTitle></DialogHeader>
          <form onSubmit={add} className="space-y-3">
            <div className="space-y-1.5"><Label>{t('common.name')}</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('common.phone')}</Label><Input required dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('common.email')} <span className="text-muted-foreground">({t('common.optional')})</span></Label><Input type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('common.saving') : t('common.add')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
