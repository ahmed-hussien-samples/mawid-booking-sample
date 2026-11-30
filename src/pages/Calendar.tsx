import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatTime } from '@/lib/format';
import { addDays, cn, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, StatusBadge } from '@/components/layout/app-shell';
import type { Booking, StaffMember } from '@/lib/types';

const START_HOUR = 9;
const END_HOUR = 20;
const ROW = 44;

export default function Calendar() {
  const { t, lang } = useI18n();
  const [date, setDate] = useState(todayISO());
  const [staffId, setStaffId] = useState('');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    api.get<{ bookings: Booking[] }>(`/bookings?from=${date}&to=${date}`).then((r) => setBookings(r.bookings)).finally(() => setLoading(false));
  }, [date]);

  useEffect(load, [load]);
  useEffect(() => { api.get<{ staff: StaffMember[] }>('/staff').then((r) => setStaff(r.staff.filter((s) => s.active))).catch(() => setStaff([])); }, []);

  const columns = useMemo(() => (staffId ? staff.filter((s) => String(s.id) === staffId) : staff), [staff, staffId]);
  const rows = (END_HOUR - START_HOUR) * 2;

  return (
    <div>
      <PageHeader title={t('cal.title')} subtitle={t('cal.subtitle')}
        actions={<Button size="sm" asChild><a href="#/bookings?new=1"><Plus className="h-4 w-4" />{t('book.new')}</a></Button>} />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, -1))} aria-label={t('common.back')}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></Button>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} className="h-9 w-[9.5rem] text-xs" />
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, 1))} aria-label={t('common.view')}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></Button>
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => setDate(todayISO())}>{t('common.today')}</Button>
        </div>
        <Select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="h-9 w-full text-xs sm:w-52">
          <option value="">{t('cal.allStaff')}</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Card>

      <p className="mb-2 px-1 text-xs text-muted-foreground">{formatDate(`${date}T12:00`, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>

      {loading ? <Card className="p-10 text-center text-xs text-muted-foreground">{t('common.loading')}</Card>
        : bookings.length === 0 ? <EmptyState title={t('cal.empty')} hint={t('cal.subtitle')} />
        : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[640px]">
                <div className="flex border-b border-border">
                  <div className="w-16 shrink-0 border-e border-border" />
                  {columns.map((s) => (
                    <div key={s.id} className="flex-1 border-e border-border px-3 py-2 last:border-e-0">
                      <p className="truncate text-xs font-medium">{s.name}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{s.title}</p>
                    </div>
                  ))}
                </div>
                <div className="relative flex" style={{ height: rows * ROW }}>
                  <div className="w-16 shrink-0 border-e border-border">
                    {Array.from({ length: END_HOUR - START_HOUR }).map((_, i) => (
                      <div key={i} className="border-b border-border/50 pe-2 pt-1 text-end text-[10px] text-muted-foreground" style={{ height: ROW * 2 }}>
                        {String(START_HOUR + i).padStart(2, '0')}:00
                      </div>
                    ))}
                  </div>
                  {columns.map((s) => (
                    <div key={s.id} className="relative flex-1 border-e border-border last:border-e-0">
                      {Array.from({ length: END_HOUR - START_HOUR }).map((_, i) => (
                        <div key={i} className="border-b border-border/50" style={{ height: ROW * 2 }} />
                      ))}
                      {bookings.filter((b) => b.staff_id === s.id).map((b) => {
                        const start = b.start_at.slice(11, 16).split(':').map(Number);
                        const mins = (start[0] - START_HOUR) * 60 + start[1];
                        const height = Math.max(28, (b.duration_min / 30) * ROW - 4);
                        return (
                          <div key={b.id} className={cn('absolute inset-x-1 overflow-hidden rounded-md border-s-[3px] px-2 py-1 text-[10px] shadow-sm',
                            b.status === 'pending' ? 'border-s-amber-500 bg-amber-50 dark:bg-amber-950/40' :
                            b.status === 'completed' ? 'border-s-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' :
                            b.status === 'cancelled' ? 'border-s-slate-400 bg-muted' : 'border-s-primary bg-primary-soft')}
                            style={{ top: Math.max(0, (mins / 30) * ROW), height }}>
                            <p className="truncate font-medium">{formatTime(b.start_at, lang)} · {b.customer_name}</p>
                            {height >= 46 && <p className="truncate text-muted-foreground">{lang === 'ar' ? b.service_ar : b.service_en}</p>}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        )}

      <div className="mt-3 flex flex-wrap gap-2 px-1 text-[11px] text-muted-foreground">
        {(['pending', 'confirmed', 'completed', 'cancelled'] as const).map((s) => (
          <span key={s} className="flex items-center gap-1.5"><StatusBadge status={s} /></span>
        ))}
      </div>
    </div>
  );
}
