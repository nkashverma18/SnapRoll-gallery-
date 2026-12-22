# Snap Gallery

Local-first photo gallery web application built with React, Vite, Tailwind CSS, and Motion.

## Run Locally

```bash
npm install
npm run dev
```

## Build for Production

```bash
npm run build
```

The production build outputs to `dist/` with relative asset paths (`base: './'`), so it works cleanly on:

- **GitHub Pages** (upload `dist/` or deploy with GitHub Actions)
- **APK Builders** (WebIntoApp, Website2APK, PWABuilder, Cordova, Capacitor)
- **Any static host** (Vercel, Netlify, Cloudflare Pages)

## Build an Android APK with Capacitor

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npm run build
npx cap copy android
npx cap open android
```
