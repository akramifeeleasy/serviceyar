// ساخت فاکتور PDF از روی قالب HTML با html2canvas + jsPDF (فارسی و راست‌چین)
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Invoice, Service, User, Customer, Device } from './types';
import { toJalali, money, toFaDigits } from './jalali';
import { specialtyLabel, serviceTypeLabel } from './types';

export function buildInvoiceHTML(opts: {
  invoiceNumber: string;
  issueDateISO: string;
  user: User;
  customer: Customer;
  device?: Device;
  service: Service;
  showLogo: boolean;
  showAddress: boolean;
  footer: string;
  watermark: boolean;
  logoDataUrl?: string;
}): string {
  const { invoiceNumber, issueDateISO, user, customer, device, service, showLogo, showAddress, footer, watermark, logoDataUrl } = opts;
  const partsRows = (service.parts || [])
    .map(
      (p) => `<tr>
        <td>${p.part_name}</td>
        <td style="text-align:center">${toFaDigits(p.quantity)}</td>
        <td style="text-align:left">${money(p.unit_price)}</td>
        <td style="text-align:left">${money(p.total_price)}</td>
      </tr>`,
    )
    .join('');

  return `
  <div class="inv" dir="rtl">
    <div class="inv-head">
      <div class="inv-brand">
        ${showLogo && logoDataUrl ? `<img src="${logoDataUrl}" class="inv-logo" alt="لوگو" />` : ''}
        <div>
          <div class="inv-biz">${user.business_name || user.full_name || 'سرویس‌کار'}</div>
          <div class="inv-sub">${user.full_name || ''}${user.business_phone ? ' — تلفن: ' + toFaDigits(user.business_phone) : (user.phone ? ' — ' + toFaDigits(user.phone) : '')}</div>
          ${showAddress && user.business_address ? `<div class="inv-sub">${user.business_address}</div>` : ''}
        </div>
      </div>
      <div class="inv-meta">
        <div class="inv-title">فاکتور خدمات</div>
        <div>شماره: <b>${toFaDigits(invoiceNumber)}</b></div>
        <div>تاریخ: <b>${toJalali(issueDateISO)}</b></div>
      </div>
    </div>

    <div class="inv-sec">
      <div class="inv-sec-title">اطلاعات مشتری</div>
      <div class="inv-grid">
        <div><span class="k">نام:</span> ${customer.name}</div>
        <div><span class="k">تلفن:</span> ${toFaDigits(customer.phone)}</div>
        <div style="grid-column:1/-1"><span class="k">آدرس:</span> ${customer.address}</div>
      </div>
    </div>

    <div class="inv-sec">
      <div class="inv-sec-title">شرح خدمات و دستگاه</div>
      <div class="inv-grid">
        <div><span class="k">دستگاه:</span> ${device ? specialtyLabel(device.type) + (device.brand ? ' — ' + device.brand : '') + (device.model ? ' ' + device.model : '') : '—'}</div>
        <div><span class="k">نوع کار:</span> ${serviceTypeLabel(service.service_type)}</div>
        <div style="grid-column:1/-1"><span class="k">تاریخ سرویس:</span> ${toJalali(service.service_date)}</div>
        ${service.description ? `<div style="grid-column:1/-1"><span class="k">توضیحات:</span> ${service.description}</div>` : ''}
      </div>
    </div>

    ${
      partsRows
        ? `<div class="inv-sec">
      <div class="inv-sec-title">قطعات مصرفی</div>
      <table class="inv-table">
        <thead><tr><th>نام قطعه</th><th style="text-align:center">تعداد</th><th style="text-align:left">قیمت واحد</th><th style="text-align:left">جمع</th></tr></thead>
        <tbody>${partsRows}</tbody>
      </table>
    </div>`
        : ''
    }

    <div class="inv-total">
      <div class="inv-sum">
        <div><span>دستمزد</span><b>${money(service.labor_cost)} تومان</b></div>
        <div><span>هزینه ایاب و ذهاب</span><b>${money(service.travel_cost)} تومان</b></div>
        <div><span>جمع قطعات</span><b>${money(service.parts_cost)} تومان</b></div>
        <div class="grand"><span>جمع کل</span><b>${money(service.total_amount)} تومان</b></div>
        <div class="pay-status"><span>وضعیت پرداخت</span><b>${service.payment_status === 'paid' ? 'پرداخت‌شده' : 'نسیه (پرداخت‌نشده)'}</b></div>
      </div>
    </div>

    ${footer ? `<div class="inv-footer">${footer}</div>` : ''}
    ${watermark ? `<div class="inv-wm">ساخته شده با اپلیکیشن سرویس‌یار — دانلود از کافه‌بازار</div>` : ''}
  </div>
  <style>
    .inv { width: 760px; background: #fff; color: #1E293B; font-family: Vazirmatn, sans-serif; padding: 34px 38px; box-sizing: border-box; direction: rtl; }
    .inv-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #2563EB; padding-bottom: 16px; margin-bottom: 18px; gap: 16px; }
    .inv-brand { display: flex; gap: 12px; align-items: center; }
    .inv-logo { width: 64px; height: 64px; object-fit: contain; border-radius: 12px; }
    .inv-biz { font-size: 21px; font-weight: 700; color: #1E40AF; }
    .inv-sub { font-size: 12.5px; color: #64748B; margin-top: 3px; }
    .inv-meta { text-align: left; font-size: 13px; line-height: 1.9; color: #334155; }
    .inv-title { font-size: 18px; font-weight: 700; color: #2563EB; margin-bottom: 4px; }
    .inv-sec { margin-bottom: 16px; }
    .inv-sec-title { font-size: 14px; font-weight: 700; color: #1E40AF; background: #EFF6FF; padding: 7px 12px; border-radius: 8px; margin-bottom: 9px; }
    .inv-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 18px; font-size: 13.5px; padding: 0 4px; line-height: 1.8; }
    .k { color: #64748B; }
    .inv-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .inv-table th { background: #F1F5F9; padding: 8px 10px; text-align: right; font-weight: 600; color: #334155; border: 1px solid #E2E8F0; }
    .inv-table td { padding: 8px 10px; border: 1px solid #E2E8F0; }
    .inv-total { display: flex; justify-content: flex-start; margin-top: 14px; }
    .inv-sum { width: 320px; font-size: 13.5px; }
    .inv-sum > div { display: flex; justify-content: space-between; padding: 7px 12px; border-bottom: 1px dashed #E2E8F0; }
    .inv-sum .grand { background: #2563EB; color: #fff; border-radius: 10px; margin-top: 8px; font-size: 15.5px; font-weight: 700; border: none; padding: 11px 12px; }
    .inv-sum .pay-status { color: #475569; }
    .inv-footer { margin-top: 22px; padding-top: 12px; border-top: 2px solid #E2E8F0; font-size: 12.5px; color: #475569; text-align: center; }
    .inv-wm { margin-top: 8px; font-size: 11.5px; color: #94A3B8; text-align: center; }
  </style>`;
}

// متن خلاصه فاکتور برای ارسال با پیامک / واتساپ / بله
export function buildInvoiceText(opts: {
  invoiceNumber: string;
  issueDateISO: string;
  user: User;
  customer: Customer;
  device?: Device;
  service: Service;
}): string {
  const { invoiceNumber, issueDateISO, user, customer, device, service } = opts;
  const lines: string[] = [];
  lines.push(`فاکتور خدمات ${user.business_name || user.full_name || 'سرویس‌کار'}`);
  lines.push(`شماره: ${toFaDigits(invoiceNumber)}`);
  lines.push(`تاریخ: ${toJalali(issueDateISO)}`);
  lines.push(`مشتری: ${customer.name}`);
  if (device) {
    lines.push(`دستگاه: ${specialtyLabel(device.type)}${device.brand ? ' — ' + device.brand : ''}${device.model ? ' ' + device.model : ''}`);
  }
  lines.push(`نوع کار: ${serviceTypeLabel(service.service_type)}`);
  if (service.description) lines.push(`شرح: ${service.description}`);
  for (const p of service.parts || []) {
    lines.push(`- ${p.part_name} × ${toFaDigits(p.quantity)}: ${money(p.total_price)} تومان`);
  }
  lines.push(`دستمزد: ${money(service.labor_cost)} تومان`);
  if (service.travel_cost) lines.push(`ایاب و ذهاب: ${money(service.travel_cost)} تومان`);
  lines.push(`جمع کل: ${money(service.total_amount)} تومان`);
  lines.push(`وضعیت: ${service.payment_status === 'paid' ? 'پرداخت‌شده' : 'نسیه (پرداخت‌نشده)'}`);
  if (user.business_phone || user.phone) lines.push(`تماس: ${toFaDigits(user.business_phone || user.phone)}`);
  return lines.join('\n');
}

// رندر HTML به تصویر و ساخت PDF و برگرداندن Blob + DataURL
export async function renderInvoicePDF(html: string): Promise<{ blob: Blob; dataUrl: string; blobUrl: string }> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.background = '#fff';
  host.innerHTML = html;
  document.body.appendChild(host);

  // اطمینان از لود فونت
  try {
    await (document as any).fonts?.ready;
  } catch {}

  const el = host.querySelector('.inv') as HTMLElement;
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 8;
  const imgW = pageW - margin * 2;
  const imgH = (canvas.height * imgW) / canvas.width;
  let heightLeft = imgH;
  let position = margin;
  pdf.addImage(imgData, 'PNG', margin, position, imgW, imgH);
  heightLeft -= 297 - margin * 2;
  while (heightLeft > 0) {
    pdf.addPage();
    position = heightLeft - imgH + margin;
    pdf.addImage(imgData, 'PNG', margin, position, imgW, imgH);
    heightLeft -= 297 - margin * 2;
  }
  document.body.removeChild(host);

  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  return { blob, dataUrl: pdf.output('datauristring'), blobUrl };
}

export async function shareOrDownloadPDF(blob: Blob, filename: string, title: string, text: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'application/pdf' });
  const nav: any = navigator;
  if (nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title, text });
      return 'shared';
    } catch (e: any) {
      if (e?.name === 'AbortError') return 'shared';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}
