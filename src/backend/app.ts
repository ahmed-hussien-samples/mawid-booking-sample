import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { db } from './db.js';
import { authenticate, findUserByEmail, hashPassword, requireRole, signToken, verifyPassword } from './auth.js';

const app = express();
app.use(cors());
app.use(express.json());

const SLOT_STEP = 15;

function pad(n: number) { return String(n).padStart(2, '0'); }
function toLocal(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fromLocal(s: string) { const [d, t] = s.split('T'); const [y, m, da] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number); return new Date(y, m - 1, da, h, mi); }
function addMinutes(local: string, minutes: number) { const d = fromLocal(local); d.setMinutes(d.getMinutes() + minutes); return toLocal(d); }
function weekday(local: string) { return fromLocal(local).getDay(); }
function todayLocal() { return toLocal(new Date()).slice(0, 10); }

app.post('/api/auth/login', (req, res) => {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Email and password are required' });
  const user = findUserByEmail(parsed.data.email.trim().toLowerCase());
  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) return res.status(401).json({ error: 'Wrong email or password' });
  const payload = { id: user.id, name: user.name, email: user.email, role: user.role, specialty: null };
  res.json({ token: signToken(payload), user: payload });
});
app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: req.user }));

// ---------- Dashboard ----------
app.get('/api/dashboard', authenticate, (req, res) => {
  const today = String(req.query.date || todayLocal()).slice(0, 10);
  const stats = {
    todayBookings: (db.prepare(`SELECT count(*) n FROM bookings WHERE substr(start_at,1,10)=? AND status NOT IN ('cancelled')`).get(today) as any).n,
    pending: (db.prepare(`SELECT count(*) n FROM bookings WHERE status='pending'`).get() as any).n,
    customers: (db.prepare(`SELECT count(*) n FROM customers`).get() as any).n,
    depositsToday: (db.prepare(`SELECT coalesce(sum(amount),0) v FROM payments WHERE substr(paid_at,1,10)=?`).get(today) as any).v,
    revenueMonth: (db.prepare(`SELECT coalesce(sum(amount),0) v FROM payments WHERE substr(paid_at,1,7)=?`).get(today.slice(0, 7)) as any).v,
    upcomingReminders: (db.prepare(`SELECT count(*) n FROM reminders WHERE status='queued'`).get() as any).n,
  };
  const schedule = db.prepare(`
    SELECT b.*, c.name AS customer_name, c.phone AS customer_phone, s.name_en AS service_en, s.name_ar AS service_ar, st.name AS staff_name, st.color AS staff_color,
      coalesce((SELECT sum(amount) FROM payments WHERE booking_id=b.id),0) AS paid
    FROM bookings b JOIN customers c ON c.id=b.customer_id JOIN services s ON s.id=b.service_id JOIN staff st ON st.id=b.staff_id
    WHERE substr(b.start_at,1,10)=? ORDER BY b.start_at`).all(today);
  const week = db.prepare(`SELECT substr(start_at,1,10) day, count(*) n FROM bookings WHERE substr(start_at,1,10) BETWEEN date(?,'-6 days') AND ? GROUP BY day ORDER BY day`).all(today, today);
  const byStaff = db.prepare(`SELECT st.name, st.color, count(b.id) n FROM staff st LEFT JOIN bookings b ON b.staff_id=st.id AND substr(b.start_at,1,10)=? GROUP BY st.id ORDER BY st.name`).all(today);
  res.json({ date: today, stats, schedule, week, byStaff });
});

// ---------- Availability ----------
interface SlotOpts { date: string; serviceId: number; staffId?: number }
function buildSlots({ date, serviceId, staffId }: SlotOpts) {
  const service = db.prepare('SELECT * FROM services WHERE id=?').get(serviceId) as any;
  if (!service) return [];
  const staffRows = staffId
    ? (db.prepare('SELECT * FROM staff WHERE id=? AND active=1').all(staffId) as any[])
    : (db.prepare('SELECT * FROM staff WHERE active=1 ORDER BY name').all() as any[]);
  const wd = weekday(`${date}T12:00`);
  const now = new Date();
  const slots: { start: string; staff_id: number; staff_name: string }[] = [];
  for (const staff of staffRows) {
    const hours = db.prepare('SELECT * FROM staff_hours WHERE staff_id=? AND weekday=?').all(staff.id, wd) as any[];
    for (const h of hours) {
      let cursor = `${date}T${h.start_time}`;
      const end = `${date}T${h.end_time}`;
      while (addMinutes(cursor, service.duration_min) <= end) {
        const slotEnd = addMinutes(cursor, service.duration_min);
        const busy = db.prepare(`SELECT id FROM bookings WHERE staff_id=? AND status!='cancelled' AND start_at < ? AND end_at > ?`).get(staff.id, slotEnd, cursor);
        if (!busy && fromLocal(cursor) > now) slots.push({ start: cursor, staff_id: staff.id, staff_name: staff.name });
        cursor = addMinutes(cursor, SLOT_STEP);
      }
    }
  }
  return slots.sort((a, b) => a.start.localeCompare(b.start));
}

app.get('/api/availability', authenticate, (req, res) => {
  const date = String(req.query.date || todayLocal()).slice(0, 10);
  const serviceId = Number(req.query.service_id);
  const staffId = req.query.staff_id ? Number(req.query.staff_id) : undefined;
  if (!serviceId) return res.status(400).json({ error: 'service_id is required' });
  res.json({ slots: buildSlots({ date, serviceId, staffId }) });
});

// ---------- Staff ----------
app.get('/api/staff', authenticate, (req, res) => {
  const rows = db.prepare('SELECT * FROM staff ORDER BY name').all() as any[];
  const hours = db.prepare('SELECT * FROM staff_hours ORDER BY weekday, start_time').all() as any[];
  res.json({ staff: rows.map((s) => ({ ...s, hours: hours.filter((h) => h.staff_id === s.id) })) });
});
app.post('/api/staff', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const schema = z.object({ name: z.string().min(2), title: z.string().optional(), email: z.string().optional(), phone: z.string().optional(), color: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Staff name is required' });
  const d = parsed.data;
  const info = db.prepare('INSERT INTO staff (name, title, email, phone, color) VALUES (?,?,?,?,?)').run(d.name, d.title ?? null, d.email ?? null, d.phone ?? null, d.color ?? 'teal');
  const id = Number(info.lastInsertRowid);
  // Default working week: Sunday to Thursday, 9:00 to 17:00.
  const ins = db.prepare('INSERT INTO staff_hours (staff_id, weekday, start_time, end_time) VALUES (?,?,?,?)');
  [0, 1, 2, 3, 4].forEach((wd) => ins.run(id, wd, '09:00', '17:00'));
  res.status(201).json({ staff: db.prepare('SELECT * FROM staff WHERE id=?').get(id) });
});
app.patch('/api/staff/:id', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const schema = z.object({ name: z.string().optional(), title: z.string().optional(), active: z.boolean().optional(), hours: z.array(z.object({ weekday: z.number().int().min(0).max(6), start_time: z.string(), end_time: z.string() })).optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid staff update' });
  const cur = db.prepare('SELECT * FROM staff WHERE id=?').get(req.params.id) as any;
  if (!cur) return res.status(404).json({ error: 'Staff member not found' });
  const d = parsed.data;
  db.prepare('UPDATE staff SET name=?, title=?, active=? WHERE id=?').run(d.name ?? cur.name, d.title ?? cur.title, d.active === undefined ? cur.active : Number(d.active), cur.id);
  if (d.hours) {
    db.prepare('DELETE FROM staff_hours WHERE staff_id=?').run(cur.id);
    const ins = db.prepare('INSERT INTO staff_hours (staff_id, weekday, start_time, end_time) VALUES (?,?,?,?)');
    d.hours.forEach((h) => ins.run(cur.id, h.weekday, h.start_time, h.end_time));
  }
  res.json({ staff: db.prepare('SELECT * FROM staff WHERE id=?').get(cur.id) });
});

// ---------- Services ----------
app.get('/api/services', authenticate, (_req, res) => res.json({ services: db.prepare('SELECT * FROM services ORDER BY name_en').all() }));
app.post('/api/services', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const schema = z.object({ name_en: z.string().min(2), name_ar: z.string().min(1), duration_min: z.number().int().min(5).max(480), price: z.number().min(0), deposit: z.number().min(0).default(0) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Service name, duration and price are required' });
  const d = parsed.data;
  const info = db.prepare('INSERT INTO services (name_en, name_ar, duration_min, price, deposit) VALUES (?,?,?,?,?)').run(d.name_en, d.name_ar, d.duration_min, d.price, d.deposit);
  res.status(201).json({ service: db.prepare('SELECT * FROM services WHERE id=?').get(info.lastInsertRowid) });
});
app.patch('/api/services/:id', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const schema = z.object({ name_en: z.string().optional(), name_ar: z.string().optional(), duration_min: z.number().optional(), price: z.number().optional(), deposit: z.number().optional(), active: z.boolean().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid service update' });
  const cur = db.prepare('SELECT * FROM services WHERE id=?').get(req.params.id) as any;
  if (!cur) return res.status(404).json({ error: 'Service not found' });
  const d = parsed.data;
  db.prepare('UPDATE services SET name_en=?, name_ar=?, duration_min=?, price=?, deposit=?, active=? WHERE id=?')
    .run(d.name_en ?? cur.name_en, d.name_ar ?? cur.name_ar, d.duration_min ?? cur.duration_min, d.price ?? cur.price, d.deposit ?? cur.deposit, d.active === undefined ? cur.active : Number(d.active), cur.id);
  res.json({ service: db.prepare('SELECT * FROM services WHERE id=?').get(cur.id) });
});

// ---------- Customers ----------
app.get('/api/customers', authenticate, (req, res) => {
  const q = String(req.query.q || '').trim();
  const rows = q
    ? db.prepare(`SELECT c.*, (SELECT count(*) FROM bookings WHERE customer_id=c.id) AS bookings, (SELECT max(start_at) FROM bookings WHERE customer_id=c.id) AS last_visit
        FROM customers c WHERE c.name LIKE ? OR c.phone LIKE ? ORDER BY c.name LIMIT 100`).all(`%${q}%`, `%${q}%`)
    : db.prepare(`SELECT c.*, (SELECT count(*) FROM bookings WHERE customer_id=c.id) AS bookings, (SELECT max(start_at) FROM bookings WHERE customer_id=c.id) AS last_visit FROM customers c ORDER BY c.created_at DESC LIMIT 100`).all();
  res.json({ customers: rows, total: (db.prepare('SELECT count(*) n FROM customers').get() as any).n });
});

// ---------- Bookings ----------
const bookingSchema = z.object({
  customer_id: z.number().int().optional(),
  customer: z.object({ name: z.string().min(2), phone: z.string().min(4), email: z.string().optional(), notes: z.string().optional() }).optional(),
  service_id: z.number().int(),
  staff_id: z.number().int(),
  start_at: z.string().min(10),
  notes: z.string().optional(),
  source: z.enum(['staff', 'online']).default('staff'),
});

function nextRef() {
  const n = (db.prepare('SELECT count(*) n FROM bookings').get() as any).n + 1;
  return `BK-${String(n).padStart(4, '0')}`;
}

function createBooking(input: z.infer<typeof bookingSchema>) {
  const service = db.prepare('SELECT * FROM services WHERE id=?').get(input.service_id) as any;
  if (!service) return { error: 'Service not found', code: 400 };
  const start = input.start_at;
  const end = addMinutes(start, service.duration_min);
  const clash = db.prepare(`SELECT id FROM bookings WHERE staff_id=? AND status!='cancelled' AND start_at < ? AND end_at > ?`).get(input.staff_id, end, start);
  if (clash) return { error: 'That slot was just taken. Please pick another time.', code: 409 };
  const hours = db.prepare('SELECT * FROM staff_hours WHERE staff_id=? AND weekday=?').all(input.staff_id, weekday(start)) as any[];
  const inside = hours.some((h) => `${start.slice(0, 10)}T${h.start_time}` <= start && end <= `${start.slice(0, 10)}T${h.end_time}`);
  if (!inside) return { error: 'That time is outside the staff working hours.', code: 400 };

  let customerId = input.customer_id;
  if (!customerId && input.customer) {
    const existing = db.prepare('SELECT id FROM customers WHERE phone=?').get(input.customer.phone) as any;
    customerId = existing?.id ?? Number(db.prepare('INSERT INTO customers (name, phone, email, notes) VALUES (?,?,?,?)').run(input.customer.name, input.customer.phone, input.customer.email ?? null, input.customer.notes ?? null).lastInsertRowid);
  }
  if (!customerId) return { error: 'Customer is required', code: 400 };

  const info = db.prepare(`INSERT INTO bookings (reference, customer_id, service_id, staff_id, start_at, end_at, status, source, notes)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(nextRef(), customerId, input.service_id, input.staff_id, start, end, input.source === 'online' ? 'pending' : 'confirmed', input.source, input.notes ?? null);
  const bookingId = Number(info.lastInsertRowid);
  const remind = db.prepare('INSERT INTO reminders (booking_id, channel, send_at, status) VALUES (?,?,?,?)');
  const dayBefore = addMinutes(start, -24 * 60);
  if (fromLocal(dayBefore) > new Date()) remind.run(bookingId, 'whatsapp', dayBefore, 'queued');
  const hoursBefore = addMinutes(start, -120);
  if (fromLocal(hoursBefore) > new Date()) remind.run(bookingId, 'sms', hoursBefore, 'queued');
  return { id: bookingId };
}

app.get('/api/bookings', authenticate, (req, res) => {
  const from = String(req.query.from || todayLocal()).slice(0, 10);
  const to = String(req.query.to || from).slice(0, 10);
  const status = String(req.query.status || '');
  const rows = db.prepare(`
    SELECT b.*, c.name AS customer_name, c.phone AS customer_phone, s.name_en AS service_en, s.name_ar AS service_ar, s.duration_min, s.price,
      st.name AS staff_name, st.color AS staff_color,
      coalesce((SELECT sum(amount) FROM payments WHERE booking_id=b.id),0) AS paid,
      (SELECT count(*) FROM reminders WHERE booking_id=b.id AND status='queued') AS reminders_queued
    FROM bookings b JOIN customers c ON c.id=b.customer_id JOIN services s ON s.id=b.service_id JOIN staff st ON st.id=b.staff_id
    WHERE substr(b.start_at,1,10) BETWEEN ? AND ? ${status ? 'AND b.status=?' : ''}
    ORDER BY b.start_at`).all(...(status ? [from, to, status] : [from, to]));
  res.json({ bookings: rows });
});

app.post('/api/bookings', authenticate, (req, res) => {
  const parsed = bookingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Service, staff and time are required' });
  const result = createBooking(parsed.data);
  if ('error' in result) return res.status(result.code).json({ error: result.error });
  res.status(201).json({ booking: db.prepare('SELECT * FROM bookings WHERE id=?').get(result.id) });
});

app.patch('/api/bookings/:id', authenticate, (req, res) => {
  const schema = z.object({ status: z.enum(['pending', 'confirmed', 'arrived', 'completed', 'cancelled', 'no_show']).optional(), notes: z.string().optional(), start_at: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid booking update' });
  const cur = db.prepare('SELECT * FROM bookings WHERE id=?').get(req.params.id) as any;
  if (!cur) return res.status(404).json({ error: 'Booking not found' });
  let start = cur.start_at, end = cur.end_at;
  if (parsed.data.start_at) {
    const duration = Math.max(5, Math.round((fromLocal(cur.end_at).getTime() - fromLocal(cur.start_at).getTime()) / 60000));
    start = parsed.data.start_at;
    end = addMinutes(start, duration);
    const clash = db.prepare(`SELECT id FROM bookings WHERE staff_id=? AND id!=? AND status!='cancelled' AND start_at < ? AND end_at > ?`).get(cur.staff_id, cur.id, end, start);
    if (clash) return res.status(409).json({ error: 'That slot is already taken' });
  }
  db.prepare('UPDATE bookings SET status=?, start_at=?, end_at=?, notes=? WHERE id=?').run(parsed.data.status ?? cur.status, start, end, parsed.data.notes ?? cur.notes, cur.id);
  res.json({ booking: db.prepare('SELECT * FROM bookings WHERE id=?').get(cur.id) });
});

app.post('/api/bookings/:id/payments', authenticate, requireRole('admin', 'manager', 'receptionist'), (req, res) => {
  const schema = z.object({ amount: z.number().positive(), method: z.enum(['cash', 'card', 'transfer']).default('cash'), kind: z.enum(['deposit', 'balance']).default('deposit') });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'A payment amount is required' });
  const booking = db.prepare('SELECT * FROM bookings WHERE id=?').get(req.params.id) as any;
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  db.prepare('INSERT INTO payments (booking_id, amount, method, kind, paid_at) VALUES (?,?,?,?,?)').run(booking.id, parsed.data.amount, parsed.data.method, parsed.data.kind, toLocal(new Date()));
  res.status(201).json({ ok: true });
});

// ---------- Reminders ----------
app.get('/api/reminders', authenticate, (_req, res) => {
  const rows = db.prepare(`SELECT r.*, b.reference, b.start_at, c.name AS customer_name, c.phone AS customer_phone, s.name_en AS service_en
    FROM reminders r JOIN bookings b ON b.id=r.booking_id JOIN customers c ON c.id=b.customer_id JOIN services s ON s.id=b.service_id
    ORDER BY CASE r.status WHEN 'queued' THEN 0 ELSE 1 END, r.send_at LIMIT 100`).all();
  res.json({ reminders: rows });
});
app.post('/api/reminders/:id/send', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM reminders WHERE id=?').get(req.params.id) as any;
  if (!row) return res.status(404).json({ error: 'Reminder not found' });
  db.prepare("UPDATE reminders SET status='sent', sent_at=? WHERE id=?").run(toLocal(new Date()), row.id);
  res.json({ reminder: db.prepare('SELECT * FROM reminders WHERE id=?').get(row.id) });
});

// ---------- Public booking (no auth) ----------
app.get('/api/public/info', (_req, res) => {
  const services = db.prepare('SELECT id, name_en, name_ar, duration_min, price, deposit, color FROM services WHERE active=1 ORDER BY name_en').all();
  const staff = db.prepare('SELECT id, name, title, color FROM staff WHERE active=1 ORDER BY name').all();
  res.json({ services, staff });
});
app.get('/api/public/availability', (req, res) => {
  const date = String(req.query.date || todayLocal()).slice(0, 10);
  const serviceId = Number(req.query.service_id);
  if (!serviceId) return res.status(400).json({ error: 'service_id is required' });
  res.json({ slots: buildSlots({ date, serviceId }) });
});
app.post('/api/public/bookings', (req, res) => {
  const parsed = bookingSchema.safeParse({ ...req.body, source: 'online' });
  if (!parsed.success) return res.status(400).json({ error: 'Name, phone, service and time are required' });
  const result = createBooking(parsed.data);
  if ('error' in result) return res.status(result.code).json({ error: result.error });
  const booking = db.prepare('SELECT reference, start_at FROM bookings WHERE id=?').get(result.id);
  res.status(201).json({ booking });
});

// ---------- Settings ----------
app.get('/api/settings', authenticate, (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all() as any[];
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});
app.patch('/api/settings', authenticate, requireRole('admin'), (req, res) => {
  const parsed = z.record(z.string()).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid settings payload' });
  const upsert = db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  db.transaction(() => { for (const [k, v] of Object.entries(parsed.data)) upsert.run(k, v); })();
  const rows = db.prepare('SELECT key, value FROM settings').all() as any[];
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));
export { app };
