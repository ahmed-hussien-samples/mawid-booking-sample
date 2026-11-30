import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { useAuth } from '@/lib/auth';
import { appConfig, type ModuleKey } from '@/config/app.config';
import { useI18n } from '@/lib/i18n';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Calendar from '@/pages/Calendar';
import Bookings from '@/pages/Bookings';
import Customers from '@/pages/Customers';
import Services from '@/pages/Services';
import Staff from '@/pages/Staff';
import Reminders from '@/pages/Reminders';
import SettingsPage from '@/pages/Settings';
import PublicBook from '@/pages/PublicBook';
import NotFound from '@/pages/NotFound';

function Guard({ module, children }: { module: ModuleKey; children: React.ReactNode }) {
  const { user } = useAuth();
  const { t } = useI18n();
  if (!appConfig.modules[module]) return <Navigate to="/" replace />;
  const allowed = user ? appConfig.roleModules[user.role]?.includes(module) : false;
  if (!allowed) return <div className="py-16 text-center text-sm text-muted-foreground">{t('error.forbidden')}</div>;
  return <>{children}</>;
}

export function App() {
  const { user, loading } = useAuth();
  const { t } = useI18n();

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">{t('common.loading')}</div>;

  if (!user) {
    return (
      <Routes>
        <Route path="/book" element={<PublicBook />} />
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/book" element={<PublicBook />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<AppShell />}>
        <Route index element={<Guard module="dashboard"><Dashboard /></Guard>} />
        <Route path="calendar" element={<Guard module="calendar"><Calendar /></Guard>} />
        <Route path="bookings" element={<Guard module="bookings"><Bookings /></Guard>} />
        <Route path="customers" element={<Guard module="customers"><Customers /></Guard>} />
        <Route path="services" element={<Guard module="services"><Services /></Guard>} />
        <Route path="staff" element={<Guard module="staff"><Staff /></Guard>} />
        <Route path="reminders" element={<Guard module="reminders"><Reminders /></Guard>} />
        <Route path="settings" element={<Guard module="settings"><SettingsPage /></Guard>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
