import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { activeCustomers, canAddCustomer, createInvoiceRecord, insertService, updateServiceInDB, uid } from '../lib/db';
import {
  Customer,
  Device,
  DeviceType,
  FREE_CUSTOMER_LIMIT,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  PaymentStatus,
  ServiceType,
  allServiceTypes,
  serviceTypeLabel,
  allSpecialties,
  specialtyLabel,
} from '../lib/types';
import { addMonthsISO, money, toEnDigits, toFaDigits, toJalali, todayISO } from '../lib/jalali';
import { compressImage } from '../lib/image';
import CustomerForm from '../components/CustomerForm';
import { Field, Modal } from '../components/ui';

interface PartRow {
  part_name: string;
  quantity: number;
  unit_price: number;
}

export default function ServiceForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { db, setDB, toast, gold } = useApp();
  const editing = db.services.find((s) => s.id === id);

  const [customerId, setCustomerId] = useState(editing?.customer_id || params.get('customer') || '');
  const [deviceId, setDeviceId] = useState(editing?.device_id || params.get('device') || '');
  const [customerSearch, setCustomerSearch] = useState('');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [showNewDevice, setShowNewDevice] = useState(false);
  const [showLimit, setShowLimit] = useState(false);

  const [serviceDate, setServiceDate] = useState(editing?.service_date || todayISO());
  const [serviceType, setServiceType] = useState<ServiceType>(editing?.service_type || 'periodic');
  const [newSvcType, setNewSvcType] = useState('');
  const [showSvcTypeInput, setShowSvcTypeInput] = useState(false);
  const [description, setDescription] = useState(editing?.description || '');
  const [labor, setLabor] = useState<string>(editing ? String(editing.labor_cost) : '');
  const [travel, setTravel] = useState<string>(editing ? String(editing.travel_cost) : '');
  const [parts, setParts] = useState<PartRow[]>(
    editing?.parts?.map((p) => ({ part_name: p.part_name, quantity: p.quantity, unit_price: p.unit_price })) || [],
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(editing?.payment_method || 'cash');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(editing?.payment_status || 'paid');
  const [photos, setPhotos] = useState<string[]>(editing?.photos || []);
  const [intervalMonths, setIntervalMonths] = useState<number>(editing?.reminder_interval_months || db.settings.default_interval_months || 6);
  const [customDate, setCustomDate] = useState(false);
  const [nextDate, setNextDate] = useState<string>(editing?.next_reminder_date || '');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [listening, setListening] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<any>(null);

  const customers = activeCustomers(db).filter((c) => (customerSearch ? c.name.includes(customerSearch) || c.phone.includes(toEnDigits(customerSearch)) : true));
  const customer = db.customers.find((c) => c.id === customerId);
  const devices = useMemo(() => db.devices.filter((d) => d.customer_id === customerId && d.is_active), [db, customerId]);

  // تاریخ یادآوری پیش‌فرض با تغییر تاریخ سرویس یا بازه
  useEffect(() => {
    if (!customDate) setNextDate(addMonthsISO(serviceDate, intervalMonths));
  }, [serviceDate, intervalMonths, customDate]);

  const num = (v: string) => Number(toEnDigits(v).replace(/[^0-9]/g, '')) || 0;
  const partsCost = parts.reduce((s, p) => s + (p.quantity || 0) * (p.unit_price || 0), 0);
  const total = partsCost + num(labor) + num(travel);

  // افزودن نوع سرویس دلخواه و انتخاب آن
  const addSvcType = () => {
    const title = newSvcType.trim();
    if (!title) return;
    setDB((d) => {
      const custom = d.settings.custom_service_types || [];
      if (custom.includes(title) || allServiceTypes(d.settings).includes(title)) return d;
      return { ...d, settings: { ...d.settings, custom_service_types: [...custom, title] } };
    });
    setServiceType(title);
    setNewSvcType('');
    setShowSvcTypeInput(false);
    toast('نوع سرویس جدید اضافه شد', 'success');
  };

  const addPart = () => setParts((p) => [...p, { part_name: '', quantity: 1, unit_price: 0 }]);
  const updatePart = (i: number, patch: Partial<PartRow>) => setParts((p) => p.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  const removePart = (i: number) => setParts((p) => p.filter((_, idx) => idx !== i));

  const onPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - photos.length);
    const data: string[] = [];
    for (const f of files) data.push(await compressImage(f, 1280, 0.7));
    setPhotos((p) => [...p, ...data].slice(0, 3));
    e.target.value = '';
  };

  const toggleSpeech = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      toast('تبدیل گفتار به متن در این مرورگر پشتیبانی نمی‌شود', 'error');
      return;
    }
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'fa-IR';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      const text = ev.results[0][0].transcript;
      setDescription((d) => (d ? d + ' ' + text : text));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      toast('خطا در تشخیص گفتار', 'error');
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const openNewCustomer = () => {
    if (!canAddCustomer(db)) {
      setShowLimit(true);
      return;
    }
    setShowNewCustomer(true);
  };

  const validate = (): boolean => {
    if (!customerId) { toast('ابتدا مشتری را انتخاب کنید', 'error'); return false; }
    if (!deviceId) { toast('دستگاه را انتخاب یا ایجاد کنید', 'error'); return false; }
    if (!serviceDate) { toast('تاریخ سرویس را وارد کنید', 'error'); return false; }
    return true;
  };

  const buildInput = () => ({
    customer_id: customerId,
    device_id: deviceId,
    service_date: serviceDate,
    service_type: serviceType,
    description: description.trim(),
    labor_cost: num(labor),
    travel_cost: num(travel),
    parts: parts.filter((p) => p.part_name.trim()),
    payment_method: paymentStatus === 'credit' ? ('credit' as PaymentMethod) : paymentMethod,
    payment_status: paymentStatus,
    next_reminder_date: nextDate || undefined,
    reminder_interval_months: intervalMonths,
    notes: notes.trim() || undefined,
    photos,
  });

  const save = (withInvoice: boolean) => {
    if (!validate()) return;
    setSaving(true);
    try {
      const apptId = params.get('appointment');
      const closeAppt = (d: typeof db) =>
        apptId ? { ...d, appointments: d.appointments.map((a) => (a.id === apptId ? { ...a, status: 'done' as const } : a)) } : d;
      if (editing) {
        const updated = updateServiceInDB(db, editing.id, buildInput());
        const finalDb = closeAppt(withInvoice ? createInvoiceRecord(updated, editing.id, serviceDate).db : updated);
        setDB(() => finalDb);
        toast(withInvoice ? 'سرویس ذخیره و فاکتور صادر شد' : 'سرویس ویرایش شد', 'success');
        nav(withInvoice ? `/invoice/${editing.id}` : '/services');
      } else {
        const { db: d2, service } = insertService(db, buildInput());
        const finalDb = closeAppt(withInvoice ? createInvoiceRecord(d2, service.id, serviceDate).db : d2);
        setDB(() => finalDb);
        toast(withInvoice ? 'سرویس ثبت و فاکتور صادر شد' : 'سرویس با موفقیت ثبت شد', 'success');
        nav(withInvoice ? `/invoice/${service.id}` : '/services');
      }
    } catch (e) {
      toast('خطا در ذخیره‌سازی', 'error');
    }
    setSaving(false);
  };

  return (
    <>
      <div className="appbar">
        <div className="row">
          <button className="icon-btn" onClick={() => nav(-1)} aria-label="بازگشت">
            ←
          </button>
          <div className="appbar-title">{editing ? 'ویرایش سرویس' : 'ثبت سرویس جدید'}</div>
        </div>
      </div>
      <div className="page no-nav">
        {/* مرحله ۱: مشتری */}
        <div className="card">
          <div className="section-title" style={{ marginTop: 0 }}>۱. انتخاب مشتری</div>
          {customer ? (
            <div className="row between" style={{ background: '#EFF6FF', borderRadius: 12, padding: 10 }}>
              <div className="row">
                <div className="avatar">{customer.name.slice(0, 1)}</div>
                <div className="col">
                  <div className="bold">{customer.name}</div>
                  <div className="small muted" dir="ltr">{toFaDigits(customer.phone)}</div>
                </div>
              </div>
              <button className="btn btn-ghost btn-xs" onClick={() => { setCustomerId(''); setDeviceId(''); }}>
                تغییر
              </button>
            </div>
          ) : (
            <>
              <input
                className="input"
                placeholder="🔍 جستجوی نام یا موبایل مشتری..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                style={{ marginBottom: 8 }}
              />
              <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                {customers.length === 0 ? (
                  <div className="small muted" style={{ padding: 8 }}>مشتری‌ای پیدا نشد.</div>
                ) : (
                  customers.map((c) => (
                    <div
                      className="list-item"
                      key={c.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setCustomerId(c.id);
                        setDeviceId('');
                      }}
                    >
                      <div className="avatar">{c.name.slice(0, 1)}</div>
                      <div className="col">
                        <div className="bold">{c.name}</div>
                        <div className="small muted" dir="ltr">{toFaDigits(c.phone)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <button className="btn btn-outline btn-sm btn-block mt-8" onClick={openNewCustomer}>
                ＋ ایجاد مشتری جدید
              </button>
            </>
          )}
        </div>

        {/* مرحله ۲: دستگاه */}
        {customerId && (
          <div className="card">
            <div className="section-title" style={{ marginTop: 0 }}>۲. انتخاب دستگاه</div>
            {devices.length === 0 ? (
              <div className="small muted mb-8">این مشتری دستگاهی ثبت‌شده ندارد.</div>
            ) : (
              devices.map((d) => (
                <div
                  key={d.id}
                  onClick={() => setDeviceId(d.id)}
                  className="row between"
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    marginBottom: 8,
                    cursor: 'pointer',
                    border: `1.5px solid ${deviceId === d.id ? 'var(--primary)' : 'var(--border)'}`,
                    background: deviceId === d.id ? '#EFF6FF' : '#fff',
                  }}
                >
                  <div className="row">
                    <div className="avatar green">🔧</div>
                    <div className="col">
                      <div className="bold">{specialtyLabel(d.type)}{d.brand ? ` — ${d.brand}` : ''}</div>
                      <div className="small muted">{d.model || 'بدون مدل'}</div>
                    </div>
                  </div>
                  {deviceId === d.id && <span className="badge badge-blue">انتخاب شد</span>}
                </div>
              ))
            )}
            <button className="btn btn-outline btn-sm btn-block" onClick={() => setShowNewDevice(true)}>
              ＋ ایجاد دستگاه جدید
            </button>
          </div>
        )}

        {/* مرحله ۳: فرم سرویس */}
        {customerId && deviceId && (
          <>
            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>۳. اطلاعات سرویس</div>
              <Field label="تاریخ سرویس">
                <input className="input ltr" type="date" value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} />
                <div className="btn-row mt-8">
                  <button className="btn btn-ghost btn-xs" onClick={() => setServiceDate(todayISO())}>امروز</button>
                  <button
                    className="btn btn-ghost btn-xs"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() - 1);
                      setServiceDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
                    }}
                  >
                    دیروز
                  </button>
                  <span className="small muted" style={{ alignSelf: 'center' }}>{toJalali(serviceDate)}</span>
                </div>
              </Field>
              <Field label="نوع کار">
                <div className="chip-row">
                  {(Array.from(new Set([...allServiceTypes(db.settings), ...(serviceType ? [serviceType] : [])])) as ServiceType[]).map((t) => (
                    <button key={t} className={`chip ${serviceType === t ? 'active' : ''}`} onClick={() => setServiceType(t)}>
                      {serviceTypeLabel(t)}
                    </button>
                  ))}
                  <button className="chip chip-add" onClick={() => setShowSvcTypeInput((v) => !v)}>
                    ＋ نوع جدید
                  </button>
                </div>
                {showSvcTypeInput && (
                  <div className="row mt-8" style={{ gap: 6 }}>
                    <input
                      className="input"
                      placeholder="عنوان نوع سرویس (مثلاً سرویس فصلی)"
                      value={newSvcType}
                      onChange={(e) => setNewSvcType(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addSvcType()}
                    />
                    <button className="btn btn-primary btn-sm" onClick={addSvcType}>
                      افزودن
                    </button>
                  </div>
                )}
              </Field>
              <Field label="شرح کار">
                <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="شرح کار انجام‌شده..." />
                <button className={`btn btn-sm mt-8 ${listening ? 'btn-danger' : 'btn-ghost'}`} onClick={toggleSpeech}>
                  {listening ? '⏹ توقف ضبط' : '🎤 تبدیل گفتار به متن'}
                </button>
              </Field>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>قطعات مصرفی</div>
              {parts.length > 0 && (
                <div className="parts-head">
                  <span>نام قطعه</span>
                  <span>تعداد</span>
                  <span>قیمت واحد</span>
                  <span></span>
                </div>
              )}
              {parts.map((p, i) => (
                <div className="parts-row" key={i}>
                  <input className="input" placeholder="نام قطعه" value={p.part_name} onChange={(e) => updatePart(i, { part_name: e.target.value })} />
                  <input className="input ltr" inputMode="numeric" value={p.quantity} onChange={(e) => updatePart(i, { quantity: num(e.target.value) || 1 })} />
                  <input className="input ltr" inputMode="numeric" placeholder="قیمت" value={p.unit_price || ''} onChange={(e) => updatePart(i, { unit_price: num(e.target.value) })} />
                  <button className="btn btn-ghost btn-xs" style={{ padding: 0, color: 'var(--danger)' }} onClick={() => removePart(i)}>
                    ✕
                  </button>
                </div>
              ))}
              <button className="btn btn-outline btn-sm btn-block" onClick={addPart}>
                ＋ افزودن قطعه
              </button>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>مبالغ</div>
              <div className="row" style={{ gap: 10 }}>
                <Field label="دستمزد (تومان)">
                  <input className="input ltr" inputMode="numeric" value={labor} onChange={(e) => setLabor(toEnDigits(e.target.value).replace(/[^0-9]/g, ''))} placeholder="0" />
                </Field>
                <Field label="هزینه ایاب (تومان)">
                  <input className="input ltr" inputMode="numeric" value={travel} onChange={(e) => setTravel(toEnDigits(e.target.value).replace(/[^0-9]/g, ''))} placeholder="0" />
                </Field>
              </div>
              <div style={{ background: '#F8FAFC', borderRadius: 12, padding: 12, fontSize: 13 }}>
                <div className="row between"><span className="muted">جمع قطعات</span><span>{money(partsCost)} تومان</span></div>
                <div className="row between"><span className="muted">دستمزد + ایاب</span><span>{money(num(labor) + num(travel))} تومان</span></div>
                <div className="divider" style={{ margin: '8px 0' }} />
                <div className="row between bold" style={{ fontSize: 16, color: 'var(--primary-dark)' }}>
                  <span>جمع کل</span>
                  <span>{money(total)} تومان</span>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>پرداخت</div>
              <Field label="روش پرداخت">
                <div className="chip-row">
                  {(['cash', 'card', 'check', 'credit'] as PaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      className={`chip ${paymentMethod === m || (paymentStatus === 'credit' && m === 'credit') ? 'active' : ''}`}
                      onClick={() => {
                        setPaymentMethod(m);
                        if (m === 'credit') setPaymentStatus('credit');
                      }}
                    >
                      {PAYMENT_METHOD_LABELS[m]}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="وضعیت پرداخت">
                <div className="chip-row">
                  <button className={`chip ${paymentStatus === 'paid' ? 'active' : ''}`} onClick={() => { setPaymentStatus('paid'); if (paymentMethod === 'credit') setPaymentMethod('cash'); }}>
                    پرداخت‌شده
                  </button>
                  <button className={`chip ${paymentStatus === 'credit' ? 'active' : ''}`} onClick={() => { setPaymentStatus('credit'); setPaymentMethod('credit'); }}>
                    نسیه
                  </button>
                </div>
                {paymentStatus === 'credit' && <div className="hint">این مشتری در فیلتر «بدهکار» نمایش داده می‌شود.</div>}
              </Field>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>عکس از کار انجام‌شده (حداکثر ۳ عکس)</div>
              <div className="photo-grid">
                {photos.map((p, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={p} className="photo-thumb" alt={`عکس ${i + 1}`} />
                    <button className="photo-remove" onClick={() => setPhotos((arr) => arr.filter((_, idx) => idx !== i))}>
                      ✕
                    </button>
                  </div>
                ))}
                {photos.length < 3 && (
                  <button
                    onClick={() => fileRef.current?.click()}
                    style={{ width: 76, height: 76, borderRadius: 12, border: '2px dashed var(--border)', background: '#fff', fontSize: 22, color: 'var(--muted)' }}
                  >
                    ＋
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={onPhotos} />
              <div className="hint mt-8">عکس‌ها به‌صورت خودکار فشرده می‌شوند.</div>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>یادآوری سرویس بعدی</div>
              <div className="chip-row">
                {[
                  [3, '۳ ماه'],
                  [6, '۶ ماه'],
                  [12, '۱ سال'],
                ].map(([m, lbl]) => (
                  <button
                    key={m}
                    className={`chip ${!customDate && intervalMonths === (m as number) ? 'active' : ''}`}
                    onClick={() => {
                      setCustomDate(false);
                      setIntervalMonths(m as number);
                    }}
                  >
                    {lbl}
                  </button>
                ))}
                <button className={`chip ${customDate ? 'active' : ''}`} onClick={() => setCustomDate(true)}>
                  تاریخ دلخواه
                </button>
              </div>
              <div className="mt-12">
                {customDate ? (
                  <input className="input ltr" type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
                ) : (
                  <div className="small muted">تاریخ یادآوری: <b>{toJalali(nextDate)}</b></div>
                )}
              </div>
              <Field label="یادداشت (اختیاری)">
                <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </div>

            <button className="btn btn-danger btn-block" onClick={() => save(true)} disabled={saving}>
              {editing ? 'ذخیره + مشاهده فاکتور PDF' : 'ثبت + صدور فاکتور PDF'}
            </button>
            <button className="btn btn-primary btn-block big-cta mt-8" onClick={() => save(false)} disabled={saving}>
              {editing ? 'ذخیره تغییرات' : 'ثبت سرویس'}
            </button>
            {!gold && <div className="small muted mt-8" style={{ textAlign: 'center' }}>فاکتور در نسخه رایگان دارای واترمارک سرویس‌یار است.</div>}
          </>
        )}
      </div>

      {showNewCustomer && (
        <CustomerForm
          onClose={() => setShowNewCustomer(false)}
          onSave={(c: Customer) => {
            setDB((d) => ({ ...d, customers: [c, ...d.customers] }));
            setCustomerId(c.id);
            setDeviceId('');
            setShowNewCustomer(false);
            toast('مشتری ایجاد شد', 'success');
          }}
        />
      )}
      {showNewDevice && (
        <NewDeviceModal
          customerId={customerId}
          onClose={() => setShowNewDevice(false)}
          onSave={(dev: Device) => {
            setDB((d) => ({ ...d, devices: [...d.devices, dev] }));
            setDeviceId(dev.id);
            setShowNewDevice(false);
            toast('دستگاه ایجاد شد', 'success');
          }}
        />
      )}
      {showLimit && (
        <Modal title="سقف نسخه رایگان" onClose={() => setShowLimit(false)}>
          <p style={{ marginTop: 0 }}>
            در نسخه رایگان حداکثر <b>{toFaDigits(FREE_CUSTOMER_LIMIT)} مشتری</b> می‌توانید داشته باشید.
          </p>
          <button className="btn btn-primary btn-block" onClick={() => nav('/upgrade')}>
            ارتقا به نسخه طلایی
          </button>
          <button className="btn btn-ghost btn-block mt-8" onClick={() => setShowLimit(false)}>
            بعداً
          </button>
        </Modal>
      )}
    </>
  );
}

function NewDeviceModal({ customerId, onSave, onClose }: { customerId: string; onSave: (d: Device) => void; onClose: () => void }) {
  const { db } = useApp();
  const types = allSpecialties(db.settings);
  const [type, setType] = useState<DeviceType>('package');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [installDate, setInstallDate] = useState(todayISO());
  return (
    <Modal title="ایجاد دستگاه جدید" onClose={onClose}>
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
        <input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} />
      </Field>
      <Field label="مدل">
        <input className="input" value={model} onChange={(e) => setModel(e.target.value)} />
      </Field>
      <Field label="تاریخ نصب">
        <input className="input ltr" type="date" value={installDate} onChange={(e) => setInstallDate(e.target.value)} />
      </Field>
      <button
        className="btn btn-primary btn-block"
        onClick={() =>
          onSave({
            id: uid(),
            customer_id: customerId,
            type,
            brand: brand.trim() || undefined,
            model: model.trim() || undefined,
            install_date: installDate || undefined,
            is_active: true,
            created_at: new Date().toISOString(),
          })
        }
      >
        ذخیره
      </button>
    </Modal>
  );
}
