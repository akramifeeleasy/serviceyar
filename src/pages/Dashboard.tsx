import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { activeCustomers, dueReminders } from '../lib/db';
import { addDaysISO, diffDays, money, toJalali, todayISO, toFaDigits } from '../lib/jalali';
import { specialtyLabel, Appointment } from '../lib/types';
import AppointmentForm from '../components/AppointmentForm';
import { Confirm } from '../components/ui';

export default function Dashboard() {
  const { db, setDB, toast, gold } = useApp();
  const nav = useNavigate();
  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);
  const [showAppt, setShowAppt] = useState(false);
  const [cancelAppt, setCancelAppt] = useState<Appointment | null>(null);

  const stats = useMemo(() => {
    const todayServices = db.services.filter((s) => s.service_date === today).length;
    const todayReminders = db.reminders.filter((r) => r.status === 'pending' && r.reminder_date <= today).length;
    const monthPrefix = today.slice(0, 7);
    const monthIncome = db.services
      .filter((s) => s.service_date.startsWith(monthPrefix) && s.payment_status === 'paid')
      .reduce((sum, s) => sum + s.total_amount, 0);
    return { todayServices, todayReminders, monthIncome };
  }, [db, today]);

  // یادآوری‌های امروز و فردا (شامل سررسیدهای گذشته که انجام نشده‌اند)
  const upcoming = useMemo(
    () =>
      dueReminders(db, '0000-01-01', tomorrow)
        .sort((a, b) => a.reminder_date.localeCompare(b.reminder_date)),
    [db, tomorrow],
  );

  // نوبت‌های سرویس در انتظار (امروز و آینده و عقب‌افتاده‌ها)
  const appointments = useMemo(
    () =>
      db.appointments
        .filter((a) => a.status === 'pending')
        .sort((a, b) => (a.date + (a.time || '99:99')).localeCompare(b.date + (b.time || '99:99'))),
    [db.appointments],
  );

  const inactive = useMemo(
    () =>
      activeCustomers(db).filter((c) => c.last_service_date && diffDays(c.last_service_date, today) > 365),
    [db, today],
  );

  const later = (reminderId: string) => {
    setDB((d) => ({
      ...d,
      reminders: d.reminders.map((r) => (r.id === reminderId ? { ...r, reminder_date: addDaysISO(today, 3) } : r)),
    }));
    toast('یادآوری ۳ روز به تعویق افتاد');
  };

  const doneReminder = (r: (typeof db.reminders)[number]) => {
    setDB((d) => ({
      ...d,
      reminders: d.reminders.map((x) => (x.id === r.id ? { ...x, status: 'completed', completed_at: new Date().toISOString() } : x)),
    }));
    toast('یادآوری انجام شد', 'success');
  };

  const reminderCard = (r: (typeof db.reminders)[number]) => {
    const c = db.customers.find((x) => x.id === r.customer_id);
    const dev = db.devices.find((x) => x.id === r.device_id);
    if (!c) return null;
    const overdue = r.reminder_date < today;
    return (
      <div className="card tight" key={r.id}>
        <div className="row between">
          <div className="col">
            <div className="bold">{c.name}</div>
            <div className="small muted">
              {dev ? specialtyLabel(dev.type) : 'دستگاه'}
              {dev?.brand ? ` — ${dev.brand}` : ''}
              {' • '}
              {c.address.length > 28 ? c.address.slice(0, 28) + '…' : c.address}
            </div>
          </div>
          <span className={`badge ${overdue ? 'badge-red' : r.reminder_date === today ? 'badge-orange' : 'badge-blue'}`}>
            {overdue ? `گذشته (${toFaDigits(Math.abs(diffDays(r.reminder_date, today)))} روز)` : r.reminder_date === today ? 'امروز' : 'فردا'}
          </span>
        </div>
        <div className="row mt-8" style={{ gap: 6 }}>
          <a className="btn btn-success btn-xs" href={`tel:${c.phone}`} style={{ textDecoration: 'none' }}>
            📞 تماس
          </a>
          <button className="btn btn-primary btn-xs" onClick={() => doneReminder(r)}>
            ✓ انجام شد
          </button>
          <button className="btn btn-ghost btn-xs" onClick={() => later(r.id)}>
            بعداً
          </button>
          <span className="spacer" />
          <span className="small muted" dir="ltr">
            {toFaDigits(c.phone)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="appbar">
        <div>
          <div className="appbar-title">سلام، اوستا {db.user?.full_name?.split(' ')[0] || ''} 👋</div>
          <div className="appbar-sub">سرویس‌یار — {toJalali(today)}</div>
        </div>
        <div className="appbar-actions">
          <button className="icon-btn" onClick={() => nav('/reminders')} aria-label="یادآوری‌ها" style={{ position: 'relative' }}>
            🔔
            {stats.todayReminders > 0 && (
              <span style={{ position: 'absolute', top: -3, left: -3, background: '#EF4444', borderRadius: 999, fontSize: 10, minWidth: 17, height: 17, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
                {toFaDigits(stats.todayReminders)}
              </span>
            )}
          </button>
          <button className="icon-btn" onClick={() => nav('/settings')} aria-label="تنظیمات">
            ⚙️
          </button>
        </div>
      </div>
      <div className="page">
        {!gold && (
          <div className="alert alert-warning">
            نسخه رایگان: تا {toFaDigits(5)} مشتری.{' '}
            <a href="#/upgrade" style={{ fontWeight: 700, textDecoration: 'underline' }}>
              ارتقا به طلایی
            </a>
          </div>
        )}

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-val" style={{ color: '#2563EB' }}>
              {toFaDigits(stats.todayServices)}
            </div>
            <div className="stat-lbl">سرویس‌های امروز</div>
          </div>
          <div className="stat-card">
            <div className="stat-val" style={{ color: '#F59E0B' }}>
              {toFaDigits(stats.todayReminders)}
            </div>
            <div className="stat-lbl">یادآوری‌های امروز</div>
          </div>
          <div className="stat-card">
            <div className="stat-val" style={{ color: '#10B981', fontSize: 14 }}>
              {money(stats.monthIncome)}
            </div>
            <div className="stat-lbl">درآمد این ماه (تومان)</div>
          </div>
        </div>

        <div className="fab-center-wrap">
          <button className="btn btn-primary big-cta" onClick={() => nav('/service/new')}>
            ➕ ثبت سرویس جدید
          </button>
          <button className="btn btn-outline big-cta" onClick={() => setShowAppt(true)}>
            📅 ثبت نوبت سرویس
          </button>
        </div>

        <div className="section-title">
          <span>نوبت‌های سرویس</span>
          {appointments.length > 0 && <span className="small muted">{toFaDigits(appointments.length)} نوبت</span>}
        </div>
        {appointments.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            نوبتی ثبت نشده است.
          </div>
        ) : (
          appointments.map((a) => {
            const c = db.customers.find((x) => x.id === a.customer_id);
            const dev = db.devices.find((x) => x.id === a.device_id);
            const overdue = a.date < today;
            return (
              <div className="card tight" key={a.id}>
                <div className="row between">
                  <div className="col" style={{ minWidth: 0 }}>
                    <div className="bold">{c?.name || 'مشتری'}</div>
                    <div className="small muted">
                      {dev ? specialtyLabel(dev.type) + (dev.brand ? ` — ${dev.brand}` : '') : 'دستگاه'}
                      {a.description ? ` • ${a.description}` : ''}
                    </div>
                  </div>
                  <div className="col" style={{ alignItems: 'flex-end' }}>
                    <span className={`badge ${overdue ? 'badge-red' : a.date === today ? 'badge-orange' : 'badge-blue'}`}>
                      {toJalali(a.date)}
                      {a.time ? ` — ${toFaDigits(a.time)}` : ''}
                    </span>
                    {overdue ? <span className="small muted">گذشته</span> : a.date === today ? <span className="small muted">امروز</span> : null}
                  </div>
                </div>
                <div className="row mt-8" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                  <button
                    className="btn btn-primary btn-xs"
                    onClick={() => {
                      const q = new URLSearchParams();
                      if (a.customer_id) q.set('customer', a.customer_id);
                      if (a.device_id) q.set('device', a.device_id);
                      if (a.id) q.set('appointment', a.id);
                      nav(`/service/new?${q.toString()}`);
                    }}
                  >
                    ثبت سرویس
                  </button>
                  <button
                    className="btn btn-success btn-xs"
                    onClick={() => {
                      setDB((d) => ({ ...d, appointments: d.appointments.map((x) => (x.id === a.id ? { ...x, status: 'done' } : x)) }));
                      toast('نوبت انجام شد ✅', 'success');
                    }}
                  >
                    ✓ انجام شد
                  </button>
                  {c && (
                    <a className="btn btn-ghost btn-xs" href={`tel:${c.phone}`} style={{ textDecoration: 'none' }}>
                      📞 تماس
                    </a>
                  )}
                  <span className="spacer" />
                  <button className="btn btn-ghost btn-xs" style={{ color: 'var(--danger)' }} onClick={() => setCancelAppt(a)}>
                    لغو
                  </button>
                </div>
              </div>
            );
          })
        )}

        <div className="section-title">
          <span>یادآوری‌های امروز و فردا</span>
          {upcoming.length > 0 && (
            <a href="#/reminders" className="small">
              همه ({toFaDigits(upcoming.length)})
            </a>
          )}
        </div>
        {upcoming.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            یادآوری‌ای برای امروز و فردا نیست. ✅
          </div>
        ) : (
          upcoming.slice(0, 4).map(reminderCard)
        )}

        <div className="section-title">مشتریان غیرفعال (بیش از ۱۲ ماه)</div>
        {inactive.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            مشتری غیرفعالی ندارید.
          </div>
        ) : (
          inactive.map((c) => (
            <div className="card tight" key={c.id} onClick={() => nav(`/customer/${c.id}`)} style={{ cursor: 'pointer' }}>
              <div className="row between">
                <div className="row">
                  <div className="avatar orange">{c.name.slice(0, 1)}</div>
                  <div className="col">
                    <div className="bold">{c.name}</div>
                    <div className="small muted">آخرین سرویس: {toJalali(c.last_service_date || '')}</div>
                  </div>
                </div>
                <span className="badge badge-orange">فرصت فروش مجدد</span>
              </div>
            </div>
          ))
        )}
      </div>
      {showAppt && <AppointmentForm onClose={() => setShowAppt(false)} />}
      {cancelAppt && (
        <Confirm
          title="لغو نوبت"
          message="آیا از لغو این نوبت مطمئن هستید؟"
          confirmLabel="لغو نوبت"
          danger
          onConfirm={() => {
            setDB((d) => ({ ...d, appointments: d.appointments.map((x) => (x.id === cancelAppt.id ? { ...x, status: 'cancelled' } : x)) }));
            toast('نوبت لغو شد');
            setCancelAppt(null);
          }}
          onCancel={() => setCancelAppt(null)}
        />
      )}
    </>
  );
}
