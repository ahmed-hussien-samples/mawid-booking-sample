/**
 * ONE FILE TO RE-SKIN THE PRODUCT.
 * Brand, palette, language, modules and role access all read from here.
 */
export type Language = 'en' | 'ar';
export type ModuleKey =
  | 'dashboard'
  | 'calendar'
  | 'bookings'
  | 'customers'
  | 'services'
  | 'staff'
  | 'reminders'
  | 'publicPage'
  | 'settings';

export const appConfig = {
  brand: {
    name: 'Mawid',
    nameAr: 'موعد',
    product: 'Booking',
    productAr: 'الحجز',
    tagline: 'Services, staff, slots and deposits in one calendar',
    taglineAr: 'الخدمات والفريق والمواعيد والعربون في تقويم واحد',
    logoMark: import.meta.env.BASE_URL + 'logo-mark.svg',
    supportEmail: 'hello@mawid.example',
  },

  theme: {
    light: {
      primary: '226 64% 40%',
      primaryForeground: '0 0% 100%',
      primarySoft: '226 70% 96%',
      accent: '226 60% 94%',
      accentForeground: '226 64% 30%',
      background: '40 20% 98%',
      ring: '226 64% 40%',
    },
    dark: {
      primary: '226 80% 68%',
      primaryForeground: '226 40% 8%',
      primarySoft: '226 40% 18%',
      accent: '226 35% 20%',
      accentForeground: '226 80% 85%',
      background: '228 20% 7%',
      ring: '226 80% 68%',
    },
    radius: '0.75rem',
  },

  locale: {
    default: 'en' as Language,
    supported: ['en', 'ar'] as Language[],
    rtl: ['ar'] as Language[],
    direction: { en: 'ltr', ar: 'rtl' } as Record<Language, 'ltr' | 'rtl'>,
  },

  currency: { code: 'EGP', symbol: 'EGP', locale: 'en-EG' },

  modules: {
    dashboard: true,
    calendar: true,
    bookings: true,
    customers: true,
    services: true,
    staff: true,
    reminders: true,
    publicPage: true,
    settings: true,
  } as Record<ModuleKey, boolean>,

  roleModules: {
    admin: ['dashboard', 'calendar', 'bookings', 'customers', 'services', 'staff', 'reminders', 'publicPage', 'settings'],
    manager: ['dashboard', 'calendar', 'bookings', 'customers', 'services', 'staff', 'reminders', 'publicPage'],
    receptionist: ['dashboard', 'calendar', 'bookings', 'customers', 'reminders', 'publicPage'],
  } as Record<string, ModuleKey[]>,

  sample: {
    enabled: true,
    label: 'Sample data',
    labelAr: 'بيانات تجريبية',
    note: 'Demo studio with fictional customers and bookings. Reminders are queued in the app only; no SMS or WhatsApp is sent.',
    noteAr: 'استوديو تجريبي بعملاء وحجوزات افتراضية. التذكيرات تُسجَّل داخل التطبيق فقط ولا تُرسل رسائل فعلية.',
  },

  slotMinutes: 15,
};

export type AppConfig = typeof appConfig;
