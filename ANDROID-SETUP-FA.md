# ساخت نسخه اندروید BLOCK WORLD

پروژه با Capacitor بسته‌بندی می‌شود و کد بازی در ریشه مخزن و پوشه‌های `game` و `ui` قرار دارد.

## ساخت APK از GitHub

1. وارد زبانه **Actions** مخزن شوید.
2. اجرای موفق **Build BLOCK WORLD Android APK** را باز کنید.
3. از بخش **Artifacts** فایل `BLOCK-WORLD-Android-APK` را دریافت و از ZIP خارج کنید.
4. فایل `app-debug.apk` را روی گوشی نصب کنید.

## ساخت محلی

پیش‌نیازها: Node.js 22، Java 21، Android SDK و Android Studio.

```bash
npm ci
npm run typecheck
npm run mobile:add-android
npm run mobile:sync
npm run mobile:android
```

برای ساخت APK آزمایشی در Android Studio از **Build > Build Bundle(s) / APK(s) > Build APK(s)** استفاده کنید.

## نکته‌های آزمایش

- جهت نمایش نسخه موبایل در فرایند GitHub Actions روی افقی تنظیم می‌شود.
- کنترل‌های لمسی در `App.tsx` و رابط کاربری در `ui/Hud.tsx` و `ui/Inventory.tsx` قرار دارند.
- پس از هر تغییر، بازی را روی گوشی واقعی از نظر حرکت، پرش، شکستن و گذاشتن بلوک، کوله‌پشتی و ذخیره جهان بررسی کنید.
