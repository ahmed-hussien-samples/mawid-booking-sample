import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { initials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';
import type { StaffMember } from '@/lib/types';

export default function Staff() {
  const { t } = useI18n();
  const { push } = useToast();
  const [rows, setRows] = useState<StaffMember[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', title: '' });
  const days = t('staff.weekdays') as unknown as string[];

  const load = useCallback(() => { api.get<{ staff: StaffMember[] }>('/staff').then((r) => setRows(r.staff)).catch(() => setRows([])); }, []);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post('/staff', { name: form.name, title: form.title || undefined });
      push(t('staff.added')); setOpen(false); setForm({ name: '', title: '' }); load();
    } finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title={t('staff.title')} subtitle={t('staff.subtitle')}
        actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t('staff.add')}</Button>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((s) => (
          <Card key={s.id} className="p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">{initials(s.name)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{s.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{s.title}</p>
              </div>
            </div>
            <div className="mt-3 space-y-1 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
              {(s.hours || []).map((h) => (
                <div key={h.id} className="flex justify-between"><span>{days[h.weekday]}</span><span className="tabular">{h.start_time}–{h.end_time}</span></div>
              ))}
              {(s.hours || []).length === 0 && <p>{t('staff.hours')}: —</p>}
            </div>
          </Card>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('staff.add')}</DialogTitle></DialogHeader>
          <form onSubmit={add} className="space-y-3">
            <div className="space-y-1.5"><Label>{t('common.name')}</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('staff.jobTitle')}</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <p className="rounded-md bg-muted px-3 py-2 text-[11px] text-muted-foreground">{t('staff.hours')}: Sun–Thu 09:00–17:00</p>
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
