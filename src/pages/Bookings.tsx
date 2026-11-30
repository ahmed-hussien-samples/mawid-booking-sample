import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { cn, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, StatusBadge } from '@/components/layout/app-shell';
import { useToast } from '@/components/ui/toast';
import type { Booking, Customer, Service, Slot, StaffMember } from '@/lib/types';

const STATUSES = ['pending', 'confirmed', 'arrived', 'completed', 'cancelled', 'no_show'] as const;

export default function Bookings() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [params, setParams] = useSearchParams();
  const [from, setFrom] = useState(todayISO());
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(params.get('new') === '1');
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [form, setForm] = useState({ service_id: '', staff_id: '', date: todayISO(), start_at: '', customer_id: '', name: '', phone: '', notes: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    const q = new URLSearchParams({ from, to: from });
    if (status) q.set('status', status);
    api.get<{ bookings: Booking[] }>(`/bookings?${q}`).then((r) => setRows(r.bookings)).finally(() => setLoading(false));
  }, [from, status]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!open) return;
    api.get<{ services: Service[] }>('/services').then((r) => setServices(r.services));
    api.get<{ staff: StaffMember[] }>('/staff').then((r) => setStaff(r.staff));
    api.get<{ customers: Customer[] }>('/customers').then((r) => setCustomers(r.customers));
  }, [open]);

  const loadSlots = useCallback(() => {
    if (!form.service_id) return setSlots([]);
    const q = new URLSearchParams({ date: form.date, service_id: form.service_id });
    if (form.staff_id) q.set('staff_id', form.staff_id);
    api.get<{ slots: Slot[] }>(`/availability?${q}`).then((r) => setSlots(r.slots)).catch(() => setSlots([]));
  }, [form.date, form.service_id, form.staff_id]);
  useEffect(() => { if (open) loadSlots(); }, [open, loadSlots]);

  const service = useMemo(() => services.find((s) => String(s.id) === form.service_id), [services, form.service_id]);

  function closeDialog(next: boolean) {
    setOpen(next);
    if (!next && params.get('new')) { params.delete('new'); setParams(params, { replace: true }); }
    if (!next) { setError(''); setForm({ service_id: '', staff_id: '', date: todayISO(), start_at: '', customer_id: '', name: '', phone: '', notes: '' }); }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.start_at) return setError(t('book.pickSlot'));
    if (!form.customer_id && (!form.name || !form.phone)) return setError(t('book.customerName'));
    setSaving(true);
    try {
      await api.post('/bookings', {
        service_id: Number(form.service_id),
        staff_id: Number(form.start_at.split('|')[1]),
        start_at: form.start_at.split('|')[0],
        customer_id: form.customer_id ? Number(form.customer_id) : undefined,
        customer: form.customer_id ? undefined : { name: form.name, phone: form.phone },
        notes: form.notes || undefined,
      });
      push(t('book.created'));
      closeDialog(false);
      load();
    } catch (err) {
      const message = err instanceof Error ? err.message : t('error.generic');
      setError(message.includes('taken') ? t('book.slotTaken') : message);
    } finally { setSaving(false); }
  }

  async function setStatusFor(b: Booking, next: string) {
    await api.patch(`/bookings/${b.id}`, { status: next });
    setRows((prev) => prev.map((x) => (x.id === b.id ? { ...x, status: next as Booking['status'] } : x)));
  }

  async function takeDeposit(b: Booking) {
    const amount = service?.deposit || 50;
    await api.post(`/bookings/${b.id}/payments`, { amount, method: 'cash', kind: 'deposit' });
    push(t('book.depositTaken'));
    load();
  }

  return (
    <div>
      <PageHeader title={t('book.title')} subtitle={t('book.subtitle')}
        actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t('book.new')}</Button>} />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value || todayISO())} className="h-9 w-[9.5rem] text-xs" />
          <span className="text-[11px] text-muted-foreground">{rows.length}</span>
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full text-xs sm:w-48">
          <option value="">{t('book.filter')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`book.status.${s}` as 'book.status.confirmed')}</option>)}
        </Select>
      </Card>

      {loading ? <Card className="p-10 text-center text-xs text-muted-foreground">{t('common.loading')}</Card>
        : rows.length === 0 ? <EmptyState title={t('book.empty')} hint={t('book.subtitle')} />
        : (
          <>
            <div className="grid gap-2.5 sm:hidden">
              {rows.map((b) => (
                <Card key={b.id} className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{b.reference}</span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="mt-1 text-xs">{b.customer_name} · <span dir="ltr">{b.customer_phone}</span></p>
                  <p className="text-[11px] text-muted-foreground">{formatTime(b.start_at, lang)} · {lang === 'ar' ? b.service_ar : b.service_en} · {b.staff_name}</p>
                </Card>
              ))}
            </div>
            <Card className="hidden overflow-hidden sm:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="h-10 px-5 text-start font-medium">{t('book.ref')}</th>
                    <th className="h-10 px-3 text-start font-medium">{t('book.customer')}</th>
                    <th className="h-10 px-3 text-start font-medium">{t('book.service')}</th>
                    <th className="h-10 px-3 text-start font-medium">{t('book.when')}</th>
                    <th className="h-10 px-3 text-start font-medium">{t('book.staff')}</th>
                    <th className="h-10 px-3 text-start font-medium">{t('common.deposit')}</th>
                    <th className="h-10 px-3 text-start font-medium">{t('common.status')}</th>
                    <th className="h-10 px-5" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((b) => (
                    <tr key={b.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                      <td className="px-5 py-3 font-medium">{b.reference}</td>
                      <td className="px-3 py-3"><p>{b.customer_name}</p><p className="text-[11px] text-muted-foreground" dir="ltr">{b.customer_phone}</p></td>
                      <td className="px-3 py-3 text-xs">{lang === 'ar' ? b.service_ar : b.service_en}<span className="block text-[11px] text-muted-foreground">{b.duration_min} {t('common.minutes')}</span></td>
                      <td className="px-3 py-3 text-xs">{formatDate(b.start_at, lang, { day: 'numeric', month: 'short' })}<span className="block text-[11px] text-muted-foreground">{formatTime(b.start_at, lang)}</span></td>
                      <td className="px-3 py-3 text-xs">{b.staff_name}</td>
                      <td className="px-3 py-3 text-xs tabular">{b.paid > 0 ? formatMoney(b.paid, lang) : <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-3"><StatusBadge status={b.status} /></td>
                      <td className="px-5 py-3 text-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 text-xs">{t('common.actions')}</Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {b.status === 'pending' && <DropdownMenuItem onClick={() => setStatusFor(b, 'confirmed')}>{t('book.confirm')}</DropdownMenuItem>}
                            {['pending', 'confirmed'].includes(b.status) && <DropdownMenuItem onClick={() => setStatusFor(b, 'arrived')}>{t('book.arrive')}</DropdownMenuItem>}
                            {['arrived', 'confirmed'].includes(b.status) && <DropdownMenuItem onClick={() => setStatusFor(b, 'completed')}>{t('book.complete')}</DropdownMenuItem>}
                            {['pending', 'confirmed'].includes(b.status) && <DropdownMenuItem onClick={() => setStatusFor(b, 'no_show')}>{t('book.noShow')}</DropdownMenuItem>}
                            {b.status !== 'cancelled' && <DropdownMenuItem onClick={() => takeDeposit(b)}><Wallet className="h-3.5 w-3.5" /> {t('book.takeDeposit')}</DropdownMenuItem>}
                            {!['cancelled', 'completed'].includes(b.status) && <DropdownMenuItem destructive onClick={() => setStatusFor(b, 'cancelled')}>{t('book.cancel')}</DropdownMenuItem>}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </>
        )}

      <Dialog open={open} onOpenChange={closeDialog}>
        <DialogContent wide>
          <DialogHeader><DialogTitle>{t('book.new')}</DialogTitle></DialogHeader>
          <form onSubmit={create} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('book.service')}</Label>
                <Select required value={form.service_id} onChange={(e) => setForm({ ...form, service_id: e.target.value, start_at: '' })}>
                  <option value="">{t('book.service')}</option>
                  {services.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{lang === 'ar' ? s.name_ar : s.name_en} · {s.duration_min}{t('common.minutes')} · {s.price}</option>)}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('book.staff')}</Label>
                <Select value={form.staff_id} onChange={(e) => setForm({ ...form, staff_id: e.target.value, start_at: '' })}>
                  <option value="">{t('cal.allStaff')}</option>
                  {staff.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t('common.date')}</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value, start_at: '' })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('book.pickSlot')}</Label>
              {slots.length === 0 ? <p className="text-xs text-muted-foreground">{t('book.noSlots')}</p> : (
                <div className="grid max-h-40 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-5">
                  {slots.map((s) => {
                    const key = `${s.start}|${s.staff_id}`;
                    return (
                      <button type="button" key={key} onClick={() => setForm({ ...form, start_at: key })}
                        className={cn('rounded-md border px-1 py-1.5 text-[11px]', form.start_at === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted')}>
                        {formatTime(s.start, lang)}
                        <span className="block text-[9px] opacity-70">{s.staff_name.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t('book.customer')}</Label>
                <Select value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
                  <option value="">{t('book.newCustomer')}</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
                </Select>
              </div>
              {!form.customer_id && (
                <>
                  <div className="space-y-1.5"><Label>{t('book.customerName')}</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>{t('common.phone')}</Label><Input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                </>
              )}
            </div>
            <div className="space-y-1.5"><Label>{t('book.notes')} <span className="text-muted-foreground">({t('common.optional')})</span></Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            {service && service.deposit > 0 && <p className="rounded-md bg-muted px-3 py-2 text-[11px] text-muted-foreground">{t('common.deposit')}: {formatMoney(service.deposit, lang)}</p>}
            {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => closeDialog(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('book.creating') : t('book.create')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
