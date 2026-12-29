import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { PLAN_LABELS, specialtyLabel, serviceTypeLabel, allSpecialties, allServiceTypes } from '../lib/types';
import { toFaDigits, toJalali } from '../lib/jalali';
import { activeCustomers, isGold, loadDB, saveDB } from '../lib/db';
import { compressImage } from '../lib/image';
import { Confirm, Field, Modal } from '../components/ui';

export default function Settings() {
  const { db, setDB, toast, gold, refresh } = useApp();
  const nav = useNavigate();
  const user = db.user!;
  const s = db.settings;
  const [logout, setLogout] = useState(false);
  const [smsTemplate, setSmsTemplate] = useState(s.sms_template);
  const [newSpec, setNewSpec] = useState('');
  const [newSvcType, setNewSvcType] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);

  const patchUser = (patch: Partial<typeof user>) => setDB((d) => ({ ...d, user: { ...d.user!, ...patch } }));
  const patchSettings = (patch: Partial<typeof s>) => setDB((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const toggleSpec = (sp: string) => {
    const cur = user.specialties || [];
    patchUser({ specialties: cur.includes(sp) ? cur.filter((x) => x !== sp) : [...cur, sp] });
  };

  // افزودن عنوان تخصص دلخواه توسط خود کاربر
  const addSpec = () => {
    const title = newSpec.trim();
    if (!title) return;
    const custom = s.custom_specialties || [];
    if (!custom.includes(title)) patchSettings({ custom_specialties: [...custom, title] });
    const cur = user.specialties || [];
    if (!cur.includes(title)) patchUser({ specialties: [...cur, title] });
    setNewSpec('');
    toast('تخصص اضافه شد', 'success');
  };

  const removeSpec = (sp: string) => {
    patchSettings({ custom_specialties: (s.custom_specialties || []).filter((x) => x !== sp) });
    patchUser({ specialties: (user.specialties || []).filter((x) => x !== sp) });
  };

  // افزودن نوع سرویس دلخواه
  const addSvcType = () => {
    const title = newSvcType.trim();
    if (!title) return;
    const custom = s.custom_service_types || [];
    if (!custom.includes(title)) patchSettings({ custom_service_types: [...custom, title] });
    setNewSvcType('');
    toast('نوع سرویس اضافه شد', 'success');
  };

  const removeSvcType = (t: string) => {
    patchSettings({ custom_service_types: (s.custom_service_types || []).filter((x) => x !== t) });
  };

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    patchUser({ logo_path: await compressImage(f, 300) });
    toast('لوگو ذخیره شد', 'success');
  };

  const manualBackup = () => {
    const data = JSON.stringify(db, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `servicyar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    patchSettings({ last_backup_at: new Date().toISOString() });
    toast('فایل پشتیبان ذخیره شد', 'success');
  };

  const onRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.customers)) throw new Error('bad');
        saveDB(parsed);
        refresh();
        toast('پشتیبان بازیابی شد', 'success');
      } catch {
        toast('فایل پشتیبان معتبر نیست', 'error');
      }
    };
    reader.readAsText(f);
    e.target.value = '';
  };

  const expireText = () => {
    if (user.subscription_type === 'free') {
      if (gold && s.trial_started_at) {
        const end = new Date(new Date(s.trial_started_at).getTime() + 7 * 86400000);
        return `تست رایگان طلایی تا ${toJalali(end.toISOString().slice(0, 10))}`;
      }
      return `نسخه رایگان — ${toFaDigits(activeCustomers(db).length)} از ${toFaDigits(5)} مشتری`;
    }
    return user.subscription_expires_at ? `تا ${toJalali(user.subscription_expires_at)}` : '';
  };

  return (
    <>
      <div className="appbar plain">
        <div className="appbar-title">تنظیمات</div>
      </div>
      <div className="page">
        {/* اشتراک */}
        <div className="card" style={{ background: gold ? 'linear-gradient(135deg,#F59E0B,#D97706)' : undefined, color: gold ? '#fff' : undefined }}>
          <div className="row between">
            <div>
              <div className="bold">{gold ? '⭐ نسخه طلایی فعال است' : 'نسخه رایگان'}</div>
              <div className="small" style={{ opacity: 0.9 }}>{expireText()}</div>
            </div>
            {!gold && (
              <button className="btn btn-primary btn-sm" onClick={() => nav('/upgrade')}>
                ارتقا به طلایی
              </button>
            )}
          </div>
          <div className="divider" style={{ borderColor: gold ? 'rgba(255,255,255,.35)' : undefined }} />
        </div>

        {/* پروفایل */}
        <div className="section-title">پروفایل</div>
        <div className="card">
          <div className="row mb-12">
            {user.logo_path ? (
              <img src={user.logo_path} alt="لوگو" style={{ width: 56, height: 56, borderRadius: 14, objectFit: 'contain', border: '1px solid var(--border)' }} />
            ) : (
              <div className="avatar" style={{ width: 56, height: 56, fontSize: 22 }}>{user.full_name.slice(0, 1)}</div>
            )}
            <div className="col" style={{ flex: 1 }}>
              <div className="bold">{user.full_name}</div>
              <div className="small muted" dir="ltr">{toFaDigits(user.phone)}</div>
            </div>
            <button className="btn btn-ghost btn-xs" onClick={() => logoRef.current?.click()}>تغییر لوگو</button>
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={onLogo} />
          </div>
          <Field label="نام کامل">
            <input className="input" value={user.full_name} onChange={(e) => patchUser({ full_name: e.target.value })} />
          </Field>
          <Field label="شماره موبایل">
            <input className="input ltr" value={user.phone} disabled />
          </Field>
          <Field label="تخصص‌ها" hint="می‌توانید عنوان تخصص دلخواه خود را اضافه کنید.">
            <div className="chip-row">
              {Array.from(new Set([...allSpecialties(s), ...(user.specialties || [])])).map((sp) => (
                <span key={sp} className="chip-wrap">
                  <button className={`chip ${user.specialties?.includes(sp) ? 'active' : ''}`} onClick={() => toggleSpec(sp)}>
                    {specialtyLabel(sp)}
                  </button>
                  {(s.custom_specialties || []).includes(sp) && (
                    <button className="chip-remove" onClick={() => removeSpec(sp)} aria-label="حذف تخصص">
                      ✕
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="row mt-8" style={{ gap: 6 }}>
              <input
                className="input"
                placeholder="عنوان تخصص جدید (مثلاً کولر آبی)"
                value={newSpec}
                onChange={(e) => setNewSpec(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addSpec()}
              />
              <button className="btn btn-outline btn-sm" onClick={addSpec}>
                ＋ افزودن
              </button>
            </div>
          </Field>
        </div>

        {/* اطلاعات مجموعه */}
        <div className="section-title">اطلاعات مجموعه</div>
        <div className="card">
          <Field label="نام مجموعه / فروشگاه">
            <input className="input" value={user.business_name} onChange={(e) => patchUser({ business_name: e.target.value })} placeholder="مثلاً تاسیسات رضا" />
          </Field>
          <Field label="آدرس مجموعه">
            <input className="input" value={user.business_address || ''} onChange={(e) => patchUser({ business_address: e.target.value })} />
          </Field>
          <Field label="تلفن ثابت مجموعه">
            <input className="input ltr" value={user.business_phone || ''} onChange={(e) => patchUser({ business_phone: e.target.value.replace(/[^0-9]/g, '') })} />
          </Field>
        </div>

        {/* انواع سرویس */}
        <div className="section-title">انواع سرویس</div>
        <div className="card">
          <div className="chip-row">
            {allServiceTypes(s).map((t) => (
              <span key={t} className="chip-wrap">
                <span className="chip active" style={{ cursor: 'default' }}>
                  {serviceTypeLabel(t)}
                </span>
                {(s.custom_service_types || []).includes(t) && (
                  <button className="chip-remove" onClick={() => removeSvcType(t)} aria-label="حذف نوع سرویس">
                    ✕
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="row mt-8" style={{ gap: 6 }}>
            <input
              className="input"
              placeholder="نوع سرویس جدید (مثلاً سرویس فصلی)"
              value={newSvcType}
              onChange={(e) => setNewSvcType(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addSvcType()}
            />
            <button className="btn btn-outline btn-sm" onClick={addSvcType}>
              ＋ افزودن
            </button>
          </div>
          <div className="hint mt-8">این انواع در فرم ثبت سرویس و فیلتر صفحه سرویس‌ها نمایش داده می‌شوند.</div>
        </div>

        {/* تنظیمات یادآوری */}
        <div className="section-title">تنظیمات یادآوری</div>
        <div className="card">
          <Field label="بازه پیش‌فرض سرویس بعدی">
            <div className="chip-row">
              {[3, 6, 12].map((m) => (
                <button key={m} className={`chip ${s.default_interval_months === m ? 'active' : ''}`} onClick={() => patchSettings({ default_interval_months: m })}>
                  {m === 3 ? '۳ ماه' : m === 6 ? '۶ ماه' : '۱ سال'}
                </button>
              ))}
            </div>
          </Field>
          <Field label="ساعت ارسال پیامک">
            <input className="input ltr" type="number" min={0} max={23} value={s.sms_hour} onChange={(e) => patchSettings({ sms_hour: Math.max(0, Math.min(23, Number(e.target.value) || 0)) })} />
          </Field>
          <Field label="متن قالب پیامک" hint="متغیرها: {نام_مشتری}، {نوع_دستگاه}، {نام_سرویسکار}، {شماره_تماس}">
            <textarea className="textarea" value={smsTemplate} onChange={(e) => setSmsTemplate(e.target.value)} />
            <button className="btn btn-ghost btn-sm mt-8" onClick={() => { patchSettings({ sms_template: smsTemplate }); toast('قالب پیامک ذخیره شد', 'success'); }}>
              ذخیره قالب
            </button>
          </Field>
        </div>

        {/* تنظیمات فاکتور */}
        <div className="section-title">تنظیمات فاکتور</div>
        <div className="card">
          <Field label="پیشوند شماره فاکتور" hint={`نمونه: ${s.invoice_prefix}-۱۴۰۳-۰۰۰۱`}>
            <input className="input ltr" value={s.invoice_prefix} onChange={(e) => patchSettings({ invoice_prefix: e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 6) || 'SR' })} />
          </Field>
          <div className="row between mb-12">
            <span>نمایش لوگو در فاکتور</span>
            <input type="checkbox" checked={s.show_logo} onChange={(e) => patchSettings({ show_logo: e.target.checked })} style={{ width: 22, height: 22 }} />
          </div>
          <div className="row between mb-12">
            <span>نمایش آدرس در فاکتور</span>
            <input type="checkbox" checked={s.show_address} onChange={(e) => patchSettings({ show_address: e.target.checked })} style={{ width: 22, height: 22 }} />
          </div>
          <Field label="متن پانوشت فاکتور (تبلیغاتی)" hint={!gold ? 'در نسخه رایگان واترمارک سرویس‌یار اجباری است' : ''}>
            <textarea className="textarea" value={s.invoice_footer} onChange={(e) => patchSettings({ invoice_footer: e.target.value })} />
          </Field>
        </div>

        {/* پشتیبان‌گیری */}
        <div className="section-title">پشتیبان‌گیری</div>
        <div className="card">
          <div className="row between mb-12">
            <span>بکاپ خودکار روزانه</span>
            <input type="checkbox" checked={s.auto_backup} onChange={(e) => patchSettings({ auto_backup: e.target.checked })} style={{ width: 22, height: 22 }} />
          </div>
          <div className="small muted mb-12">
            تاریخ آخرین بکاپ: {s.last_backup_at ? toJalali(s.last_backup_at.slice(0, 10)) : 'هنوز بکاپی گرفته نشده'}
          </div>
          <div className="btn-row">
            <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={manualBackup}>
              💾 بکاپ دستی
            </button>
            <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => restoreRef.current?.click()}>
              ♻️ بازیابی
            </button>
            <input ref={restoreRef} type="file" accept="application/json,.json" hidden onChange={onRestore} />
          </div>
          {!gold && <div className="hint mt-8">بکاپ ابری در نسخه طلایی فعال است.</div>}
        </div>

        {/* درباره */}
        <div className="section-title">درباره</div>
        <div className="card">
          <div className="row between mb-12">
            <span className="muted">نسخه اپ</span>
            <span className="bold">{toFaDigits('1.0.0')}</span>
          </div>
          <div className="btn-row">
            <button
              className="btn btn-ghost btn-sm"
              style={{ flex: 1 }}
              onClick={() => {
                const text = 'سرویس‌یار — دستیار مدیریت سرویس‌کاران. مشتری‌ها، سرویس‌ها و فاکتورها را ساده مدیریت کن.';
                const navAny: any = navigator;
                if (navAny.share) navAny.share({ title: 'سرویس‌یار', text }).catch(() => {});
                else {
                  navigator.clipboard?.writeText(text);
                  toast('متن معرفی کپی شد', 'success');
                }
              }}
            >
              📣 معرفی به دوستان
            </button>
            <a className="btn btn-ghost btn-sm" style={{ flex: 1, textDecoration: 'none' }} href="https://cafebazaar.ir" target="_blank" rel="noreferrer">
              ⭐ امتیاز در بازار
            </a>
          </div>
        </div>

        <button className="btn btn-danger btn-block" onClick={() => setLogout(true)}>
          خروج از حساب
        </button>
        <div style={{ height: 20 }} />
      </div>

      {logout && (
        <Modal title="خروج از حساب" onClose={() => setLogout(false)}>
          <p style={{ marginTop: 0 }}>اطلاعات شما روی همین دستگاه می‌ماند. با شماره موبایل می‌توانید دوباره وارد شوید.</p>
          <button
            className="btn btn-danger btn-block"
            onClick={() => {
              saveDB({ ...loadDB(), user: null });
              refresh();
              nav('/login', { replace: true });
            }}
          >
            خروج
          </button>
          <button className="btn btn-ghost btn-block mt-8" onClick={() => setLogout(false)}>انصراف</button>
        </Modal>
      )}
    </>
  );
}
