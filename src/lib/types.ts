// انواع داده‌ای سرویس‌یار — تاریخ‌ها همگی به صورت ISO میلادی (YYYY-MM-DD) ذخیره می‌شوند
// تخصص و نوع سرویس می‌توانند متن دلخواه کاربر باشند (نه فقط مقادیر پیش‌فرض)
export type Specialty = string;
export type DeviceType = string;
export type ServiceType = string;
export type PaymentMethod = 'cash' | 'card' | 'check' | 'credit';
export type PaymentStatus = 'paid' | 'credit';
export type PlanType = 'free' | 'monthly' | '6month' | 'yearly';

export interface User {
  phone: string;
  full_name: string;
  business_name: string;
  specialties: Specialty[];
  logo_path?: string;
  business_address?: string;
  business_phone?: string;
  subscription_type: PlanType;
  subscription_expires_at?: string;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  landline?: string;
  address: string;
  district?: string;
  notes?: string;
  total_paid: number;
  service_count: number;
  last_service_date?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Device {
  id: string;
  customer_id: string;
  type: DeviceType;
  brand?: string;
  model?: string;
  install_date?: string;
  warranty_end_date?: string;
  notes?: string;
  is_active: boolean;
  created_at: string;
}

export interface ServicePart {
  id: string;
  service_id: string;
  part_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface Service {
  id: string;
  device_id: string;
  customer_id: string;
  service_date: string;
  service_type: ServiceType;
  description: string;
  labor_cost: number;
  parts_cost: number;
  travel_cost: number;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  next_reminder_date?: string;
  reminder_interval_months: number;
  photos?: string[];
  notes?: string;
  created_at: string;
  updated_at: string;
  parts?: ServicePart[];
}

export interface Invoice {
  id: string;
  service_id: string;
  invoice_number: string;
  issue_date: string;
  sent_via: 'whatsapp' | 'eitaa' | 'bale' | 'sms' | 'print' | 'none' | 'gallery' | 'share';
  created_at: string;
}

export interface Reminder {
  id: string;
  service_id: string;
  customer_id: string;
  device_id: string;
  reminder_date: string;
  reminder_type: 'notification' | 'sms' | 'both';
  status: 'pending' | 'sent' | 'completed' | 'cancelled';
  sent_at?: string;
  completed_at?: string;
  notes?: string;
  created_at: string;
}

// نوبت سرویس (رزرو وقت برای مراجعه به مشتری)
export interface Appointment {
  id: string;
  customer_id: string;
  device_id?: string;
  date: string;
  time?: string;
  description?: string;
  status: 'pending' | 'done' | 'cancelled';
  created_at: string;
}

export interface SmsLog {
  id: string;
  customer_id: string;
  phone_number: string;
  message: string;
  status: 'pending' | 'sent' | 'failed';
  sent_at?: string;
  error_message?: string;
  created_at: string;
}

export interface Settings {
  default_interval_months: number;
  sms_hour: number;
  sms_template: string;
  invoice_prefix: string;
  show_logo: boolean;
  show_address: boolean;
  invoice_footer: string;
  auto_backup: boolean;
  last_backup_at?: string;
  bazaar_rsa_key?: string;
  invoice_counter: number;
  invoice_series_year?: number;
  trial_started_at?: string;
  custom_specialties?: string[];
  custom_service_types?: string[];
}

export const SPECIALTY_LABELS: Record<string, string> = {
  package: 'پکیج',
  cooler: 'کولر گازی',
  water_purifier: 'تصفیه آب',
  elevator: 'آسانسور',
  engine_room: 'موتورخانه',
};

export const DEFAULT_SPECIALTIES: string[] = Object.keys(SPECIALTY_LABELS);

export const SERVICE_TYPE_LABELS: Record<string, string> = {
  periodic: 'سرویس دوره‌ای',
  repair: 'تعمیر',
  install: 'نصب',
  diagnosis: 'عیب‌یابی',
  warranty: 'گارانتی',
};

export const DEFAULT_SERVICE_TYPES: string[] = Object.keys(SERVICE_TYPE_LABELS);

// برچسب فارسی نوع دستگاه/تخصص؛ اگر متن دلخواه بود خودش برگردانده می‌شود
export function specialtyLabel(type: string): string {
  return SPECIALTY_LABELS[type] || type || 'دستگاه';
}

export function serviceTypeLabel(type: string): string {
  return SERVICE_TYPE_LABELS[type] || type || 'سرویس';
}

// فهرست کامل تخصص‌ها: پیش‌فرض‌ها + موارد دلخواه کاربر
export function allSpecialties(settings?: Settings): string[] {
  const custom = (settings?.custom_specialties || []).filter((x) => x && !SPECIALTY_LABELS[x]);
  return [...DEFAULT_SPECIALTIES, ...Array.from(new Set(custom))];
}

// فهرست کامل انواع سرویس: پیش‌فرض‌ها + موارد دلخواه کاربر
export function allServiceTypes(settings?: Settings): string[] {
  const custom = (settings?.custom_service_types || []).filter((x) => x && !SERVICE_TYPE_LABELS[x]);
  return [...DEFAULT_SERVICE_TYPES, ...Array.from(new Set(custom))];
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقد',
  card: 'کارت',
  check: 'چک',
  credit: 'نسیه',
};

export const PLAN_LABELS: Record<PlanType, string> = {
  free: 'رایگان',
  monthly: 'ماهانه',
  '6month': 'شش‌ماهه',
  yearly: 'سالانه',
};

// محدودیت نسخه رایگان: ۵ مشتری
export const FREE_CUSTOMER_LIMIT = 5;
