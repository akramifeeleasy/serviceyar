import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { deleteServiceFromDB } from '../lib/db';
import { SERVICE_TYPE_LABELS, specialtyLabel, serviceTypeLabel, ServiceType, allServiceTypes } from '../lib/types';
import { addDaysISO, money, toEnDigits, toFaDigits, toJalali, todayISO } from '../lib/jalali';
import { Confirm, Empty } from '../components/ui';

type Period = 'today' | 'week' | 'month' | 'year' | 'all';

export default function Services() {
  const { db, setDB, toast, gold } = useApp();
  const nav = useNavigate();
  const [period, setPeriod] = useState<Period>('all');
  const [type, setType] = useState<ServiceType | 'all'>('all');
  const [q, setQ] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const today = todayISO();
  const list = useMemo(() => {
    const term = q.trim();
    return db.services
      .filter((s) => {
        if (period === 'today') return s.service_date === today;
        if (period === 'week') return s.service_date >= addDaysISO(today, -6) && s.service_date <= today;
        if (period === 'month') return s.service_date.slice(0, 7) === today.slice(0, 7);
        if (period === 'year') return s.service_date.slice(0, 4) === today.slice(0, 4);
        return true;
      })
      .filter((s) => (type === 'all' ? true : s.service_type === type))
      .filter((s) => {
        if (!term) return true;
        const c = db.customers.find((x) => x.id === s.customer_id);
        const d = db.devices.find((x) => x.id === s.device_id);
        const t = toEnDigits(term);
        return (c?.name.includes(term) || t === term ? c?.name.includes(term) : false) || (d ? specialtyLabel(d.type).includes(term) || (d.brand || '').includes(term) : false) || (c?.phone || '').includes(toEnDigits(term));
      })
      .sort((a, b) => (b.service_date + b.created_at).localeCompare(a.service_date + a.created_at));
  }, [db, period, type, q, today]);

  const viewingService = db.services.find((s) => s.id === viewing);
  const viewingCustomer = db.customers.find((c) => c.id === viewingService?.customer_id);
  const viewingDevice = db.devices.find((d) => d.id === viewingService?.device_id);

  const doDelete = () => {
    if (!deleting) return;
    setDB((d) => deleteServiceFromDB(d, deleting));
    toast('سرویس حذف شد');
    setDeleting(null);
  };

  return (
    <>
      <div className="appbar plain">
        <div className="appbar-title">سرویس‌ها</div>
        <button className="btn btn-primary btn-xs" onClick={() => nav('/service/new')}>
          ＋ ثبت جدید
        </button>
      </div>
      <div className="page">
        <input className="input" placeholder="🔍 جستجو بر اساس نام مشتری یا دستگاه..." value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 10 }} />
        <div className="chip-row" style={{ marginBottom: 8 }}>
          {(
            [
              ['today', 'امروز'],
              ['week', 'این هفته'],
              ['month', 'این ماه'],
              ['year', 'امسال'],
              ['all', 'همه'],
            ] as [Period, string][]
          ).map(([k, lbl]) => (
            <button key={k} className={`chip ${period === k ? 'active' : ''}`} onClick={() => setPeriod(k)}>
              {lbl}
            </button>
          ))}
        </div>
        <div className="chip-row" style={{ marginBottom: 12 }}>
          <button className={`chip ${type === 'all' ? 'active' : ''}`} onClick={() => setType('all')}>
            همه انواع
          </button>
          {(Array.from(new Set([...allServiceTypes(db.settings), ...db.services.map((s) => s.service_type)])) as ServiceType[]).map((t) => (
            <button key={t} className={`chip ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
              {serviceTypeLabel(t)}
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <Empty icon="🧰" text="سرویسی در این بازه نیست" sub="با دکمه «ثبت جدید» اولین سرویس را ثبت کنید" />
        ) : (
          list.map((s) => {
            const c = db.customers.find((x) => x.id === s.customer_id);
            const d = db.devices.find((x) => x.id === s.device_id);
            const inv = db.invoices.find((i) => i.service_id === s.id);
            return (
              <div className="card tight" key={s.id}>
                <div className="row between">
                  <div className="col" style={{ minWidth: 0 }}>
                    <div className="bold">
                      {c?.name || 'مشتری حذف‌شده'} <span className="small muted">• {toJalali(s.service_date)}</span>
                    </div>
                    <div className="small muted">
                      {d ? specialtyLabel(d.type) + (d.brand ? ` — ${d.brand}` : '') : 'دستگاه'}
                      {' • '}
                      {serviceTypeLabel(s.service_type)}
                    </div>
                  </div>
                  <div className="col" style={{ alignItems: 'flex-end' }}>
                    <div className="bold">{money(s.total_amount)} تومان</div>
                    <span className={`badge ${s.payment_status === 'paid' ? 'badge-green' : 'badge-red'}`}>
                      {s.payment_status === 'paid' ? 'پرداخت‌شده' : 'نسیه'}
                    </span>
                  </div>
                </div>
                <div className="row mt-8" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                  <button className="btn btn-ghost btn-xs" onClick={() => setViewing(s.id)}>نمایش</button>
                  <button className="btn btn-outline btn-xs" onClick={() => nav(`/invoice/${s.id}`)}>
                    🧾 فاکتور{inv ? ' ' + toFaDigits(inv.invoice_number) : ''}
                  </button>
                  <button className="btn btn-ghost btn-xs" onClick={() => nav(`/service/edit/${s.id}`)}>ویرایش</button>
                  <span className="spacer" />
                  <button className="btn btn-ghost btn-xs" style={{ color: 'var(--danger)' }} onClick={() => setDeleting(s.id)}>
                    🗑
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {viewingService && viewingCustomer && (
        <div className="modal-overlay" onClick={() => setViewing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-title">جزئیات سرویس</div>
              <button className="icon-btn" style={{ background: '#F1F5F9', color: '#1E293B' }} onClick={() => setViewing(null)}>✕</button>
            </div>
            <div className="small" style={{ lineHeight: 2 }}>
              <div><span className="muted">مشتری:</span> {viewingCustomer.name}</div>
              <div><span className="muted">دستگاه:</span> {viewingDevice ? specialtyLabel(viewingDevice.type) + (viewingDevice.brand ? ` — ${viewingDevice.brand}` : '') : '—'}</div>
              <div><span className="muted">تاریخ سرویس:</span> {toJalali(viewingService.service_date)}</div>
              <div><span className="muted">نوع کار:</span> {serviceTypeLabel(viewingService.service_type)}</div>
              {viewingService.description && <div><span className="muted">شرح کار:</span> {viewingService.description}</div>}
              {viewingService.parts && viewingService.parts.length > 0 && (
                <div className="mt-8">
                  <div className="muted">قطعات مصرفی:</div>
                  {viewingService.parts.map((p) => (
                    <div key={p.id} className="row between">
                      <span>{p.part_name} × {toFaDigits(p.quantity)}</span>
                      <span>{money(p.total_price)} تومان</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="divider" />
              <div className="row between"><span className="muted">دستمزد</span><span>{money(viewingService.labor_cost)} تومان</span></div>
              <div className="row between"><span className="muted">ایاب و ذهاب</span><span>{money(viewingService.travel_cost)} تومان</span></div>
              <div className="row between"><span className="muted">جمع قطعات</span><span>{money(viewingService.parts_cost)} تومان</span></div>
              <div className="row between bold" style={{ color: 'var(--primary-dark)', fontSize: 16 }}><span>جمع کل</span><span>{money(viewingService.total_amount)} تومان</span></div>
              <div><span className="muted">وضعیت:</span> {viewingService.payment_status === 'paid' ? 'پرداخت‌شده' : 'نسیه'}</div>
              {viewingService.next_reminder_date && <div><span className="muted">یادآوری بعدی:</span> {toJalali(viewingService.next_reminder_date)}</div>}
              {viewingService.photos && viewingService.photos.length > 0 && (
                <div className="photo-grid mt-8">
                  {viewingService.photos.map((p, i) => (
                    <img key={i} src={p} className="photo-thumb" alt={`عکس ${i + 1}`} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <Confirm
          title="حذف سرویس"
          message="آیا از حذف این سرویس مطمئن هستید؟ این عملیات برگشت‌پذیر نیست."
          confirmLabel="حذف"
          danger
          onConfirm={doDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
