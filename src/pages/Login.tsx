import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { isValidMobile } from '../components/ui';
import { toEnDigits, toFaDigits } from '../lib/jalali';
import { defaultSettings, uid } from '../lib/db';

export default function Login() {
  const { db, setDB, toast } = useApp();
  const nav = useNavigate();
  const [step, setStep] = useState<'splash' | 'phone' | 'otp'>('splash');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [genCode, setGenCode] = useState('');
  const [error, setError] = useState('');

  // اسپلش ۲ ثانیه‌ای
  useEffect(() => {
    const t = setTimeout(() => setStep('phone'), 2000);
    return () => clearTimeout(t);
  }, []);

  if (step === 'splash') {
    return (
      <div className="splash">
        <div className="logo-box">🔧</div>
        <div style={{ fontSize: 26, fontWeight: 700 }}>سرویس‌یار</div>
        <div style={{ fontSize: 13, opacity: 0.85, marginTop: 6 }}>دستیار مدیریت سرویس‌کاران</div>
      </div>
    );
  }

  const requestCode = () => {
    const p = toEnDigits(phone).trim();
    if (!isValidMobile(p)) {
      setError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود');
      return;
    }
    setError('');
    setPhone(p);
    // در نسخه وب/دمو، کد تأیید پیامک نمی‌شود و روی صفحه نمایش داده می‌شود
    const c = String(Math.floor(1000 + Math.random() * 9000));
    setGenCode(c);
    setStep('otp');
  };

  const verify = () => {
    const c = toEnDigits(code).trim();
    if (c !== genCode) {
      setError('کد تأیید اشتباه است');
      return;
    }
    setError('');
    const existing = db.user;
    if (existing) {
      setDB((d) => ({ ...d, user: { ...existing!, phone } }));
    } else {
      setDB((d) => ({
        ...d,
        settings: { ...defaultSettings(), ...d.settings },
        user: {
          phone,
          full_name: '',
          business_name: '',
          specialties: [],
          subscription_type: 'free',
          created_at: new Date().toISOString(),
        },
      }));
    }
    toast('خوش آمدید!', 'success');
    nav('/setup', { replace: true });
  };

  const resetPhone = () => {
    setStep('phone');
    setCode('');
    setError('');
  };

  return (
    <>
      <div className="appbar">
        <div className="appbar-title">🔧 سرویس‌یار</div>
      </div>
      <div className="page no-nav">
        {step === 'phone' ? (
          <>
            <div style={{ textAlign: 'center', margin: '22px 0 26px' }}>
              <div className="logo-box" style={{ background: 'linear-gradient(135deg,#2563EB,#1E40AF)', margin: '0 auto 12px' }}>🔧</div>
              <h2 style={{ margin: 0 }}>ورود به سرویس‌یار</h2>
              <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>شماره موبایل خود را وارد کنید تا کد تأیید بگیرید</p>
            </div>
            <div className="card">
              <div className="field">
                <label>شماره موبایل</label>
                <input
                  className={`input ltr ${error ? 'input-error' : ''}`}
                  inputMode="tel"
                  placeholder="09xxxxxxxxx"
                  value={phone}
                  autoFocus
                  onChange={(e) => setPhone(toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 11))}
                  onKeyDown={(e) => e.key === 'Enter' && requestCode()}
                />
                {error && <div className="error-text">{error}</div>}
              </div>
              <button className="btn btn-primary btn-block" onClick={requestCode}>
                دریافت کد تأیید
              </button>
            </div>
            <p className="small muted" style={{ textAlign: 'center' }}>
              ورود شما به معنی پذیرش قوانین استفاده از سرویس‌یار است.
            </p>
          </>
        ) : (
          <>
            <h2 style={{ margin: '8px 0 4px' }}>کد تأیید را وارد کنید</h2>
            <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
              کد ۴ رقمی ارسال‌شده به <b>{toFaDigits(phone)}</b>
            </p>
            <div className="otp-demo">
              حالت نمایشی: کد تأیید <b>{toFaDigits(genCode)}</b> است (در نسخه نهایی، پیامک ارسال می‌شود).
            </div>
            <div className="card">
              <div className="field">
                <label>کد تأیید ۴ رقمی</label>
                <input
                  className={`input ltr ${error ? 'input-error' : ''}`}
                  inputMode="numeric"
                  placeholder="----"
                  style={{ textAlign: 'center', letterSpacing: 12, fontSize: 22, fontWeight: 700 }}
                  value={code}
                  autoFocus
                  onChange={(e) => setCode(toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 4))}
                  onKeyDown={(e) => e.key === 'Enter' && verify()}
                />
                {error && <div className="error-text">{error}</div>}
              </div>
              <button className="btn btn-primary btn-block" onClick={verify} disabled={code.length !== 4}>
                ورود
              </button>
              <button className="btn btn-ghost btn-block mt-8" onClick={resetPhone}>
                تغییر شماره موبایل
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
