# آماده‌سازی نسخه اندروید BLOCK WORLD

این پروژه برای بسته‌بندی با Capacitor آماده شده است؛ هنوز APK ساخته نشده است.

## پیش‌نیازها روی کامپیوتر
- Node.js نسخه LTS
- Android Studio و Android SDK
- اتصال اینترنت برای دریافت وابستگی‌ها

## دستورها (در پوشه‌ای که package.json قرار دارد)

```bash
npm install
npm run mobile:add-android
npm run mobile:sync
npm run mobile:android
```

در Android Studio پروژه Android باز می‌شود. برای ساخت APK آزمایشی از منوی **Build > Build Bundle(s) / APK(s) > Build APK(s)** استفاده کنید.

## نکته‌های مهم
- کنترل‌های لمسی اولیه در `src/App.tsx` وجود دارند؛ باید روی گوشی واقعی آزمایش شوند.
- برای افقی‌کردن اجباری صفحه، بعد از ساخته‌شدن پوشه `android`، در فایل `android/app/src/main/AndroidManifest.xml` ویژگی `android:screenOrientation="landscape"` را به تگ Activity اصلی اضافه کنید.
- قبل از انتشار عمومی، عملکرد لمس، ذخیره بازی، چیدمان منو و اندازه صفحه را آزمایش کنید.
