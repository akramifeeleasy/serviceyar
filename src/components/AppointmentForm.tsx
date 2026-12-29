import { useMemo, useState } from 'react';
import { useApp } from '../state/AppProvider';
import { activeCustomers, uid } from '../lib/db';
import { Appointment, specialtyLabel } from '../lib/types';
import { toJalali, todayISO } from '../lib/jalali';
import { Field, Modal } from './ui';

// فرم ثبت نوبت سرویس
export default function AppointmentForm({ onClose }: { onClose: () => void }) {
  const { db, setDB, toast, gold } = useApp();
  const [customerId, setCustomerId] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('10:00');
  const [description, setDescription] = useState('');

  const customers = useMemo(() => activeCustomers(db).sort((a, b) => a.name.localeCompare(b.name, 'fa')), [db]);
  const devices = useMemo(
    () => db.devices.filter((d) => d.customer_id === customerId && d.is_active),
    [db, customerId],
  );

  const save = () => {
    if (!customerId) {
      toast('ابتدا مشتری را انتخاب کنید', 'error');
      return;
    }
    if (!date) {
      toast('تاریخ نوبت را وارد کنید', 'error');
      return;
    }
    const appt: Appointment = {
      id: uid(),
      customer_id: customerId,
      device_id: deviceId || undefined,
      date,
      time: time || undefined,
      description: description.trim() || undefined,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    setDB((d) => ({ ...d, appointments: [...d.appointments, appt] }));
    toast('نوبت سرویس ثبت شد', 'success');
    onClose();
  };

  return (
    <Modal title="ثبت نوبت سرویس" onClose={onClose}>
      {customers.length === 0 ? (
        <div className="small muted" style={{ padding: 8 }}>
          ابتدا یک مشتری اضافه کنید.
        </div>
      ) : (
        <>
          <Field label="مشتری *">
            <select
              className="input"
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                setDeviceId('');
              }}
            >
              <option value="">انتخاب مشتری...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          {customerId && (
            <Field label="دستگاه (اختیاری)">
              <select className="input" value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
                <option value="">بدون دستگاه مشخص</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {specialtyLabel(d.type)}
                    {d.brand ? ` — ${d.brand}` : ''}
                    {d.model ? ` ${d.model}` : ''}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="row" style={{ gap: 10 }}>
            <Field label="تاریخ *">
              <input className="input ltr" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="ساعت">
              <input className="input ltr" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          {date && <div className="hint" style={{ marginTop: -6, marginBottom: 10 }}>تاریخ شمسی: {toJalali(date)}</div>}
          <Field label="توضیح (اختیاری)">
            <input
              className="input"
              placeholder="مثلاً سرویس دوره‌ای کولر"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <button className="btn btn-primary btn-block" onClick={save}>
            ثبت نوبت
          </button>
        </>
      )}
    </Modal>
  );
}
