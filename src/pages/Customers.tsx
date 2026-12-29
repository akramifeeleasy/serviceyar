import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { activeCustomers, canAddCustomer, nextReminderForCustomer, reminderColor } from '../lib/db';
import { Customer, FREE_CUSTOMER_LIMIT, specialtyLabel } from '../lib/types';
import { toJalali, money, toEnDigits, toFaDigits } from '../lib/jalali';
import CustomerForm from '../components/CustomerForm';
import ShareSheet from '../components/ShareSheet';
import { Confirm, Empty, Modal } from '../components/ui';

type Filter = 'all' | 'active' | 'near' | 'debtor';

export default function Customers() {
  const { db, setDB, toast, gold } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [showLimit, setShowLimit] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [sharing, setSharing] = useState<Customer | null>(null);

  const customers = useMemo(() => {
    const term = q.trim();
    return activeCustomers(db)
      .map((c) => {
        const devs = db.devices.filter((d) => d.customer_id === c.id && d.is_active);
        return { c, devs, next: nextReminderForCustomer(db, c.id) };
      })
      .filter(({ c }) => (term ? c.name.includes(term) || toEnDigits(c.phone).includes(toEnDigits(term)) : true))
      .filter(({ c, next }) => {
        if (filter === 'all') return true;
        if (filter === 'active') return c.service_count > 0;
        if (filter === 'near') return !!next && reminderColor(next) !== 'green';
        if (filter === 'debtor') return db.services.some((s) => s.customer_id === c.id && s.payment_status === 'credit');
        return true;
      })
      .sort((a, b) => a.c.name.localeCompare(b.c.name, 'fa'));
  }, [db, q, filter]);

  const openAdd = () => {
    if (!canAddCustomer(db)) {
      setShowLimit(true);
      return;
    }
    setEditing(null);
    setShowForm(true);
  };

  const saveCustomer = (c: Customer) => {
    if (editing) {
      setDB((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? c : x)) }));
      toast('مشتری ویرایش شد', 'success');
    } else {
      setDB((d) => ({ ...d, customers: [c, ...d.customers] }));
      toast('مشتری اضافه شد', 'success');
    }
    setShowForm(false);
    setEditing(null);
  };

  const removeCustomer = () => {
    if (!deleting) return;
    setDB((d) => ({
      ...d,
      customers: d.customers.map((c) => (c.id === deleting.id ? { ...c, is_active: false, updated_at: new Date().toISOString() } : c)),
      devices: d.devices.map((x) => (x.customer_id === deleting.id ? { ...x, is_active: false } : x)),
      reminders: d.reminders.map((r) => (r.customer_id === deleting.id && r.status === 'pending' ? { ...r, status: 'cancelled' as const } : r)),
    }));
    toast('مشتری حذف شد');
    setDeleting(null);
  };

  return (
    <>
      <div className="appbar plain">
        <div className="appbar-title">مشتریان</div>
        <div className="appbar-sub" style={{ color: 'var(--muted)' }}>
          {toFaDigits(activeCustomers(db).length)}
          {!gold && ` / ${toFaDigits(FREE_CUSTOMER_LIMIT)}`}
        </div>
      </div>
      <div className="page">
        <input
          className="input"
          placeholder="🔍 جستجو بر اساس نام یا شماره تماس..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ marginBottom: 10 }}
        />
        <div className="chip-row" style={{ marginBottom: 12 }}>
          {(
            [
              ['all', 'همه'],
              ['active', 'فعال'],
              ['near', 'یادآوری نزدیک'],
              ['debtor', 'بدهکار'],
            ] as [Filter, string][]
          ).map(([k, lbl]) => (
            <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>
              {lbl}
            </button>
          ))}
        </div>
        {!gold && (
          <div className="small muted mb-8">
            نسخه رایگان: {toFaDigits(activeCustomers(db).length)} از {toFaDigits(FREE_CUSTOMER_LIMIT)} مشتری استفاده شده.
          </div>
        )}

        {customers.length === 0 ? (
          <Empty icon="👥" text="هنوز مشتری‌ای ندارید" sub="با دکمه پایین اولین مشتری را اضافه کنید" />
        ) : (
          customers.map(({ c, devs, next }) => (
            <CustomerCard
              key={c.id}
              c={c}
              devs={devs}
              next={next}
              onOpen={() => nav(`/customer/${c.id}`)}
              onEdit={() => {
                setEditing(c);
                setShowForm(true);
              }}
              onDelete={() => setDeleting(c)}
              onShare={() => setSharing(c)}
            />
          ))
        )}
        <div className="swipe-hint">روی کارت مشتری به راست بکشید: تماس • به چپ: اشتراک‌گذاری</div>
      </div>

      <button className="fab" onClick={openAdd} aria-label="افزودن مشتری">
        ＋
      </button>

      {showForm && <CustomerForm initial={editing || undefined} onClose={() => { setShowForm(false); setEditing(null); }} onSave={saveCustomer} />}
      {showLimit && (
        <Modal title="سقف نسخه رایگان" onClose={() => setShowLimit(false)}>
          <p style={{ marginTop: 0 }}>
            در نسخه رایگان حداکثر <b>{toFaDigits(FREE_CUSTOMER_LIMIT)} مشتری</b> می‌توانید داشته باشید. برای افزودن مشتری بیشتر، نسخه طلایی را فعال کنید.
          </p>
          <button className="btn btn-primary btn-block" onClick={() => nav('/upgrade')}>
            ارتقا به نسخه طلایی
          </button>
          <button className="btn btn-ghost btn-block mt-8" onClick={() => setShowLimit(false)}>
            بعداً
          </button>
        </Modal>
      )}
      {deleting && (
        <Confirm
          title="حذف مشتری"
          message={`آیا از حذف «${deleting.name}» مطمئن هستید؟ سوابق سرویس حفظ می‌شود.`}
          confirmLabel="حذف"
          danger
          onConfirm={removeCustomer}
          onCancel={() => setDeleting(null)}
        />
      )}
      {sharing && (
        <ShareSheet
          title={`اشتراک‌گذاری با ${sharing.name}`}
          phone={sharing.phone}
          text={`سلام ${sharing.name} عزیز، از طرف ${db.user?.business_name || db.user?.full_name || 'سرویس‌کار'}.`}
          onClose={() => setSharing(null)}
        />
      )}
    </>
  );
}

function CustomerCard({
  c,
  devs,
  next,
  onOpen,
  onEdit,
  onDelete,
  onShare,
}: {
  c: Customer;
  devs: { id: string; type: string }[];
  next?: string;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onShare: () => void;
}) {
  const [dx, setDx] = useState(0);
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const [hint, setHint] = useState<'' | 'call' | 'wa'>('');

  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    setHint('');
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startX.current === null) return;
    const ddx = e.touches[0].clientX - startX.current;
    const ddy = Math.abs(e.touches[0].clientY - (startY.current ?? 0));
    if (ddy > Math.abs(ddx)) return;
    setDx(Math.max(-90, Math.min(90, ddx)));
    if (ddx > 30) setHint('call');
    else if (ddx < -30) setHint('wa');
    else setHint('');
  };
  const onTouchEnd = () => {
    // راست = تماس، چپ = اشتراک‌گذاری
    if (dx > 60) {
      window.location.href = `tel:${c.phone}`;
    } else if (dx < -60) {
      onShare();
    }
    setDx(0);
    startX.current = null;
    setHint('');
  };

  const typeNames = Array.from(new Set(devs.map((d) => specialtyLabel(d.type))));
  const color = next ? reminderColor(next) : 'green';
  const badgeCls = color === 'red' ? 'badge-red' : color === 'orange' ? 'badge-orange' : 'badge-green';
  const isDebtor = false;

  return (
    <div
      className="card tight"
      style={{ transform: `translateX(${dx}px)`, transition: dx === 0 ? 'transform .15s' : 'none', position: 'relative', touchAction: 'pan-y' }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div
        className="row"
        onClick={() => {
          if (Math.abs(dx) < 5) onOpen();
        }}
      >
        <div className={`avatar ${color === 'red' ? 'red' : color === 'orange' ? 'orange' : ''}`}>{c.name.slice(0, 1)}</div>
        <div className="col" style={{ flex: 1, minWidth: 0 }}>
          <div className="row between">
            <div className="bold">{c.name}</div>
            <span className={`badge ${badgeCls}`}>
              {next ? `سرویس بعدی: ${toJalali(next)}` : 'بدون یادآوری'}
            </span>
          </div>
          <div className="small muted">
            {devs.length > 0 ? `${toFaDigits(devs.length)} دستگاه: ${typeNames.join('، ')}` : 'بدون دستگاه'}
          </div>
          <div className="small muted">
            آخرین سرویس: {c.last_service_date ? toJalali(c.last_service_date) : '—'} •{' '}
            <span dir="ltr">{toFaDigits(c.phone)}</span>
          </div>
        </div>
      </div>
      <div className="row mt-8" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
        <a className="btn btn-success btn-xs" href={`tel:${c.phone}`} style={{ textDecoration: 'none' }}>
          📞 تماس
        </a>
        <button className="btn btn-ghost btn-xs" onClick={onShare}>
          📤 اشتراک‌گذاری
        </button>
        <span className="spacer" />
        <button
          className="btn btn-ghost btn-xs"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
        >
          ✏️
        </button>
        <button
          className="btn btn-ghost btn-xs"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          🗑
        </button>
      </div>
      {hint && (
        <div className="small" style={{ position: 'absolute', top: 6, left: 10, color: hint === 'call' ? '#10B981' : '#2563EB', fontWeight: 700 }}>
          {hint === 'call' ? '📞 تماس' : '📤 اشتراک‌گذاری'}
        </div>
      )}
    </div>
  );
}
