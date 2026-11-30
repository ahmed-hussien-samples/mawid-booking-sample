import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CalendarDays, Plus, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { cn, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/layout/app-shell';
import type { Booking } from '@/lib/types';

interface DashData {
  stats: { todayBookings: number; pending: number; customers: number; depositsToday: number; revenueMonth: number; upcomingReminders: number };
  schedule: Booking[];
  week: { day: string; n: number }[];
  byStaff: { name: string; color: string; n: number }[];
}

export default function Dashboard() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [data, setData] = useState<DashData | null>(null);

  useEffect(() => { api.get<DashData>(`/dashboard?date=${todayISO()}`).then(setData).catch(() => setData(null)); }, []);

  const stats = data ? [
    { label: t('dash.todayBookings'), value: String(data.stats.todayBookings), icon: CalendarDays, hint: formatDate(new Date().toISOString(), lang, { weekday: 'long', day: 'numeric', month: 'long' }) },
    { label: t('dash.pending'), value: String(data.stats.pending), icon: Bell, hint: t('book.status.pending') },
    { label: t('dash.customers'), value: String(data.stats.customers), icon: Users, hint: t('common.all') },
    { label: t('dash.depositsToday'), value: formatMoney(data.stats.depositsToday, lang), icon: Wallet, hint: `${t('dash.revenueMonth')}: ${formatMoney(data.stats.revenueMonth, lang)}` },
  ] : [];

  const weekMax = Math.max(1, ...(data?.week.map((d) => d.n) || [1]));
  const next = data?.schedule.find((b) => ['pending', 'confirmed', 'arrived'].includes(b.status));

  return (
    <div>
      <PageHeader title={t('dash.greeting', { name: user?.name?.split(' ')[0] || '' })} subtitle={t('dash.subtitle')}
        actions={<Button size="sm" asChild><Link to="/bookings?new=1"><Plus className="h-4 w-4" />{t('dash.newBooking')}</Link></Button>} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="min-w-0 overflow-hidden p-4 sm:p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-soft text-accent-foreground"><s.icon className="h-4 w-4" /></span>
            </div>
            <p className="mt-3 break-words text-xl font-semibold tabular tracking-tight sm:text-2xl">{s.value}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{s.hint}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t('dash.schedule')}</CardTitle>
            <Button variant="ghost" size="sm" asChild className="text-xs"><Link to="/bookings">{t('dash.viewAll')} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" /></Link></Button>
          </CardHeader>
          <CardContent className="p-0">
            {!data ? <p className="px-5 py-10 text-center text-xs text-muted-foreground">{t('common.loading')}</p>
              : data.schedule.length === 0 ? <p className="px-5 py-10 text-center text-xs text-muted-foreground">{t('dash.empty')}</p>
              : (
                <ul className="divide-y divide-border">
                  {data.schedule.map((b) => (
                    <li key={b.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                      <span className="w-14 shrink-0 text-xs font-medium tabular text-muted-foreground">{formatTime(b.start_at, lang)}</span>
                      <span className={cn('h-9 w-1 shrink-0 rounded-full', b.status === 'completed' ? 'bg-emerald-500' : b.status === 'pending' ? 'bg-amber-500' : 'bg-primary/40')} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{b.customer_name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{lang === 'ar' ? b.service_ar : b.service_en} · {b.staff_name}</p>
                      </div>
                      <StatusBadge status={b.status} />
                    </li>
                  ))}
                </ul>
              )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>{t('dash.nextUp')}</CardTitle><CalendarDays className="h-4 w-4 text-muted-foreground" /></CardHeader>
            <CardContent>
              {next ? (
                <div>
                  <p className="text-sm font-medium">{next.customer_name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{lang === 'ar' ? next.service_ar : next.service_en}</p>
                  <div className="mt-3 flex items-center justify-between rounded-md bg-muted px-3 py-2">
                    <span className="text-xs text-muted-foreground">{formatTime(next.start_at, lang)}</span>
                    <StatusBadge status={next.status} />
                  </div>
                </div>
              ) : <p className="text-xs text-muted-foreground">{t('dash.empty')}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t('dash.byStaff')}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(data?.byStaff || []).map((s) => (
                <div key={s.name} className="flex items-center gap-2 text-xs">
                  <span className="w-28 truncate text-muted-foreground">{s.name}</span>
                  <span className="h-2 flex-1 rounded-full bg-muted">
                    <span className="block h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, (s.n / Math.max(1, ...(data?.byStaff.map((x) => x.n) || [1]))) * 100)}%` }} />
                  </span>
                  <span className="w-5 text-end tabular text-muted-foreground">{s.n}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>{t('dash.weekLoad')}</CardTitle></CardHeader>
        <CardContent>
          <div className="flex h-28 items-end gap-2">
            {(data?.week || []).map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[10px] tabular text-muted-foreground">{d.n}</span>
                <div className="w-full rounded-t bg-primary/80" style={{ height: `${Math.max(6, (d.n / weekMax) * 80)}px` }} />
                <span className="text-[10px] text-muted-foreground">{new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'narrow' }).format(new Date(d.day))}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
