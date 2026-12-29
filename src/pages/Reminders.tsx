import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { addDaysISO, diffDays, toFaDigits, toJalali, todayISO } from '../lib/jalali';
import { specialtyLabel, Reminder } from '../lib/types';
import { uid } from '../lib/db';
import { Modal } from '../components/ui';

type Tab = 'today' | 'tomorrow' | 'week' | 'past';

export default function Reminders() {
  const { db, setDB, toast, gold } = useApp();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('today');
  const [rescheduling, setRescheduling] = useState<Reminder | null>(null);
  const [newDate, setNewDate] = useState('');

  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);
  const weekEnd = addDaysISO(today, 7);

  const pending = useMemo(() => db.reminders.filter((r) => r.status === 'pending' || r.status === 'sent'), [db.reminders]);

  const list = useMemo(() => {
    let items: Reminder[] = [];
    if (tab === 'today') items = pending.filter((r) => r.reminder_date <= today);
    if (tab === 'tomorrow') items = pending.filter((r) => r.reminder_date === tomorrow);
    if (tab === 'week') items = pending.filter((r) => r.reminder_date > tomorrow && r.reminder_date <= weekEnd);
    if (tab === 'past') items = pending.filter((r) => r.reminder_date < today);
    return items.sort((a, b) => a.reminder_date.localeCompare(b.reminder_date));
  }, [pending, tab, today, tomorrow, weekEnd]);

  const counts = {
    today: pending.filter((r) => r.reminder_date === today).length,
    past: pending.filter((r) => r.reminder_date < today).length,
  };

  const setStatus = (id: string, status: Reminder['status']) => {
    setDB((d) => ({
      ...d,
      reminders: d.reminders.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              completed_at: status === 'completed' ? new Date().toISOString() : r.completed_at,
            }
          : r,
      ),
    }));
  };

  const complete = (r: Reminder) => {
    setStatus(r.id, 'completed');
    toast('یادآوری انجام شد ✅', 'success');
  };

  const cancel = (r: Reminder) => {
    setStatus(r.id, 'cancelled');
    toast('یادآوری لغو شد');
  };

  const saveReschedule = () => {
    if (!rescheduling || !newDate) return;
    setDB((d) => ({ ...d, reminders: d.reminders.map((r) => (r.id === rescheduling.id ? { ...r, reminder_date: newDate, status: 'pending' } : r)) }));
    toast('تاریخ یادآوری تغییر کرد', 'success');
    setRescheduling(null);
    setNewDate('');
  };

  const sendAllSms = () => {
    if (!gold) {
      toast('ارسال پیامک در نسخه طلایی فعال است', 'error');
      nav('/upgrade');
      return;
    }
    const due = list;
    if (due.length === 0) {
      toast('یادآوری‌ای برای ارسال نیست');
      return;
    }
    // ثبت لاگ پیامک — ارسال واقعی پیامک نیازمند سرویس پیامکی است
    const logs = due.map((r) => {
      const c = db.customers.find((x) => x.id === r.customer_id);
      const dev = db.devices.find((x) => x.id === r.device_id);
      const msg = (db.settings.sms_template || '')
        .replace(/{نام_مشتری}/g, c?.name || '')
        .replace(/{نوع_دستگاه}/g, dev ? specialtyLabel(dev.type) : 'دستگاه')
        .replace(/{نام_سرویسکار}/g, db.user?.full_name || '')
        .replace(/{شماره_تماس}/g, db.user?.business_phone || db.user?.phone || '');
      const ok = !!c?.phone;
      return {
        id: uid(),
        customer_id: r.customer_id,
        phone_number: c?.phone || '',
        message: msg,
        status: (ok ? 'sent' : 'failed') as 'sent' | 'failed',
        sent_at: new Date().toISOString(),
        error_message: ok ? undefined : 'شماره موبایل ثبت نشده',
        created_at: new Date().toISOString(),
      };
    });
    setDB((d) => ({
      ...d,
      sms_logs: [...logs, ...d.sms_logs],
      reminders: d.reminders.map((r) => (due.some((x) => x.id === r.id) ? { ...r, status: 'sent', sent_at: new Date().toISOString() } : r)),
    }));
    toast(`${toFaDigits(logs.length)} پیامک در صف ارسال قرار گرفت`, 'success');
  };

  return (
    <>
      <div className="appbar plain">
        <div className="appbar-title">یادآوری‌ها</div>
        <button className="icon-btn" onClick={() => nav(-1)}>✕</button>
      </div>
      <div className="page">
        <div className="tabs">
          {(
            [
              ['today', `امروز${counts.today ? ` (${toFaDigits(counts.today)})` : ''}`],
              ['tomorrow', 'فردا'],
              ['week', 'این هفته'],
              ['past', `گذشته${counts.past ? ` (${toFaDigits(counts.past)})` : ''}`],
            ] as [Tab, string][]
          ).map(([k, lbl]) => (
            <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
              {lbl}
            </button>
          ))}
        </div>

        <button className={`btn btn-sm btn-block mb-12 ${gold ? 'btn-primary' : 'btn-ghost'}`} onClick={sendAllSms}>
          ✉️ ارسال پیامک یادآوری به همه {!gold && '🔒 (ویژه طلایی)'}
        </button>

        {list.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            یادآوری‌ای در این بخش نیست. ✅
          </div>
        ) : (
          list.map((r) => {
            const c = db.customers.find((x) => x.id === r.customer_id);
            const dev = db.devices.find((x) => x.id === r.device_id);
            if (!c) return null;
            const overdue = r.reminder_date < today;
            return (
              <div className="card tight" key={r.id}>
                <div className="row between">
                  <div className="row">
                    <div className={`avatar ${overdue ? 'red' : 'orange'}`}>{c.name.slice(0, 1)}</div>
                    <div className="col">
                      <div className="bold">{c.name}</div>
                      <div className="small muted">
                        {dev ? specialtyLabel(dev.type) + (dev.brand ? ` — ${dev.brand}` : '') : 'دستگاه'}
                      </div>
                      <div className="small muted">
                        📍 {c.address.length > 34 ? c.address.slice(0, 34) + '…' : c.address}
                      </div>
                    </div>
                  </div>
                  <div className="col" style={{ alignItems: 'flex-end' }}>
                    <span className={`badge ${overdue ? 'badge-red' : 'badge-orange'}`}>{toJalali(r.reminder_date)}</span>
                    {r.status === 'sent' && <span className="badge badge-blue">پیامک شده</span>}
                  </div>
                </div>
                <div className="row wrap mt-8" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                  <button className="btn btn-success btn-xs" onClick={() => complete(r)}>✓ انجام شد</button>
                  <a className="btn btn-primary btn-xs" href={`tel:${c.phone}`} style={{ textDecoration: 'none' }}>📞 تماس</a>
                  <button
                    className="btn btn-ghost btn-xs"
                    onClick={() => {
                      setRescheduling(r);
                      setNewDate(r.reminder_date);
                    }}
                  >
                    📅 تغییر تاریخ
                  </button>
                  <button className="btn btn-ghost btn-xs" style={{ color: 'var(--danger)' }} onClick={() => cancel(r)}>
                    لغو
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {rescheduling && (
        <Modal title="تغییر تاریخ یادآوری" onClose={() => setRescheduling(null)}>
          <div className="field">
            <label>تاریخ جدید</label>
            <input className="input ltr" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
            <div className="hint">تاریخ شمسی: {newDate ? toJalali(newDate) : '—'}</div>
          </div>
          <button className="btn btn-primary btn-block" onClick={saveReschedule}>ذخیره</button>
        </Modal>
      )}
    </>
  );
}
