import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { specialtyLabel, allSpecialties, Specialty } from '../lib/types';
import { compressImage } from '../lib/image';

export default function Setup() {
  const { db, setDB, toast } = useApp();
  const nav = useNavigate();
  const [fullName, setFullName] = useState(db.user?.full_name || '');
  const [biz, setBiz] = useState(db.user?.business_name || '');
  const [specs, setSpecs] = useState<Specialty[]>(db.user?.specialties || []);
  const [newSpec, setNewSpec] = useState('');
  const [logo, setLogo] = useState<string | undefined>(db.user?.logo_path);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const toggleSpec = (s: Specialty) => setSpecs((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));

  // افزودن عنوان تخصص دلخواه توسط کاربر
  const addSpec = () => {
    const title = newSpec.trim();
    if (!title) return;
    const custom = db.settings.custom_specialties || [];
    if (!custom.includes(title)) {
      setDB((d) => ({ ...d, settings: { ...d.settings, custom_specialties: [...custom, title] } }));
    }
    setSpecs((p) => (p.includes(title) ? p : [...p, title]));
    setNewSpec('');
  };

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const data = await compressImage(f, 300);
    setLogo(data);
  };

  const submit = () => {
    if (!fullName.trim()) {
      setError('نام کامل سرویس‌کار اجباری است');
      return;
    }
    setDB((d) => ({
      ...d,
      user: {
        ...d.user!,
        full_name: fullName.trim(),
        business_name: biz.trim(),
        specialties: specs,
        logo_path: logo,
      },
    }));
    toast('پروفایل کامل شد. شروع کنید!', 'success');
    nav('/', { replace: true });
  };

  return (
    <>
      <div className="appbar">
        <div className="appbar-title">تکمیل پروفایل</div>
      </div>
      <div className="page no-nav">
        <div className="card">
          <div className="field">
            <label>نام کامل سرویس‌کار *</label>
            <input className={`input ${error ? 'input-error' : ''}`} placeholder="مثلاً رضا محمدی" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            {error && <div className="error-text">{error}</div>}
          </div>
          <div className="field">
            <label>نام مجموعه / فروشگاه (اختیاری)</label>
            <input className="input" placeholder="مثلاً تاسیسات رضا" value={biz} onChange={(e) => setBiz(e.target.value)} />
          </div>
          <div className="field">
            <label>تخصص‌ها (چندانتخابی)</label>
            <div className="chip-row">
              {Array.from(new Set([...allSpecialties(db.settings), ...specs])).map((s) => (
                <button key={s} className={`chip ${specs.includes(s) ? 'active' : ''}`} onClick={() => toggleSpec(s)}>
                  {specialtyLabel(s)}
                </button>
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
          </div>
          <div className="field">
            <label>لوگوی مجموعه (اختیاری)</label>
            <div className="row">
              {logo && <img src={logo} alt="لوگو" style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 12, border: '1px solid #E2E8F0' }} />}
              <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
                📷 انتخاب از گالری
              </button>
              {logo && (
                <button className="btn btn-ghost btn-sm" onClick={() => setLogo(undefined)}>
                  حذف
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onLogo} />
            </div>
          </div>
        </div>
        <button className="btn btn-primary btn-block big-cta" onClick={submit}>
          شروع کار
        </button>
      </div>
    </>
  );
}
