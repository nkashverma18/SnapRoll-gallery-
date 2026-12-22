# Snap Gallery — Native Android (Kotlin + Jetpack Compose)

A real native Android gallery project using `AndroidManifest.xml`, Kotlin, Jetpack Compose, Material 3, `MediaStore`, and Coil.

## Permissions (Native Android)

- `READ_MEDIA_IMAGES` (Android 13+)
- `READ_MEDIA_VISUAL_USER_SELECTED` (Android 14+)
- `READ_EXTERNAL_STORAGE` (Android 12 and below)

Once granted, the permission screen disappears permanently and all device photos and albums load automatically via `MediaStore` with lazy thumbnail decoding (Coil).

## Features

- Clean modern gallery layout with soft lavender-pearl light theme and dark obsidian theme
- Frosted slideable folder capsule switcher and date-grouped photo sections
- Pinch-to-zoom dynamic grid density (`1` to `5` columns, persisted in `SharedPreferences`)
- Grid / List view switcher and live search
- Hold-to-focus origin zoom overlay with light `4.dp` blur, free 360° circular spring dragging (never closes during drag), and native **Move** / **Delete** / **View** controls
- Slideable floating bottom hotbar (`Images`, `Orbit`, `Folders`, `Settings`)
- Continuous circular Orbit showcase powered by device photos
- Persistent Animation Settings (master toggle, glass, magnetic, spring drag, orbit, intensity, low-performance mode)

## Build APK in Android Studio

1. Extract this ZIP.
2. Open the folder in **Android Studio** (Koala / Ladybug or newer).
3. Wait for Gradle Sync to finish, then click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Build APK Automatically on GitHub Actions

Push this folder to a GitHub repository on branch `main`. The included `.github/workflows/build-apk.yml` workflow builds `app-debug.apk` automatically and uploads it under **Actions → Artifacts → `snap-gallery-debug-apk`**.
