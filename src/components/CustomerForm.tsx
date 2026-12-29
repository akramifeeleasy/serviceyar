import { useState } from 'react';
import { Customer } from '../lib/types';
import { uid } from '../lib/db';
import { Field, Modal, isValidMobile } from './ui';
import { toEnDigits } from '../lib/jalali';

export default function CustomerForm({
  initial,
  onSave,
  onClose,
}: {
  initial?: Customer;
  onSave: (c: Customer) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [landline, setLandline] = useState(initial?.landline || '');
  const [address, setAddress] = useState(initial?.address || '');
  const [district, setDistrict] = useState(initial?.district || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'نام و نام خانوادگی اجباری است';
    if (!isValidMobile(toEnDigits(phone))) e.phone = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود';
    if (!address.trim()) e.address = 'آدرس کامل اجباری است';
    setErrors(e);
    if (Object.keys(e).length) return;

    const now = new Date().toISOString();
    const c: Customer = {
      id: initial?.id || uid(),
      name: name.trim(),
      phone: toEnDigits(phone).trim(),
      landline: toEnDigits(landline).trim() || undefined,
      address: address.trim(),
      district: district.trim() || undefined,
      notes: notes.trim() || undefined,
      total_paid: initial?.total_paid || 0,
      service_count: initial?.service_count || 0,
      last_service_date: initial?.last_service_date,
      is_active: true,
      created_at: initial?.created_at || now,
      updated_at: now,
    };
    onSave(c);
  };

  return (
    <Modal title={initial ? 'ویرایش مشتری' : 'افزودن مشتری جدید'} onClose={onClose}>
      <Field label="نام و نام خانوادگی *" error={errors.name}>
        <input className={`input ${errors.name ? 'input-error' : ''}`} value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً مریم احمدی" />
      </Field>
      <Field label="شماره موبایل *" error={errors.phone}>
        <input
          className={`input ltr ${errors.phone ? 'input-error' : ''}`}
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 11))}
          placeholder="09xxxxxxxxx"
        />
      </Field>
      <Field label="تلفن ثابت (اختیاری)">
        <input className="input ltr" inputMode="tel" value={landline} onChange={(e) => setLandline(toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 12))} placeholder="021xxxxxxxx" />
      </Field>
      <Field label="آدرس کامل *" error={errors.address}>
        <textarea className={`textarea ${errors.address ? 'input-error' : ''}`} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="شهر، خیابان، کوچه، پلاک، واحد" />
      </Field>
      <Field label="منطقه / محله (اختیاری)">
        <input className="input" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="مثلاً نیاوران" />
      </Field>
      <Field label="یادداشت (اختیاری)" hint="مثلاً «طبقه ۳، کد ۱۲»">
        <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <button className="btn btn-primary btn-block" onClick={save}>
        ذخیره
      </button>
    </Modal>
  );
}
