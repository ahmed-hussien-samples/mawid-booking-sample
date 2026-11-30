import { db, openDb } from './db.js';
import { hashPassword } from './auth.js';

function pad(n: number) { return String(n).padStart(2, '0'); }
function day(offset: number) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d; }
function at(offset: number, hour: number, minute = 0) {
  const d = day(offset); d.setHours(hour, minute, 0, 0);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function addMin(local: string, min: number) {
  const [d, t] = local.split('T'); const [y, m, da] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number);
  const dt = new Date(y, m - 1, da, h, mi + min);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function seed(target = db) {
  target.exec(`DELETE FROM reminders; DELETE FROM payments; DELETE FROM bookings; DELETE FROM customers;
    DELETE FROM staff_hours; DELETE FROM staff; DELETE FROM services; DELETE FROM users; DELETE FROM settings; DELETE FROM sqlite_sequence;`);

  const users: [string, string, string, string][] = [
    ['Yasmin Adel', 'admin@mawid.demo', 'admin1234', 'admin'],
    ['Karim Fouad', 'manager@mawid.demo', 'manager1234', 'manager'],
    ['Hoda Samir', 'reception@mawid.demo', 'reception1234', 'receptionist'],
  ];
  const insUser = target.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)');
  users.forEach(([n, e, p, r]) => insUser.run(n, e, hashPassword(p), r));

  const staff: [string, string, string][] = [
    ['Sara Mansour', 'Senior stylist', 'teal'],
    ['Omar Adel', 'Barber', 'blue'],
    ['Nour Hassan', 'Massage therapist', 'violet'],
    ['Dina Kamal', 'Aesthetician', 'amber'],
  ];
  const insStaff = target.prepare('INSERT INTO staff (name, title, color) VALUES (?,?,?)');
  const insHours = target.prepare('INSERT INTO staff_hours (staff_id, weekday, start_time, end_time) VALUES (?,?,?,?)');
  const staffIds = staff.map(([name, title, color]) => {
    const id = Number(insStaff.run(name, title, color).lastInsertRowid);
    [0, 1, 2, 3, 4].forEach((wd) => insHours.run(id, wd, '10:00', '19:00'));
    insHours.run(id, 6, '12:00', '18:00');
    return id;
  });

  const services: [string, string, number, number, number, string][] = [
    ['Signature haircut', 'قص شعر مميز', 45, 350, 50, 'teal'],
    ['Beard trim', 'تهذيب اللحية', 20, 150, 0, 'blue'],
    ['Deep tissue massage', 'مساج عميق', 60, 600, 100, 'violet'],
    ['Express facial', 'تنظيف بشرة سريع', 45, 500, 100, 'amber'],
    ['Consultation', 'استشارة', 30, 250, 0, 'rose'],
  ];
  const insService = target.prepare('INSERT INTO services (name_en, name_ar, duration_min, price, deposit, color) VALUES (?,?,?,?,?,?)');
  const serviceIds = services.map((s) => Number(insService.run(s[0], s[1], s[2], s[3], s[4], s[5]).lastInsertRowid));

  const names = ['Layla Ibrahim', 'Hassan Ali', 'Mariam Fouad', 'Ahmed Nabil', 'Salma Hany', 'Youssef Tarek', 'Rania Samir', 'Khaled Omar',
    'Farida Adel', 'Mostafa Zaki', 'Aya Mahmoud', 'Tarek Lotfy', 'Dalia Nasser', 'Omar Sherif', 'Hana Gamal', 'Sherif Rashad',
    'Yasmin Youssef', 'Ibrahim Saad', 'Nada Ashraf', 'Amr Hany'];
  const insCustomer = target.prepare('INSERT INTO customers (name, phone, email, created_at) VALUES (?,?,?,?)');
  const customerIds = names.map((name, i) => Number(insCustomer.run(name, `+20 1${i % 3}0 ${100 + i} ${2000 + i}`, i % 3 === 0 ? `${name.split(' ')[0].toLowerCase()}@mail.demo` : null, at(-90 + i * 3, 12)).lastInsertRowid));

  const insBooking = target.prepare(`INSERT INTO bookings (reference, customer_id, service_id, staff_id, start_at, end_at, status, source, notes)
    VALUES (?,?,?,?,?,?,?,?,?)`);
  const insPayment = target.prepare('INSERT INTO payments (booking_id, amount, method, kind, paid_at) VALUES (?,?,?,?,?)');
  const insReminder = target.prepare('INSERT INTO reminders (booking_id, channel, send_at, status) VALUES (?,?,?,?)');
  let ref = 1;
  const pastStatuses = ['completed', 'completed', 'completed', 'no_show', 'cancelled'];

  for (let d = -12; d <= 9; d++) {
    if (d === 5 || d === 6) continue;
    const perDay = d === 0 ? 8 : 3 + (Math.abs(d) % 3);
    for (let k = 0; k < perDay; k++) {
      const svc = services[(k + Math.abs(d)) % services.length];
      const serviceId = serviceIds[(k + Math.abs(d)) % serviceIds.length];
      const staffId = staffIds[(k + Math.abs(d) * 2) % staffIds.length];
      const start = at(d, 10 + k, k % 2 === 0 ? 0 : 30);
      const status = d < 0 ? pastStatuses[(k + Math.abs(d)) % pastStatuses.length] : d === 0 && k < 3 ? 'completed' : 'confirmed';
      const info = insBooking.run(`BK-${String(ref++).padStart(4, '0')}`, customerIds[(k * 3 + Math.abs(d)) % customerIds.length], serviceId, staffId, start, addMin(start, svc[2]), status, k % 4 === 0 ? 'online' : 'staff', null);
      const bookingId = Number(info.lastInsertRowid);
      if (svc[4] > 0 && (status === 'completed' || status === 'confirmed')) {
        insPayment.run(bookingId, svc[4], k % 2 ? 'card' : 'cash', 'deposit', `${start.slice(0, 10)}T09:30`);
      }
      if (status === 'confirmed') {
        insReminder.run(bookingId, 'whatsapp', addMin(start, -1440), 'queued');
        insReminder.run(bookingId, 'sms', addMin(start, -120), 'queued');
      }
    }
  }

  const settings: [string, string][] = [
    ['business_name', 'Cedar Studio'],
    ['business_phone', '+20 3 555 0142'],
    ['business_address', '24 Baghdad Street, Smouha, Alexandria'],
    ['currency', 'EGP'],
    ['slot_minutes', '15'],
    ['deposit_note', 'A deposit confirms your booking and comes off the final bill.'],
  ];
  const insSetting = target.prepare('INSERT INTO settings (key, value) VALUES (?,?)');
  settings.forEach(([k, v]) => insSetting.run(k, v));

  return { staff: staffIds.length, services: serviceIds.length, customers: customerIds.length, bookings: ref - 1 };
}

if (process.argv[1] && process.argv[1].endsWith('seed.ts')) console.log('Seeded booking demo:', seed(openDb()));
