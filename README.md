# سرویس‌یار (Servicyar)

**سرویس‌یار** یک اپلیکیشن آفلاین و فارسی‌زبان برای مدیریت مشتریان، سرویس‌ها، فاکتورها، یادآوری‌ها و مالی سرویس‌کاران است. اپ ابتدا به‌صورت وب ساخته شده و سپس با Capacitor به APK اندروید (برای کافه‌بازار) تبدیل می‌شود.

## ویژگی‌های اصلی

- **مدیریت مشتریان**: ثبت مشتری، دستگاه‌ها، تخصص‌ها، تاریخچه سرویس‌ها.
- **انواع دستگاه**: کولر گازی، تصفیه آب، آسانسور، موتورخانه، پکیج + تخصص‌های دلخواه کاربر.
- **انواع سرویس**: سرویس دوره‌ای، تعمیر، نصب، عیب‌یابی، گارانتی + انواع دلخواه کاربر.
- **ثبت سرویس**: فرم سرویس با انتخاب مشتری، دستگاه، نوع سرویس، تاریخ (شمسی در UI، میلادی در ذخیره)، هزینه، یادداشت.
- **فاکتور**: تولید فاکتور PDF با html2canvas + jsPDF، ذخیره، چاپ، اشتراک‌گذاری متنی (SMS/WhatsApp/Bale/سایر).
- **اشتراک‌گذاری**: دکمه اشتراک‌گذاری به‌جای WhatsApp، با گزینه‌های WhatsApp، SMS، Bale و «سایر» (Web Share API یا کپی).
- **نوبت سرویس**: ثبت نوبت برای مشتری/دستگاه با تاریخ و ساعت؛ با ثبت سرویس از روی نوبت، نوبت «انجام‌شده» می‌شود.
- **یادآوری‌ها**: یادآوری سرویس دوره‌ای بر اساس تاریخ.
- **مالی**: درآمد، هزینه، سود، لیست تراکنش‌ها.
- **RTL کامل**: رابط فارسی، فونت Vazirmatn، تاریخ شمسی در UI.
- **آفلاین**: ذخیره در localStorage، بدون نیاز به اینترنت برای عملکرد اصلی.
- **رایگان/طلایی**: نسخه رایگان تا ۵ مشتری؛ اشتراک طلایی (ماهانه/۶ ماهه/سالانه) از طریق کافه‌بازار (Poolakey)؛ آزمایش ۷ روزه طلایی اختیاری (بدون شروع خودکار).
- **بازیابی خرید**: «بازیابی خرید قبلی» برای بازگرداندن اشتراک.

## پکیج‌ها و تکنولوژی

- React 18 + Vite + TypeScript
- React Router (HashRouter)
- jalaali-js (تبدیل تاریخ)
- html2canvas + jsPDF (فاکتور PDF)
- Capacitor 6 (Android)
- Poolakey 2.3.0 (پرداخت درون‌برنامه‌ای کافه‌بازار)

## اجرای وب (توسعه)

```bash
npm install
npm run dev
```

سپس مرورگر: `http://127.0.0.1:5173`

## ساخت وب

```bash
npm run build
```

خروجی در پوشه `dist/`.

## ساخت APK اندروید (release)

1. SDK اندروید را در `.android-sdk` قرار دهید (یا از مسیرهای redirector.gvt1.com دانلود کنید).
2. نصب وابستگی‌ها و همگام‌سازی:

```bash
npm install
npx cap sync android
```

3. رفع مشکل دسترسی به google() (در صورت نیاز):

```bash
sed -i "s#google()#maven { url 'https://redirector.gvt1.com/edgedl/android/maven2/' }#g" \
  android/capacitor-cordova-android-plugins/build.gradle \
  node_modules/@capacitor/android/capacitor/build.gradle
```

4. ساخت release:

```bash
cd android
export JAVA_HOME="/c/Program Files/Eclipse Adoptium/jdk-17.0.21.10002-hotspot"
export ANDROID_HOME="$(cd .. && pwd -W)/.android-sdk"
./gradlew.bat assembleRelease --no-daemon
```

5. APK خروجی: `android/app/build/outputs/apk/release/app-release.apk`

## امضای release

کلید release در `servicyar-release.keystore` (alias: `servicyar`) نگهداری می‌شود. اطلاعات در `android/keystore.properties`:

```
storeFile=../../servicyar-release.keystore
storePassword=Servicyar@2026
keyAlias=servicyar
keyPassword=Servicyar@2026
```

> این فایل‌ها را در مخزن عمومی قرار ندهید.

## کافه‌بازار

- appId: `app.servicyar.ir`
- SKUها: `servicyar_monthly`, `servicyar_6month`, `servicyar_yearly`
- کلید عمومی RSA در کد (`src/lib/bazaar.ts`) قرار دارد؛ کاربر نیازی به وارد کردن آن ندارد.
- پرداخت توسط پلاگین `BazaarBillingPlugin` (Poolakey) انجام می‌شود.

## آیکون

- آیکون اپ: ترکیب دفترچه یادداشت و آچار، پس‌زمینه آبی.
- فایل ۵۱۲×۵۱۲ برای بارگذاری در بازار: `icon-512.png`
- تولید آیکون‌ها: `node scripts/gen-icons.mjs`

## ساختار پروژه

```
src/
  pages/        صفحات اصلی
  components/   کامپوننت‌های مشترک (ShareSheet, AppointmentForm)
  lib/          db, types, invoice, bazaar
  state/        AppProvider
  styles.css
android/        پروژه Capacitor Android
scripts/        اسکریپت‌های کمکی (تولید آیکون)
```

## نکات

- نسخه وب (PWA/وب) فقط حالت دموی پرداخت دارد؛ پرداخت واقعی فقط در APK.
- داده‌ها در localStorage ذخیره می‌شوند (آفلاین).
- برای تست پرداخت واقعی، اپ باید در پنل کافه‌بازار ثبت و SKUها فعال باشند.
