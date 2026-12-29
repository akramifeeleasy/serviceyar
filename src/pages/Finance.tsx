import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { settleDebt } from '../lib/db';
import { addMonthsISO, jalaliMonthName, money, monthsAgoISO, toJalali, toJalaliParts, toFaDigits, todayISO } from '../lib/jalali';
import { Empty } from '../components/ui';

type Period = 'thisMonth' | 'lastMonth' | '3m' | '6m' | 'year' | 'all';

export default function Finance() {
  const { db, setDB, toast, gold } = useApp();
  const nav = useNavigate();
  const [period, setPeriod] = useState<Period>('thisMonth');
  const today = todayISO();

  const range = useMemo(() => {
    if (period === 'thisMonth') return { from: today.slice(0, 8) + '01', to: today };
    if (period === 'lastMonth') {
      const first = addMonthsISO(today.slice(0, 8) + '01', -1);
      const last = addMonthsISO(today.slice(0, 8) + '01', 0);
      const d = new Date(last + 'T00:00:00');
      d.setDate(d.getDate() - 1);
      const to = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return { from: first, to };
    }
    if (period === '3m') return { from: monthsAgoISO(3), to: today };
    if (period === '6m') return { from: monthsAgoISO(6), to: today };
    if (period === 'year') return { from: monthsAgoISO(12), to: today };
    return { from: '0000-01-01', to: today };
  }, [period, today]);

  const services = useMemo(
    () => db.services.filter((s) => s.service_date >= range.from && s.service_date <= range.to),
    [db, range],
  );

  const income = services.reduce((s, x) => s + x.total_amount, 0);
  const partsCost = services.reduce((s, x) => s + x.parts_cost, 0);
  const net = income - partsCost;

  // نمودار میله‌ای درآمد ۱۲ ماه اخیر (ماه شمسی)
  const chart = useMemo(() => {
    const months: { key: string; label: string; total: number }[] = [];
    const nowJ = toJalaliParts(today);
    let jy = nowJ.jy, jm = nowJ.jm;
    const keys: { key: string; label: string }[] = [];
    for (let i = 0; i < 12; i++) {
      keys.unshift({ key: `${jy}-${jm}`, label: jalaliMonthName(jm) });
      jm--;
      if (jm === 0) { jm = 12; jy--; }
    }
    for (const k of keys) {
      const total = db.services
        .filter((s) => s.payment_status === 'paid')
        .filter((s) => {
          const p = toJalaliParts(s.service_date);
          return `${p.jy}-${p.jm}` === k.key;
        })
        .reduce((sum, s) => sum + s.total_amount, 0);
      months.push({ ...k, total });
    }
    return months;
  }, [db, today]);
  const maxVal = Math.max(1, ...chart.map((c) => c.total));

  const topCustomers = useMemo(() => {
    const map = new Map<string, number>();
    services.forEach((s) => map.set(s.customer_id, (map.get(s.customer_id) || 0) + s.total_amount));
    return Array.from(map.entries())
      .map(([cid, total]) => ({ customer: db.customers.find((c) => c.id === cid), total }))
      .filter((x) => x.customer)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [services, db.customers]);

  const debts = db.services.filter((s) => s.payment_status === 'credit').sort((a, b) => b.service_date.localeCompare(a.service_date));

  const settle = (serviceId: string) => {
    setDB((d) => settleDebt(d, serviceId));
    toast('فاکتور تسویه شد', 'success');
  };

  return (
    <>
      <div className="appbar plain">
        <div className="appbar-title">گزارش مالی</div>
      </div>
      <div className="page">
        <div className="chip-row mb-12">
          {(
            [
              ['thisMonth', 'این ماه'],
              ['lastMonth', 'ماه قبل'],
              ['3m', '۳ ماه'],
              ['6m', '۶ ماه'],
              ['year', 'سال'],
              ['all', 'همه'],
            ] as [Period, string][]
          ).map(([k, lbl]) => (
            <button key={k} className={`chip ${period === k ? 'active' : ''}`} onClick={() => setPeriod(k)}>
              {lbl}
            </button>
          ))}
        </div>

        <div className="stats-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 12 }}>
          <div className="card tight" style={{ margin: 0 }}>
            <div className="small muted">درآمد</div>
            <div className="bold" style={{ fontSize: 16, color: '#10B981' }}>{money(income)}</div>
            <div className="small muted">تومان</div>
          </div>
          <div className="card tight" style={{ margin: 0 }}>
            <div className="small muted">هزینه قطعات</div>
            <div className="bold" style={{ fontSize: 16, color: '#F59E0B' }}>{money(partsCost)}</div>
            <div className="small muted">تومان</div>
          </div>
          <div className="card tight" style={{ margin: 0 }}>
            <div className="small muted">سود خالص</div>
            <div className="bold" style={{ fontSize: 16, color: '#2563EB' }}>{money(net)}</div>
            <div className="small muted">تومان</div>
          </div>
          <div className="card tight" style={{ margin: 0 }}>
            <div className="small muted">تعداد سرویس</div>
            <div className="bold" style={{ fontSize: 16 }}>{toFaDigits(services.length)}</div>
            <div className="small muted">سرویس</div>
          </div>
        </div>

        <div className="card">
          <div className="section-title" style={{ marginTop: 0 }}>درآمد ۱۲ ماه اخیر</div>
          <div className="bar-chart">
            {chart.map((c, i) => (
              <div className="bar-col" key={i} title={`${c.label}: ${money(c.total)} تومان`}>
                <div className="bar" style={{ height: `${Math.max(3, (c.total / maxVal) * 100)}%` }} />
                <div className="bar-lbl">{c.label.slice(0, 4)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="section-title">پردرآمدترین مشتریان</div>
        <div className="card tight">
          {topCustomers.length === 0 ? (
            <div className="small muted" style={{ textAlign: 'center', padding: 10 }}>در این دوره سرویسی نیست.</div>
          ) : (
            topCustomers.map((x, i) => (
              <div className="list-item" key={i}>
                <div className="avatar">{i + 1}</div>
                <div className="col" style={{ flex: 1 }}>
                  <div className="bold">{x.customer!.name}</div>
                  <div className="small muted">{toFaDigits(x.customer!.service_count)} سرویس</div>
                </div>
                <div className="bold">{money(x.total)} تومان</div>
              </div>
            ))
          )}
        </div>

        <div className="section-title">مطالبات (نسیه‌های پرداخت‌نشده)</div>
        {debts.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>مطالبه‌ای ندارید. ✅</div>
        ) : (
          debts.map((s) => {
            const c = db.customers.find((x) => x.id === s.customer_id);
            return (
              <div className="card tight" key={s.id}>
                <div className="row between">
                  <div className="col">
                    <div className="bold">{c?.name || 'مشتری'}</div>
                    <div className="small muted">{toJalali(s.service_date)} • <span dir="ltr">{toFaDigits(c?.phone || '')}</span></div>
                  </div>
                  <div className="bold" style={{ color: 'var(--danger)' }}>{money(s.total_amount)} تومان</div>
                </div>
                <div className="row mt-8" style={{ gap: 6 }}>
                  <button className="btn btn-success btn-xs" onClick={() => settle(s.id)}>
                    ✓ تسویه شد
                  </button>
                  <a
                    className="btn btn-ghost btn-xs"
                    style={{ textDecoration: 'none' }}
                    href={`sms:${c?.phone}?body=${encodeURIComponent(`مشتری گرامی ${c?.name || ''}، یادآوری بدهی ${money(s.total_amount)} تومان از ${toJalali(s.service_date)}. ${db.user?.business_name || db.user?.full_name || ''}`)}`}
                  >
                    ✉️ یادآوری پیامکی بدهی
                  </a>
                </div>
              </div>
            );
          })
        )}

        <div className="section-title">تراکنش‌های دوره</div>
        {services.length === 0 ? (
          <Empty icon="💰" text="تراکنشی در این دوره نیست" />
        ) : (
          <div className="card tight">
            {[...services]
              .sort((a, b) => b.service_date.localeCompare(a.service_date))
              .map((s) => {
                const c = db.customers.find((x) => x.id === s.customer_id);
                return (
                  <div className="list-item" key={s.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/invoice/${s.id}`)}>
                    <div className="col" style={{ flex: 1 }}>
                      <div className="bold">{c?.name || 'مشتری'}</div>
                      <div className="small muted">{toJalali(s.service_date)}</div>
                    </div>
                    <div className="col" style={{ alignItems: 'flex-end' }}>
                      <div className="bold">{money(s.total_amount)} تومان</div>
                      <span className={`badge ${s.payment_status === 'paid' ? 'badge-green' : 'badge-red'}`}>
                        {s.payment_status === 'paid' ? 'پرداخت‌شده' : 'نسیه'}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
        {!gold && (
          <div className="small muted mt-12" style={{ textAlign: 'center' }}>
            گزارش‌های پیشرفته در نسخه طلایی فعال است. <a href="#/upgrade">ارتقا</a>
          </div>
        )}
      </div>
    </>
  );
}
