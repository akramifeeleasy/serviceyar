import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { PlanType } from '../lib/types';
import { addMonthsISO, money, toFaDigits, toJalali, todayISO } from '../lib/jalali';
import { Confirm } from '../components/ui';
import {
  BAZAAR_PLAN_MONTHS,
  BAZAAR_SKUS,
  bazaarConsume,
  bazaarPurchase,
  bazaarQueryPurchases,
  getBazaarRsaKeyFromSettings,
  isBazaarAvailable,
  planFromSku,
  PurchaseResult,
} from '../lib/bazaar';

const FEATURES = [
  ['مشتری نامحدود', 'به‌جای سقف ۵ مشتری در نسخه رایگان'],
  ['فاکتور با لوگوی شخصی بدون واترمارک', 'فاکتور حرفه‌ای با برند خودتان'],
  ['بکاپ ابری', 'داده‌ها روی دستگاه‌های مختلف همگام می‌شوند'],
  ['پیامک یادآوری خودکار به مشتریان', 'در ساعت دلخواه ارسال می‌شود'],
  ['گزارش‌های پیشرفته', 'تحلیل کامل درآمد و مشتریان'],
];

const PLANS: { key: Exclude<PlanType, 'free'>; title: string; price: number; months: number; discount?: string }[] = [
  { key: 'monthly', title: 'ماهانه', price: 49000, months: 1 },
  { key: '6month', title: 'شش‌ماهه', price: 249000, months: 6, discount: '۱۷٪ تخفیف' },
  { key: 'yearly', title: 'سالانه', price: 449000, months: 12, discount: '۲۴٪ تخفیف' },
];

export default function Upgrade() {
  const { db, setDB, toast } = useApp();
  const nav = useNavigate();
  const [selected, setSelected] = useState<Exclude<PlanType, 'free'>>('yearly');
  const [confirming, setConfirming] = useState(false);
  const [trialInfo, setTrialInfo] = useState(false);
  const [paying, setPaying] = useState(false);
  const native = isBazaarAvailable();
  const rsaKey = getBazaarRsaKeyFromSettings(db.settings.bazaar_rsa_key);

  const applyPlan = (plan: Exclude<PlanType, 'free'>, baseISO: string) => {
    const expires = addMonthsISO(baseISO, BAZAAR_PLAN_MONTHS[plan]);
    setDB((d) => ({
      ...d,
      user: { ...d.user!, subscription_type: plan, subscription_expires_at: expires },
    }));
    return expires;
  };

  // پرداخت واقعی از طریق کافه‌بازار (در APK)
  const payWithBazaar = async () => {
    if (paying) return;
    setPaying(true);
    try {
      const plan = PLANS.find((p) => p.key === selected)!;
      const result: PurchaseResult = await bazaarPurchase(
        BAZAAR_SKUS[plan.key],
        `servicyar:${db.user?.phone || ''}:${plan.key}`,
        rsaKey,
      );
      const expires = applyPlan(plan.key, todayISO());
      // مصرف خرید تا کاربر بتواند بعداً دوباره تمدید کند
      await bazaarConsume(result.purchaseToken);
      toast(`نسخه طلایی فعال شد — تا ${toJalali(expires)} 🎉`, 'success');
      nav('/settings');
    } catch (e: any) {
      const msg = String(e?.message || e || '');
      if (msg.includes('CANCELED')) toast('پرداخت لغو شد');
      else toast(msg || 'پرداخت ناموفق بود', 'error');
    } finally {
      setPaying(false);
    }
  };

  // بازیابی خرید قبلی (مثلاً بعد از نصب مجدد اپ)
  const restorePurchase = async () => {
    if (!native || paying) return;
    setPaying(true);
    try {
      const items = await bazaarQueryPurchases(rsaKey);
      let best: { plan: Exclude<PlanType, 'free'>; result: PurchaseResult } | null = null;
      for (const it of items) {
        const plan = planFromSku(it.productId);
        if (!plan) continue;
        if (!best || it.purchaseTime > best.result.purchaseTime) best = { plan, result: it };
      }
      if (!best) {
        toast('خرید فعالی پیدا نشد', 'error');
        return;
      }
      const d = new Date(best.result.purchaseTime);
      const base = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const expires = applyPlan(best.plan, base);
      await bazaarConsume(best.result.purchaseToken);
      toast(`خرید قبلی بازیابی شد — اشتراک تا ${toJalali(expires)}`, 'success');
      nav('/settings');
    } catch (e: any) {
      toast(String(e?.message || 'بازیابی خرید ناموفق بود'), 'error');
    } finally {
      setPaying(false);
    }
  };

  // فعال‌سازی نمایشی در نسخه وب (بدون پرداخت واقعی)
  const activateDemo = () => {
    const plan = PLANS.find((p) => p.key === selected)!;
    applyPlan(plan.key, todayISO());
    setConfirming(false);
    toast('نسخه طلایی فعال شد 🎉', 'success');
    nav('/settings');
  };

  const onPayClick = () => {
    if (!native) {
      setConfirming(true);
      return;
    }
    payWithBazaar();
  };

  return (
    <>
      <div className="appbar">
        <div className="row">
          <button className="icon-btn" onClick={() => nav(-1)}>←</button>
          <div className="appbar-title">نسخه طلایی ⭐</div>
        </div>
      </div>
      <div className="page no-nav">
        {native ? (
          <div className="alert alert-success">
            پرداخت از طریق درگاه درون‌برنامه‌ای <b>کافه‌بازار</b> انجام می‌شود.
          </div>
        ) : (
          <div className="demo-tag">حالت نمایشی وب: پرداخت واقعی فقط در نسخه اندروید از طریق کافه‌بازار انجام می‌شود.</div>
        )}
        <div style={{ height: 12 }} />
        <div className="card">
          <div className="bold mb-8" style={{ fontSize: 15 }}>امکانات نسخه طلایی</div>
          {FEATURES.map(([t, d], i) => (
            <div className="list-item" key={i}>
              <div className="avatar green">✓</div>
              <div className="col">
                <div className="bold">{t}</div>
                <div className="small muted">{d}</div>
              </div>
            </div>
          ))}
        </div>

        {db.user?.subscription_type === 'free' && !db.settings.trial_started_at && (
          <div className="alert alert-success">
            🎁 <b>۷ روز تست رایگان</b> نسخه طلایی:{' '}
            <button
              className="btn btn-success btn-xs"
              onClick={() => {
                setDB((d) => ({ ...d, settings: { ...d.settings, trial_started_at: new Date().toISOString() } }));
                toast('تست رایگان ۷ روزه فعال شد 🎉', 'success');
              }}
            >
              فعال‌سازی تست رایگان
            </button>
          </div>
        )}

        <div className="section-title">انتخاب پلن</div>
        {PLANS.map((p) => (
          <div
            key={p.key}
            className={`plan-card ${selected === p.key ? 'featured' : ''}`}
            onClick={() => setSelected(p.key)}
            style={{ cursor: 'pointer' }}
          >
            <div className="row between">
              <div className="col">
                <div className="bold">
                  {p.title} {p.discount && <span className="badge badge-gold">{p.discount}</span>}
                </div>
                <div className="small muted">ماهی حدود {money(Math.round(p.price / p.months))} تومان</div>
                <div className="small muted" dir="ltr">SKU: {BAZAAR_SKUS[p.key]}</div>
              </div>
              <div className="col" style={{ alignItems: 'flex-end' }}>
                <div className="plan-price">{money(p.price)} <span style={{ fontSize: 12 }}>تومان</span></div>
                {selected === p.key && <span className="badge badge-blue">انتخاب شد</span>}
              </div>
            </div>
          </div>
        ))}

        <button className="btn btn-primary btn-block big-cta mt-8" onClick={onPayClick} disabled={paying}>
          {paying ? 'در حال اتصال به کافه‌بازار...' : native ? 'پرداخت از کافه‌بازار و فعال‌سازی' : 'پرداخت و فعال‌سازی'}
        </button>
        <div className="small muted mt-8" style={{ textAlign: 'center' }}>
          پرداخت امن از طریق درگاه درون‌برنامه‌ای کافه‌بازار
        </div>
        {native && (
          <button className="btn btn-ghost btn-block mt-8" onClick={restorePurchase} disabled={paying}>
            ♻️ بازیابی خرید قبلی
          </button>
        )}
        <button className="btn btn-ghost btn-block mt-8" onClick={() => setTrialInfo(true)}>
          اطلاعات بیشتر درباره تست رایگان
        </button>
        {db.user?.subscription_type !== 'free' && (
          <div className="alert alert-info mt-12">
            اشتراک فعلی: <b>{db.user?.subscription_type}</b> تا {toJalali(db.user?.subscription_expires_at || '')}
          </div>
        )}
      </div>

      {confirming && (
        <Confirm
          title="فعال‌سازی نسخه طلایی"
          message={`پلن ${PLANS.find((p) => p.key === selected)?.title} — ${money(PLANS.find((p) => p.key === selected)?.price || 0)} تومان. در حالت نمایشی وب، پرداخت واقعی انجام نمی‌شود و اشتراک برای تست فعال می‌گردد.`}
          confirmLabel="فعال‌سازی (نمایشی)"
          onConfirm={activateDemo}
          onCancel={() => setConfirming(false)}
        />
      )}
      {trialInfo && (
        <Confirm
          title="۷ روز تست رایگان"
          message="همه امکانات طلایی به مدت ۷ روز رایگان فعال است. با دکمه «فعال‌سازی تست رایگان» در همین صفحه شروع می‌شود."
          confirmLabel="متوجه شدم"
          onConfirm={() => setTrialInfo(false)}
          onCancel={() => setTrialInfo(false)}
        />
      )}
    </>
  );
}
