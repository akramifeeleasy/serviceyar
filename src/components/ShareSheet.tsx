import { useApp } from '../state/AppProvider';
import { toEnDigits } from '../lib/jalali';
import { Modal } from './ui';

// پنجره اشتراک‌گذاری متن با واتساپ، پیامک، بله و سایر اپ‌ها
export default function ShareSheet({
  title = 'اشتراک‌گذاری',
  phone,
  text,
  onClose,
  onShared,
}: {
  title?: string;
  phone?: string;
  text: string;
  onClose: () => void;
  onShared?: (via: 'whatsapp' | 'sms' | 'bale' | 'share') => void;
}) {
  const { toast } = useApp();
  const cleanPhone = phone ? toEnDigits(phone).replace(/[^0-9]/g, '') : '';
  const intlPhone = cleanPhone ? cleanPhone.replace(/^0/, '98') : '';
  const enc = encodeURIComponent(text);

  const open = (url: string, via: 'whatsapp' | 'sms' | 'bale' | 'share') => {
    onShared?.(via);
    onClose();
    window.location.href = url;
  };

  const whatsapp = () => {
    const url = intlPhone ? `https://wa.me/${intlPhone}?text=${enc}` : `https://wa.me/?text=${enc}`;
    open(url, 'whatsapp');
  };

  const sms = () => {
    const url = `sms:${cleanPhone}?body=${enc}`;
    open(url, 'sms');
  };

  const bale = () => {
    // بله: با شماره، گفتگوی مستقیم باز می‌شود؛ بدون شماره، صفحه اشتراک‌گذاری بله
    const url = cleanPhone ? `https://ble.ir/${cleanPhone}` : `https://ble.ir/share?text=${enc}`;
    open(url, 'bale');
  };

  const other = async () => {
    const nav: any = navigator;
    if (nav.share) {
      try {
        await nav.share({ title, text });
        onShared?.('share');
        onClose();
        return;
      } catch (e: any) {
        if (e?.name === 'AbortError') {
          onClose();
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('متن کپی شد؛ در هر اپلیکیشنی می‌توانید بچسبانید', 'success');
    } catch {
      toast('امکان اشتراک‌گذاری در این دستگاه نیست', 'error');
    }
    onShared?.('share');
    onClose();
  };

  return (
    <Modal title={title} onClose={onClose}>
      <div className="share-grid">
        <button className="share-opt" onClick={whatsapp}>
          <span className="share-ico" style={{ background: '#25D366' }}>💬</span>
          واتساپ
        </button>
        <button className="share-opt" onClick={sms}>
          <span className="share-ico" style={{ background: '#2563EB' }}>✉️</span>
          پیامک
        </button>
        <button className="share-opt" onClick={bale}>
          <span className="share-ico" style={{ background: '#0EA5E9' }}>📨</span>
          بله
        </button>
        <button className="share-opt" onClick={other}>
          <span className="share-ico" style={{ background: '#64748B' }}>📤</span>
          سایر
        </button>
      </div>
      <div className="share-preview">{text}</div>
      <button className="btn btn-ghost btn-block mt-8" onClick={onClose}>
        انصراف
      </button>
    </Modal>
  );
}
