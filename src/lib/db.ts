import { Appointment, Customer, Device, Invoice, Reminder, Service, ServicePart, Settings, SmsLog, User, FREE_CUSTOMER_LIMIT } from './types';
import { addMonthsISO, jalaliYear, todayISO } from './jalali';

// لایه ذخیره‌سازی محلی (Offline-First). همه داده‌ها در localStorage مرورگر/وب‌ویو APK می‌مانند.
export interface DBShape {
  user: User | null;
  customers: Customer[];
  devices: Device[];
  services: Service[];
  invoices: Invoice[];
  reminders: Reminder[];
  appointments: Appointment[];
  sms_logs: SmsLog[];
  settings: Settings;
  sync_queue: { id: string; table: string; record_id: string; op: string; at: string; synced: boolean }[];
}

const KEY = 'servicyar_db_v1';

export const uid = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
};

export const defaultSettings = (): Settings => ({
  default_interval_months: 6,
  sms_hour: 10,
  sms_template: 'مشتری گرامی {نام_مشتری}، موعد سرویس {نوع_دستگاه} شما فرا رسیده است. {نام_سرویسکار} — {شماره_تماس}',
  invoice_prefix: 'SR',
  show_logo: true,
  show_address: true,
  invoice_footer: 'مدیریت شده با اپلیکیشن سرویس‌یار — دانلود از کافه‌بازار',
  auto_backup: false,
  bazaar_rsa_key: '',
  invoice_counter: 0,
  custom_specialties: [],
  custom_service_types: [],
});

export const emptyDB = (): DBShape => ({
  user: null,
  customers: [],
  devices: [],
  services: [],
  invoices: [],
  reminders: [],
  appointments: [],
  sms_logs: [],
  settings: defaultSettings(),
  sync_queue: [],
});

export function loadDB(): DBShape {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyDB();
    const parsed = JSON.parse(raw);
    const base = emptyDB();
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings || {}) },
      appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
    };
  } catch {
    return emptyDB();
  }
}

export function saveDB(db: DBShape) {
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function isGold(db: DBShape): boolean {
  const u = db.user;
  if (!u) return false;
  if (u.subscription_type === 'free') {
    // ۷ روز تست رایگان نسخه طلایی
    if (db.settings.trial_started_at) {
      const start = new Date(db.settings.trial_started_at).getTime();
      return Date.now() - start < 7 * 86400000;
    }
    return false;
  }
  if (u.subscription_expires_at) {
    return new Date(u.subscription_expires_at + 'T23:59:59').getTime() >= Date.now();
  }
  return true;
}

export function activeCustomers(db: DBShape): Customer[] {
  return db.customers.filter((c) => c.is_active);
}

export function canAddCustomer(db: DBShape): boolean {
  return isGold(db) || activeCustomers(db).length < FREE_CUSTOMER_LIMIT;
}

export function nextInvoiceNumber(db: DBShape, dateISO: string): { number: string; counter: number; year: number } {
  const jy = jalaliYear(dateISO);
  const series = db.settings.invoice_series_year;
  const counter = series === jy ? db.settings.invoice_counter + 1 : 1;
  const prefix = db.settings.invoice_prefix || 'SR';
  return { number: `${prefix}-${jy}-${String(counter).padStart(4, '0')}`, counter, year: jy };
}

// ---------- ثبت سرویس: ذخیره + آپدیت آمار مشتری + ساخت یادآوری ----------
export interface NewServiceInput {
  customer_id: string;
  device_id: string;
  service_date: string;
  service_type: Service['service_type'];
  description: string;
  labor_cost: number;
  travel_cost: number;
  parts: { part_name: string; quantity: number; unit_price: number }[];
  payment_method: Service['payment_method'];
  payment_status: Service['payment_status'];
  next_reminder_date?: string;
  reminder_interval_months: number;
  notes?: string;
  photos?: string[];
}

export function insertService(db: DBShape, input: NewServiceInput): { db: DBShape; service: Service } {
  const id = uid();
  const parts: ServicePart[] = input.parts
    .filter((p) => p.part_name.trim() !== '')
    .map((p) => ({
      id: uid(),
      service_id: id,
      part_name: p.part_name.trim(),
      quantity: p.quantity || 1,
      unit_price: p.unit_price || 0,
      total_price: (p.quantity || 1) * (p.unit_price || 0),
    }));
  const parts_cost = parts.reduce((s, p) => s + p.total_price, 0);
  const total_amount = parts_cost + (input.labor_cost || 0) + (input.travel_cost || 0);
  const now = new Date().toISOString();
  const service: Service = {
    id,
    device_id: input.device_id,
    customer_id: input.customer_id,
    service_date: input.service_date,
    service_type: input.service_type,
    description: input.description,
    labor_cost: input.labor_cost || 0,
    parts_cost,
    travel_cost: input.travel_cost || 0,
    total_amount,
    payment_method: input.payment_status === 'credit' ? 'credit' : input.payment_method,
    payment_status: input.payment_status,
    next_reminder_date: input.next_reminder_date,
    reminder_interval_months: input.reminder_interval_months,
    photos: input.photos || [],
    notes: input.notes,
    created_at: now,
    updated_at: now,
    parts,
  };

  const customers = db.customers.map((c) => {
    if (c.id !== input.customer_id) return c;
    const paidInc = input.payment_status === 'paid' ? total_amount : 0;
    const last = !c.last_service_date || input.service_date > c.last_service_date ? input.service_date : c.last_service_date;
    return {
      ...c,
      total_paid: c.total_paid + paidInc,
      service_count: c.service_count + 1,
      last_service_date: last,
      updated_at: now,
    };
  });

  const reminders = [...db.reminders];
  if (input.next_reminder_date) {
    reminders.push({
      id: uid(),
      service_id: id,
      customer_id: input.customer_id,
      device_id: input.device_id,
      reminder_date: input.next_reminder_date,
      reminder_type: 'notification',
      status: 'pending',
      created_at: now,
    });
  }

  const nextDb: DBShape = {
    ...db,
    customers,
    services: [service, ...db.services],
    reminders,
    sync_queue: [...db.sync_queue, { id: uid(), table: 'services', record_id: id, op: 'insert', at: now, synced: false }],
  };
  return { db: nextDb, service };
}

export function updateServiceInDB(db: DBShape, serviceId: string, input: NewServiceInput): DBShape {
  const now = new Date().toISOString();
  const old = db.services.find((s) => s.id === serviceId);
  if (!old) return db;
  const parts: ServicePart[] = input.parts
    .filter((p) => p.part_name.trim() !== '')
    .map((p) => ({
      id: uid(),
      service_id: serviceId,
      part_name: p.part_name.trim(),
      quantity: p.quantity || 1,
      unit_price: p.unit_price || 0,
      total_price: (p.quantity || 1) * (p.unit_price || 0),
    }));
  const parts_cost = parts.reduce((s, p) => s + p.total_price, 0);
  const total_amount = parts_cost + (input.labor_cost || 0) + (input.travel_cost || 0);
  const updated: Service = {
    ...old,
    ...input,
    parts,
    parts_cost,
    total_amount,
    payment_method: input.payment_status === 'credit' ? 'credit' : input.payment_method,
    updated_at: now,
  };

  // به‌روزرسانی آمار مشتری (قدیمی و جدید)
  let customers = db.customers.map((c) => {
    if (c.id !== old.customer_id) return c;
    return {
      ...c,
      total_paid: Math.max(0, c.total_paid - (old.payment_status === 'paid' ? old.total_amount : 0)),
    };
  });
  customers = customers.map((c) => {
    if (c.id !== updated.customer_id) return c;
    return {
      ...c,
      total_paid: c.total_paid + (updated.payment_status === 'paid' ? total_amount : 0),
      last_service_date: updated.service_date,
      updated_at: now,
    };
  });

  // به‌روزرسانی یادآوری متصل
  const reminders = db.reminders.map((r) => {
    if (r.service_id !== serviceId || r.status !== 'pending') return r;
    if (!input.next_reminder_date) return { ...r, status: 'cancelled' as const };
    return { ...r, reminder_date: input.next_reminder_date };
  });

  return {
    ...db,
    customers,
    reminders,
    services: db.services.map((s) => (s.id === serviceId ? updated : s)),
  };
}

export function deleteServiceFromDB(db: DBShape, serviceId: string): DBShape {
  const svc = db.services.find((s) => s.id === serviceId);
  if (!svc) return db;
  const customers = db.customers.map((c) =>
    c.id === svc.customer_id
      ? {
          ...c,
          total_paid: Math.max(0, c.total_paid - (svc.payment_status === 'paid' ? svc.total_amount : 0)),
          service_count: Math.max(0, c.service_count - 1),
        }
      : c,
  );
  return {
    ...db,
    customers,
    services: db.services.filter((s) => s.id !== serviceId),
    reminders: db.reminders.filter((r) => r.service_id !== serviceId),
    invoices: db.invoices.filter((i) => i.service_id !== serviceId),
  };
}

export function settleDebt(db: DBShape, serviceId: string): DBShape {
  const svc = db.services.find((s) => s.id === serviceId);
  if (!svc) return db;
  const now = new Date().toISOString();
  return {
    ...db,
    services: db.services.map((s) =>
      s.id === serviceId ? { ...s, payment_status: 'paid', payment_method: s.payment_method === 'credit' ? 'cash' : s.payment_method, updated_at: now } : s,
    ),
    customers: db.customers.map((c) =>
      c.id === svc.customer_id ? { ...c, total_paid: c.total_paid + svc.total_amount, updated_at: now } : c,
    ),
  };
}

export function createInvoiceRecord(db: DBShape, serviceId: string, dateISO: string): { db: DBShape; invoice: Invoice } {
  const existing = db.invoices.find((i) => i.service_id === serviceId);
  if (existing) return { db, invoice: existing };
  const { number, counter, year } = nextInvoiceNumber(db, dateISO);
  const invoice: Invoice = {
    id: uid(),
    service_id: serviceId,
    invoice_number: number,
    issue_date: new Date().toISOString(),
    sent_via: 'none',
    created_at: new Date().toISOString(),
  };
  return {
    db: {
      ...db,
      invoices: [invoice, ...db.invoices],
      settings: { ...db.settings, invoice_counter: counter, invoice_series_year: year },
    },
    invoice,
  };
}

export function dueReminders(db: DBShape, fromISO: string, toISO: string): Reminder[] {
  return db.reminders.filter((r) => r.status === 'pending' && r.reminder_date >= fromISO && r.reminder_date <= toISO);
}

export function reminderColor(dateISO: string): 'red' | 'orange' | 'green' {
  const today = todayISO();
  if (dateISO < today) return 'red';
  const diff = (new Date(dateISO).getTime() - new Date(today).getTime()) / 86400000;
  return diff <= 7 ? 'orange' : 'green';
}

export function nextReminderForCustomer(db: DBShape, customerId: string): string | undefined {
  const dates = db.reminders
    .filter((r) => r.customer_id === customerId && r.status === 'pending')
    .map((r) => r.reminder_date)
    .sort();
  return dates[0];
}

export function defaultReminderDate(fromISO: string, months: number): string {
  return addMonthsISO(fromISO, months);
}
