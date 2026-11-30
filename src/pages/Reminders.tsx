import { useCallback, useEffect, useState } from 'react';
import { Bell, Info } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/layout/app-shell';
import type { Reminder } from '@/lib/types';

export default function Reminders() {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState<Reminder[]>([]);
  const load = useCallback(() => { api.get<{ reminders: Reminder[] }>('/reminders').then((r) => setRows(r.reminders)).catch(() => setRows([])); }, []);
  useEffect(load, [load]);

  async function send(r: Reminder) {
    await api.post(`/reminders/${r.id}/send`);
    load();
  }

  return (
    <div>
      <PageHeader title={t('rem.title')} subtitle={t('rem.subtitle')} />
      <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-card px-4 py-3 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{t('rem.note')}</span>
      </div>
      {rows.length === 0 ? <EmptyState title={t('rem.empty')} /> : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                <Bell className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.customer_name} · <span className="font-normal text-muted-foreground">{r.reference}</span></p>
                  <p className="truncate text-[11px] text-muted-foreground">{r.service_en} · {formatDateTime(r.start_at, lang)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{r.channel.toUpperCase()}</Badge>
                  <span className="text-[11px] text-muted-foreground">{formatDateTime(r.send_at, lang)}</span>
                  {r.status === 'queued'
                    ? <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => send(r)}>{t('rem.markSent')}</Button>
                    : <Badge variant={r.status === 'sent' ? 'green' : 'slate'}>{t(`rem.status.${r.status}` as 'rem.status.queued')}</Badge>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
