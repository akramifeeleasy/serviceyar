import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../state/AppProvider';
import { buildInvoiceHTML, buildInvoiceText, renderInvoicePDF, shareOrDownloadPDF } from '../lib/invoice';
import { toFaDigits } from '../lib/jalali';
import { Empty } from '../components/ui';
import ShareSheet from '../components/ShareSheet';

export default function InvoicePage() {
  const { serviceId } = useParams();
  const nav = useNavigate();
  const { db, setDB, toast, gold } = useApp();
  const [busy, setBusy] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [pdfInfo, setPdfInfo] = useState<{ blob: Blob; previewUrl: string; blobUrl: string } | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const service = db.services.find((s) => s.id === serviceId);
  const customer = db.customers.find((c) => c.id === service?.customer_id);
  const device = db.devices.find((d) => d.id === service?.device_id);
  const invoice = db.invoices.find((i) => i.service_id === serviceId);
  const user = db.user!;

  const html = useMemo(() => {
    if (!service || !customer || !invoice) return '';
    return buildInvoiceHTML({
      invoiceNumber: invoice.invoice_number,
      issueDateISO: service.service_date,
      user,
      customer,
      device,
      service,
      showLogo: db.settings.show_logo,
      showAddress: db.settings.show_address,
      footer: (db.settings.invoice_footer || '').trim(),
      watermark: !gold,
      logoDataUrl: user.logo_path,
    });
  }, [service, customer, device, invoice, user, db.settings, gold]);

  const invoiceText = useMemo(() => {
    if (!service || !customer || !invoice) return '';
    return buildInvoiceText({
      invoiceNumber: invoice.invoice_number,
      issueDateISO: service.service_date,
      user,
      customer,
      device,
      service,
    });
  }, [service, customer, device, invoice, user]);

  // رندر PDF در پس‌زمینه برای پیش‌نمایش و اشتراک‌گذاری
  useEffect(() => {
    let cancelled = false;
    if (!html) return;
    setBusy('preparing');
    renderInvoicePDF(html)
      .then((res) => {
        if (cancelled) return;
        setPdfInfo((prev) => {
          if (prev) URL.revokeObjectURL(prev.blobUrl);
          return { blob: res.blob, previewUrl: res.dataUrl, blobUrl: res.blobUrl };
        });
        setBusy('');
      })
      .catch(() => {
        if (!cancelled) {
          setBusy('');
          toast('خطا در ساخت PDF', 'error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [html, toast]);

  // پیش‌نمایش فاکتور به صورت HTML (وب‌ویو اندروید PDF را داخل قاب نشان نمی‌دهد)
  useEffect(() => {
    const host = previewRef.current;
    if (!host || !html) return;
    host.innerHTML = html;
    const fit = () => {
      const inv = host.querySelector('.inv') as HTMLElement | null;
      if (!inv) return;
      const scale = Math.min(1, (host.clientWidth - 16) / 760);
      inv.style.zoom = String(scale);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [html]);

  if (!service || !customer || !invoice) {
    return (
      <>
        <div className="appbar plain">
          <button className="icon-btn" onClick={() => nav(-1)}>←</button>
          <div className="appbar-title">فاکتور</div>
        </div>
        <div className="page no-nav">
          <Empty icon="🧾" text="فاکتوای برای این سرویس نیست" />
        </div>
      </>
    );
  }

  const fileName = `فاکتور-${invoice.invoice_number}.pdf`;
  const summaryText = `فاکتور ${invoice.invoice_number} — ${user.business_name || user.full_name} — مبلغ کل: ${toFaDigits(service.total_amount.toLocaleString('en-US'))} تومان`;

  const markSent = (via: 'whatsapp' | 'sms' | 'bale' | 'share' | 'gallery' | 'print') => {
    setDB((d) => ({
      ...d,
      invoices: d.invoices.map((i) => (i.id === invoice.id ? { ...i, sent_via: via } : i)),
    }));
  };

  // ذخیره یا اشتراک فایل PDF
  const sharePdf = async () => {
    if (!pdfInfo) {
      toast('فاکتور هنوز آماده نشده است', 'error');
      return;
    }
    setBusy('pdf');
    try {
      await shareOrDownloadPDF(pdfInfo.blob, fileName, 'فاکتور', summaryText);
      markSent('share');
      toast('فاکتور آماده اشتراک‌گذاری شد', 'success');
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast('خطا در اشتراک‌گذاری', 'error');
    }
    setBusy('');
  };

  const savePdf = async () => {
    if (!pdfInfo) {
      toast('فاکتور هنوز آماده نشده است', 'error');
      return;
    }
    setBusy('gallery');
    try {
      await shareOrDownloadPDF(pdfInfo.blob, fileName, 'فاکتور', summaryText);
      markSent('gallery');
      toast('فاکتور ذخیره شد', 'success');
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast('خطا در ذخیره فاکتور', 'error');
    }
    setBusy('');
  };

  const printPdf = () => {
    if (!pdfInfo) {
      toast('فاکتور هنوز آماده نشده است', 'error');
      return;
    }
    setBusy('print');
    window.open(pdfInfo.blobUrl, '_blank');
    markSent('print');
    toast('پنجره چاپ باز شد');
    setBusy('');
  };

  return (
    <>
      <div className="appbar plain">
        <button className="icon-btn" onClick={() => nav(-1)}>←</button>
        <div className="appbar-title">پیش‌نمایش فاکتور</div>
        <span className="small muted" dir="ltr">{toFaDigits(invoice.invoice_number)}</span>
      </div>
      <div className="page no-nav">
        {!gold && (
          <div className="alert alert-warning">
            نسخه رایگان: واترمارک سرویس‌یار روی این فاکتور اجباری است.{' '}
            <a href="#/upgrade" style={{ fontWeight: 700, textDecoration: 'underline' }}>حذف واترمارک با نسخه طلایی</a>
          </div>
        )}
        <div className="invoice-preview" ref={previewRef} style={{ padding: 8 }} />
        {!pdfInfo && busy === 'preparing' && (
          <div className="small muted mt-8" style={{ textAlign: 'center' }}>
            ⏳ در حال آماده‌سازی فایل PDF...
          </div>
        )}

        <div className="section-title">ارسال و ذخیره فاکتور</div>
        <div className="btn-row">
          <button className="btn btn-success btn-sm" style={{ flex: 1 }} disabled={!!busy} onClick={() => setShowShare(true)}>
            📤 اشتراک‌گذاری متنی
          </button>
          <button className="btn btn-primary btn-sm" style={{ flex: 1 }} disabled={!!busy} onClick={sharePdf}>
            📎 ارسال PDF
          </button>
        </div>
        <div className="btn-row mt-8">
          <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} disabled={!!busy} onClick={savePdf}>
            💾 ذخیره
          </button>
          <button className="btn btn-warning btn-sm" style={{ flex: 1 }} disabled={!!busy} onClick={printPdf}>
            🖨 چاپ
          </button>
        </div>
        <div className="hint small muted mt-8">
          «اشتراک‌گذاری متنی» متن فاکتور را با واتساپ، پیامک، بله یا سایر اپ‌ها می‌فرستد. «ارسال PDF» فایل فاکتور را می‌فرستد.
        </div>
      </div>

      {showShare && (
        <ShareSheet
          title="اشتراک‌گذاری فاکتور"
          phone={customer.phone}
          text={invoiceText}
          onClose={() => setShowShare(false)}
          onShared={(via) => markSent(via)}
        />
      )}
    </>
  );
}
