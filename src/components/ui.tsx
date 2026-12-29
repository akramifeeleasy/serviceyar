import React from 'react';

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">{title}</div>
          <button className="icon-btn" style={{ background: '#F1F5F9', color: '#1E293B' }} onClick={onClose} aria-label="بستن">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({
  title,
  message,
  confirmLabel = 'تایید',
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p style={{ marginTop: 0 }}>{message}</p>
      <div className="btn-row">
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'} btn-block`} onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button className="btn btn-ghost btn-block" onClick={onCancel}>
          انصراف
        </button>
      </div>
    </Modal>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && !error && <div className="hint">{hint}</div>}
      {error && <div className="error-text">{error}</div>}
    </div>
  );
}

export function Empty({ icon, text, sub }: { icon: string; text: string; sub?: string }) {
  return (
    <div className="empty">
      <div className="big">{icon}</div>
      <div className="bold">{text}</div>
      {sub && <div className="small mt-8">{sub}</div>}
    </div>
  );
}

// اعتبارسنجی شماره موبایل ایران: ۱۱ رقم و شروع با ۰۹
export function isValidMobile(v: string): boolean {
  return /^09\d{9}$/.test(v.trim());
}
