import { useCallback, useEffect, useState } from 'react';
import { Plus, Scissors } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';
import type { Service } from '@/lib/types';

export default function Services() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [rows, setRows] = useState<Service[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name_en: '', name_ar: '', duration_min: '30', price: '', deposit: '' });

  const load = useCallback(() => { api.get<{ services: Service[] }>('/services').then((r) => setRows(r.services)).catch(() => setRows([])); }, []);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post('/services', { ...form, duration_min: Number(form.duration_min), price: Number(form.price) || 0, deposit: Number(form.deposit) || 0 });
      push(t('svc.added')); setOpen(false); setForm({ name_en: '', name_ar: '', duration_min: '30', price: '', deposit: '' }); load();
    } finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title={t('svc.title')} subtitle={t('svc.subtitle')}
        actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t('svc.add')}</Button>} />
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-xs text-muted-foreground">
            <th className="h-10 px-5 text-start font-medium">{t('common.name')}</th>
            <th className="h-10 px-3 text-start font-medium">{t('svc.duration')}</th>
            <th className="h-10 px-3 text-end font-medium">{t('common.price')}</th>
            <th className="h-10 px-5 text-end font-medium">{t('common.deposit')}</th>
          </tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="border-b border-border/60 last:border-0">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-soft text-accent-foreground"><Scissors className="h-4 w-4" /></span>
                    <div><p className="font-medium">{lang === 'ar' ? s.name_ar : s.name_en}</p><p className="text-[11px] text-muted-foreground">{lang === 'ar' ? s.name_en : s.name_ar}</p></div>
                  </div>
                </td>
                <td className="px-3 py-3 text-xs text-muted-foreground">{s.duration_min} {t('common.minutes')}</td>
                <td className="px-3 py-3 text-end tabular">{formatMoney(s.price, lang)}</td>
                <td className="px-5 py-3 text-end text-xs tabular text-muted-foreground">{s.deposit > 0 ? formatMoney(s.deposit, lang) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('svc.add')}</DialogTitle></DialogHeader>
          <form onSubmit={add} className="space-y-3">
            <div className="space-y-1.5"><Label>{t('svc.nameEn')}</Label><Input required value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('svc.nameAr')}</Label><Input required dir="rtl" value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5"><Label>{t('svc.duration')}</Label><Input type="number" min="5" step="5" value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t('common.price')}</Label><Input type="number" min="0" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t('common.deposit')}</Label><Input type="number" min="0" value={form.deposit} onChange={(e) => setForm({ ...form, deposit: e.target.value })} /></div>
            </div>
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
