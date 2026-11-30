export interface StaffMember {
  id: number;
  name: string;
  title: string | null;
  email: string | null;
  phone: string | null;
  color: string;
  active: number;
  hours?: { id: number; staff_id: number; weekday: number; start_time: string; end_time: string }[];
}

export interface Service {
  id: number;
  name_en: string;
  name_ar: string;
  duration_min: number;
  price: number;
  deposit: number;
  color: string;
  active: number;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
  created_at: string;
  bookings?: number;
  last_visit?: string | null;
}

export type BookingStatus = 'pending' | 'confirmed' | 'arrived' | 'completed' | 'cancelled' | 'no_show';

export interface Booking {
  id: number;
  reference: string;
  customer_id: number;
  service_id: number;
  staff_id: number;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  source: 'staff' | 'online';
  notes: string | null;
  customer_name: string;
  customer_phone: string;
  service_en: string;
  service_ar: string;
  duration_min: number;
  price: number;
  staff_name: string;
  staff_color: string;
  paid: number;
  reminders_queued?: number;
}

export interface Slot { start: string; staff_id: number; staff_name: string }

export interface Reminder {
  id: number;
  booking_id: number;
  channel: 'sms' | 'whatsapp' | 'email';
  send_at: string;
  status: 'queued' | 'sent' | 'skipped';
  sent_at: string | null;
  reference: string;
  start_at: string;
  customer_name: string;
  customer_phone: string;
  service_en: string;
}
