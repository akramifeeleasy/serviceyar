import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { Device, specialtyLabel, SERVICE_TYPE_LABELS, serviceTypeLabel, DeviceType, allSpecialties } from '../lib/types';
import { money, toFaDigits, toEnDigits, toJalali, todayISO } from '../lib/jalali';
import { nextReminderForCustomer, reminderColor, uid } from '../lib/db';
import CustomerForm from '../components/CustomerForm';
import ShareSheet from '../components/ShareSheet';
import { Confirm, Empty, Field, Modal } from '../components/ui';
import { Customer } from '../lib/types';

export default function CustomerProfile() {
  const { id } = useParams();
  const nav = useNavigate();
  const { db, setDB, toast } = useApp();
  const [editCustomer, setEditCustomer] = useState(false);
  const [deleteCustomer, setDeleteCustomer] = useState(false);
  const [addDevice, setAddDevice] = useState(false);
  const [editDevice, setEditDevice] = useState<Device | null>(null);
  const [sharing, setSharing] = useState(false);

  const customer = db.customers.find((c) => c.id === id && c.is_active);
  const devices = useMemo(() => db.devices.filter((d) => d.customer_id === id && d.is_active), [db, id]);
  const services = useMemo(
    () => db.services.filter((s) => s.customer_id === id).sort((a, b) => b.service_date.localeCompare(a.service_date)),
    [db, id],
  );

  if (!customer) {
    return (
      <>
        <div className="appbar plain">
          <button className="icon-btn" onClick={() => nav('/customers')}>
            → بازگشت
          </button>
        </div>
        <div className="page">
          <Empty icon="😕" text="مشتری پیدا نشد" />
        </div>
      </>
    );
  }

  const nextDate = nextReminderForCustomer(db, customer.id);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(customer.address)}`;

  const saveEdit = (c: Customer) => {
    setDB((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? c : x)) }));
    setEditCustomer(false);
    toast('اطلاعات مشتری ذخیره شد', 'success');
  };

  const doDeleteCustomer = () => {
    setDB((d) => ({
      ...d,
      customers: d.customers.map((c) => (c.id === customer.id ? { ...c, is_active: false, updated_at: new Date().toISOString() } : c)),
      devices: d.devices.map((x) => (x.customer_id === customer.id ? { ...x, is_active: false } : x)),
      reminders: d.reminders.map((r) => (r.customer_id === customer.id && r.status === 'pending' ? { ...r, status: 'cancelled' as const } : r)),
    }));
    toast('مشتری حذف شد');
    nav('/customers', { replace: true });
  };

  const deviceReminder = (devId: string): string | undefined => {
    const dates = db.reminders
      .filter((r) => r.device_id === devId && r.status === 'pending')
      .map((r) => r.reminder_date)
      .sort();
    return dates[0];
  };

  return (
    <>
      <div className="appbar">
        <div className="row">
          <button className="icon-btn" onClick={() => nav('/customers')} aria-label="بازگشت">
            ←
          </button>
          <div>
            <div className="appbar-title">{customer.name}</div>
            <div className="appbar-sub" dir="ltr">
              {toFaDigits(customer.phone)}
            </div>
          </div>
        </div>
        <div className="appbar-actions">
          <button className="icon-btn" onClick={() => setEditCustomer(true)} aria-label="ویرایش">
            ✏️
          </button>
          <button className="icon-btn" onClick={() => setDeleteCustomer(true)} aria-label="حذف">
            🗑
          </button>
        </div>
      </div>
      <div className="page">
        <div className="card">
          <div className="small" style={{ lineHeight: 2 }}>
            <div>📍 <span className="muted">آدرس:</span> {customer.address}</div>
            {customer.district && <div>🗺 <span className="muted">منطقه:</span> {customer.district}</div>}
            {customer.landline && <div>☎️ <span className="muted">تلفن ثابت:</span> <span dir="ltr">{toFaDigits(customer.landline)}</span></div>}
            {customer.notes && <div>📝 <span className="muted">یادداشت:</span> {customer.notes}</div>}
          </div>
          <div className="btn-row mt-12">
            <a className="btn btn-success btn-sm" href={`tel:${customer.phone}`} style={{ textDecoration: 'none', flex: 1 }}>
              📞 تماس
            </a>
            <a className="btn btn-primary btn-sm" href={mapUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', flex: 1 }}>
              🧭 مسیریابی
            </a>
            <button className="btn btn-ghost btn-sm" onClick={() => setSharing(true)} style={{ flex: 1 }}>
              📤 اشتراک‌گذاری
            </button>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-val" style={{ color: '#10B981', fontSize: 14 }}>{money(customer.total_paid)}</div>
            <div className="stat-lbl">مجموع پرداختی (تومان)</div>
          </div>
          <div className="stat-card">
            <div className="stat-val">{toFaDigits(customer.service_count)}</div>
            <div className="stat-lbl">تعداد سرویس</div>
          </div>
          <div className="stat-card">
            <div className="stat-val" style={{ fontSize: 13 }}>{toJalali(customer.created_at.slice(0, 10))}</div>
            <div className="stat-lbl">شروع همکاری</div>
          </div>
        </div>

        <div className="section-title">
          <span>دستگاه‌ها</span>
          <button className="btn btn-outline btn-xs" onClick={() => setAddDevice(true)}>
            ＋ افزودن دستگاه
          </button>
        </div>
        {devices.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            دستگاهی ثبت نشده است.
          </div>
        ) : (
          devices.map((dev) => {
            const next = deviceReminder(dev.id);
            const color = next ? reminderColor(next) : undefined;
            const badgeCls = color === 'red' ? 'badge-red' : color === 'orange' ? 'badge-orange' : 'badge-green';
            const lastSvc = db.services.filter((s) => s.device_id === dev.id).map((s) => s.service_date).sort().pop();
            return (
              <div className="card tight" key={dev.id}>
                <div className="row between">
                  <div className="row">
                    <div className="avatar green">🔧</div>
                    <div className="col">
                      <div className="bold">
                        {specialtyLabel(dev.type)}
                        {dev.brand ? ` — ${dev.brand}` : ''}
                        {dev.model ? ` ${dev.model}` : ''}
                      </div>
                      <div className="small muted">
                        نصب: {dev.install_date ? toJalali(dev.install_date) : '—'} • آخرین سرویس: {lastSvc ? toJalali(lastSvc) : '—'}
                      </div>
                    </div>
                  </div>
                  {next && <span className={`badge ${badgeCls}`}>سرویس بعدی: {toJalali(next)}</span>}
                </div>
                <div className="row mt-8" style={{ gap: 6 }}>
                  <button
                    className="btn btn-primary btn-xs"
                    onClick={() => nav(`/service/new?customer=${customer.id}&device=${dev.id}`)}
                  >
                    ثبت سرویس
                  </button>
                  <button
                    className="btn btn-ghost btn-xs"
                    onClick={() => {
                      setEditDevice(dev);
                      setAddDevice(true);
                    }}
                  >
                    ویرایش
                  </button>
                  <span className="spacer" />
                  <button
                    className="btn btn-ghost btn-xs"
                    onClick={() => {
                      setDB((d) => ({ ...d, devices: d.devices.map((x) => (x.id === dev.id ? { ...x, is_active: false } : x)) }));
                      toast('دستگاه حذف شد');
                    }}
                  >
                    🗑
                  </button>
                </div>
              </div>
            );
          })
        )}

        <div className="section-title">تاریخچه سرویس‌ها</div>
        {services.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            سرویسی ثبت نشده است.
          </div>
        ) : (
          <div className="card tight">
            {services.map((s) => (
              <div className="list-item" key={s.id}>
                <div className="col" style={{ flex: 1 }}>
                  <div className="bold">
                    {serviceTypeLabel(s.service_type)} — {toJalali(s.service_date)}
                  </div>
                  <div className="small muted">
                    {s.description ? (s.description.length > 40 ? s.description.slice(0, 40) + '…' : s.description) : 'بدون توضیح'}
                  </div>
                </div>
                <div className="col" style={{ alignItems: 'flex-end' }}>
                  <div className="bold">{money(s.total_amount)} تومان</div>
                  <span className={`badge ${s.payment_status === 'paid' ? 'badge-green' : 'badge-red'}`}>
                    {s.payment_status === 'paid' ? 'پرداخت‌شده' : 'نسیه'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {sharing && (
        <ShareSheet
          title={`اشتراک‌گذاری با ${customer.name}`}
          phone={customer.phone}
          text={`سلام ${customer.name} عزیز، از طرف ${db.user?.business_name || db.user?.full_name || 'سرویس‌کار'}.`}
          onClose={() => setSharing(false)}
        />
      )}
      {editCustomer && <CustomerForm initial={customer} onClose={() => setEditCustomer(false)} onSave={saveEdit} />}
      {deleteCustomer && (
        <Confirm
          title="حذف مشتری"
          message={`آیا از حذف «${customer.name}» مطمئن هستید؟`}
          confirmLabel="حذف"
          danger
          onConfirm={doDeleteCustomer}
          onCancel={() => setDeleteCustomer(false)}
        />
      )}
      {addDevice && (
        <DeviceForm
          initial={editDevice || undefined}
          onClose={() => {
            setAddDevice(false);
            setEditDevice(null);
          }}
          onSave={(dev) => {
            if (editDevice) {
              setDB((d) => ({ ...d, devices: d.devices.map((x) => (x.id === dev.id ? dev : x)) }));
              toast('دستگاه ویرایش شد', 'success');
            } else {
              setDB((d) => ({ ...d, devices: [...d.devices, dev] }));
              toast('دستگاه اضافه شد', 'success');
            }
            setAddDevice(false);
            setEditDevice(null);
          }}
          customerId={customer.id}
        />
      )}
    </>
  );
}

function DeviceForm({
  customerId,
  initial,
  onSave,
  onClose,
}: {
  customerId: string;
  initial?: Device;
  onSave: (d: Device) => void;
  onClose: () => void;
}) {
  const { db } = useApp();
  const [type, setType] = useState<DeviceType>(initial?.type || 'package');
  const [brand, setBrand] = useState(initial?.brand || '');
  const [model, setModel] = useState(initial?.model || '');
  const [installDate, setInstallDate] = useState(initial?.install_date || todayISO());
  const [notes, setNotes] = useState(initial?.notes || '');
  const types = Array.from(new Set([...allSpecialties(db.settings), ...(initial?.type ? [initial.type] : [])]));

  return (
    <Modal title={initial ? 'ویرایش دستگاه' : 'افزودن دستگاه'} onClose={onClose}>
      <Field label="نوع دستگاه *">
        <div className="chip-row">
          {types.map((t) => (
            <button key={t} className={`chip ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
              {specialtyLabel(t)}
            </button>
          ))}
        </div>
      </Field>
      <Field label="برند">
        <input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="مثلاً ایران‌رادیاتور" />
      </Field>
      <Field label="مدل">
        <input className="input" value={model} onChange={(e) => setModel(e.target.value)} />
      </Field>
      <Field label="تاریخ نصب">
        <input className="input ltr" type="date" value={installDate} onChange={(e) => setInstallDate(e.target.value)} />
      </Field>
      <Field label="یادداشت">
        <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <button
        className="btn btn-primary btn-block"
        onClick={() =>
          onSave({
            id: initial?.id || uid(),
            customer_id: customerId,
            type,
            brand: brand.trim() || undefined,
            model: model.trim() || undefined,
            install_date: installDate || undefined,
            notes: notes.trim() || undefined,
            is_active: true,
            created_at: initial?.created_at || new Date().toISOString(),
          })
        }
      >
        ذخیره
      </button>
    </Modal>
  );
}
