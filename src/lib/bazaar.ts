// پل ارتباطی با پلاگین بومی پرداخت کافه‌بازار (Poolakey) داخل APK
import { PlanType } from './types';

export const BAZAAR_SKUS: Record<Exclude<PlanType, 'free'>, string> = {
  monthly: 'servicyar_monthly',
  '6month': 'servicyar_6month',
  yearly: 'servicyar_yearly',
};

export const BAZAAR_PLAN_MONTHS: Record<Exclude<PlanType, 'free'>, number> = {
  monthly: 1,
  '6month': 6,
  yearly: 12,
};

export interface PurchaseResult {
  orderId: string;
  purchaseToken: string;
  payload: string;
  packageName: string;
  productId: string;
  purchaseTime: number;
  purchaseState: string;
  dataSignature: string;
  originalJson: string;
}

function getPlugin(): any | null {
  const cap = (window as any).Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  const p = cap.Plugins?.BazaarBilling;
  return p || null;
}

export function isBazaarAvailable(): boolean {
  return !!getPlugin();
}

export async function bazaarPurchase(sku: string, payload: string, rsaKey: string, subscription = false): Promise<PurchaseResult> {
  const p = getPlugin();
  if (!p) throw new Error('پرداخت کافه‌بازار فقط در نسخه اندروید فعال است');
  return await p.purchase({ sku, payload, rsaKey, subscription });
}

export async function bazaarQueryPurchases(rsaKey: string, subscription = false): Promise<PurchaseResult[]> {
  const p = getPlugin();
  if (!p) return [];
  const res = await p.queryPurchases({ rsaKey, subscription });
  return res?.items || [];
}

export async function bazaarConsume(token: string): Promise<void> {
  const p = getPlugin();
  if (!p) return;
  try {
    await p.consume({ token });
  } catch {
    // مصرف اختیاری است؛ اگر شکست خورد، خرید همچنان معتبر می‌ماند
  }
}

export async function bazaarDisconnect(): Promise<void> {
  const p = getPlugin();
  if (!p) return;
  try {
    await p.disconnect();
  } catch {}
}

export function planFromSku(sku: string): Exclude<PlanType, 'free'> | null {
  const found = (Object.keys(BAZAAR_SKUS) as (keyof typeof BAZAAR_SKUS)[]).find((k) => BAZAAR_SKUS[k] === sku);
  return found || null;
}

// کلید عمومی (RSA) پنل کافه‌بازار برای بررسی صحت خرید — داخل اپ ثابت است و کاربر نیازی به وارد کردن آن ندارد
export const BAZAAR_RSA_PUBLIC_KEY =
  'MIHNMA0GCSqGSIb3DQEBAQUAA4G7ADCBtwKBrwCY77Zb3+5ebxtEOVtGct3zU+mWBlTeH4axXjiLPomFhP5iw9aRf2p4rByAMv0rOji89pVFC9WrN8PuGPBBJZ4lfPPdu1+p/fOgwTm+Vbgu6rBNz1ArqREKYdYv+Y3Xk0+K5EL4ZzUWrjTJhPlAteKP4uznl5LYHp3qURqPdPCSKPEZk8+ACwHM/ICSjOxz5k5aw1M3yeki8M8qtGf6tSrCqNWCWtKl/Xk5UcWaFTcCAwEAAQ==';

export function getBazaarRsaKeyFromSettings(raw?: string): string {
  const envKey = (import.meta as any).env?.VITE_BAZAAR_RSA_KEY || '';
  return (raw && raw.trim()) || envKey || BAZAAR_RSA_PUBLIC_KEY;
}
