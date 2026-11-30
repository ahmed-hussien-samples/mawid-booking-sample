import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, Languages, Moon, Sun } from 'lucide-react';
import { api } from '@/lib/api';
import { appConfig } from '@/config/app.config';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { addDays, cn, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { Service, Slot, StaffMember } from '@/lib/types';

export default function PublicBook() {
  const { t, lang, toggleLang } = useI18n();
  const { theme, toggle } = useTheme();
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState(addDays(todayISO(), 1));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slot, setSlot] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ reference: string; start_at: string } | null>(null);

  useEffect(() => {
    api.get<{ services: Service[]; staff: StaffMember[] }>('/public/info').then((r) => { setServices(r.services); setStaff(r.staff); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!serviceId) return setSlots([]);
    api.get<{ slots: Slot[] }>(`/public/availability?service_id=${serviceId}&date=${date}`).then((r) => setSlots(r.slots)).catch(() => setSlots([]));
    setSlot('');
  }, [serviceId, date]);

  const service = useMemo(() => services.find((s) => String(s.id) === serviceId), [services, serviceId]);
  const staffName = (id: number) => staff.find((s) => s.id === id)?.name || '';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return setError(t('pub.noSlots'));
    setBusy(true); setError('');
    try {
      const [start, staffId] = slot.split('|');
      const res = await api.post<{ booking: { reference: string; start_at: string } }>('/public/bookings', {
        service_id: Number(serviceId), staff_id: Number(staffId), start_at: start,
        customer: { name: form.name, phone: form.phone, email: form.email || undefined },
      });
      setDone(res.booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error.generic'));
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4">
          <img src={appConfig.brand.logoMark} alt="" className="h-9 w-9" />
          <div className="leading-tight">
            <p className="text-sm font-semibold">{lang === 'ar' ? appConfig.brand.nameAr : appConfig.brand.name}</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{lang === 'ar' ? 'حجز أونلاين' : 'Book online'}</p>
          </div>
          <div className="ms-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleLang} aria-label={t('common.language')}><Languages className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={toggle} aria-label={t('common.theme')}>{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {done ? (
          <Card className="mx-auto max-w-md p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary"><Check className="h-6 w-6" /></span>
            <h1 className="mt-4 text-lg font-semibold">{t('pub.done')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{formatDate(done.start_at, lang, { weekday: 'long', day: 'numeric', month: 'long' })} · {formatTime(done.start_at, lang)}</p>
            <p className="mt-4 text-[11px] uppercase tracking-wider text-muted-foreground">{t('pub.reference')}</p>
            <p className="text-lg font-semibold">{done.reference}</p>
            <p className="mt-4 text-xs text-muted-foreground">{t('pub.depositNote')}</p>
            <Button className="mt-5" variant="outline" onClick={() => { setDone(null); setSlot(''); setServiceId(''); }}>{t('pub.another')}</Button>
          </Card>
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">{t('pub.title')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('pub.subtitle')}</p>

            <form onSubmit={submit} className="mt-6 space-y-5">
              <section>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('pub.pickService')}</h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  {services.map((s) => (
                    <button type="button" key={s.id} onClick={() => setServiceId(String(s.id))}
                      className={cn('rounded-lg border p-3 text-start transition-colors', serviceId === String(s.id) ? 'border-primary bg-primary-soft' : 'border-border bg-card hover:bg-muted')}>
                      <p className="text-sm font-medium">{lang === 'ar' ? s.name_ar : s.name_en}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{s.duration_min} {t('common.minutes')} · {formatMoney(s.price, lang)}{s.deposit > 0 ? ` · ${t('common.deposit')} ${formatMoney(s.deposit, lang)}` : ''}</p>
                    </button>
                  ))}
                </div>
              </section>

              {serviceId && (
                <section>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('pub.pickDate')}</h2>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="icon" onClick={() => setDate(addDays(date, -1))} aria-label={t('common.back')}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></Button>
                    <Input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} className="h-9 w-[10rem] text-xs" />
                    <Button type="button" variant="outline" size="icon" onClick={() => setDate(addDays(date, 1))} aria-label={t('common.view')}><ChevronLeft className="h-4 w-4 rotate-180 rtl:rotate-0" /></Button>
                  </div>
                </section>
              )}

              {serviceId && (
                <section>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('pub.pickSlot')}</h2>
                  {slots.length === 0 ? <p className="text-xs text-muted-foreground">{t('pub.noSlots')}</p> : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {slots.map((s) => {
                        const key = `${s.start}|${s.staff_id}`;
                        return (
                          <button type="button" key={key} onClick={() => setSlot(key)}
                            className={cn('rounded-md border px-1 py-2 text-xs', slot === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted')}>
                            {formatTime(s.start, lang)}
                            <span className="block text-[9px] opacity-70">{t('pub.with', { name: s.staff_name.split(' ')[0] })}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {slot && (
                <section>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('pub.details')}</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5"><Label>{t('common.name')}</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>{t('common.phone')}</Label><Input required dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                    <div className="space-y-1.5 sm:col-span-2"><Label>{t('common.email')} <span className="text-muted-foreground">({t('common.optional')})</span></Label><Input type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                  </div>
                  <p className="mt-3 rounded-md bg-muted px-3 py-2 text-[11px] text-muted-foreground">{t('pub.depositNote')}</p>
                </section>
              )}

              {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
              {slot && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
                  <div className="text-xs">
                    <p className="font-medium">{service ? (lang === 'ar' ? service.name_ar : service.name_en) : ''}</p>
                    <p className="text-muted-foreground">{slot ? `${formatDate(slot.split('|')[0], lang)} · ${formatTime(slot.split('|')[0], lang)} · ${staffName(Number(slot.split('|')[1]))}` : ''}</p>
                  </div>
                  <Button type="submit" disabled={busy}>{busy ? t('pub.confirming') : t('pub.confirm')}</Button>
                </div>
              )}
            </form>
          </>
        )}
      </main>
      <footer className="border-t border-border px-4 py-4 text-center text-[11px] text-muted-foreground">{t('sample.banner')}</footer>
    </div>
  );
}
