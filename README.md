# 📚 Akashic Comics

**Android-only comic reader app** with vertical webtoon scroll, multi-source aggregation, push notifications, and local-first privacy.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 📖 **Vertical Webtoon Reader** | Full chapter preload, smooth scroll, tap-to-toggle controls, chapter navigation |
| 🌏 **Multi-Source** | Komikku (Indonesian) + MangaDex (Global/English) with smart deduplication |
| 🔔 **Push Notifications** | Expo Push + BackgroundFetch — get alerted when followed series release new chapters |
| 🔖 **Bookmarks & History** | Per-comic position (chapter + scroll %), unlimited reading history (capped at 1000) |
| ❤️ **Library / Follow** | Follow series, quick "Continue Reading" carousel, unfollow anytime |
| 🔍 **Search & Discovery** | Debounced search, Popular/Latest tabs, genre filtering |
| 📱 **Android Optimized** | NativeTabs bottom nav, predictive back disabled, edge-to-edge |

---

## 🏗 Architecture

```
src/
├── api/           # Komikku & MangaDex clients, unified with deduplication
├── components/    # ComicCard, VerticalReader, themed UI
├── constants/     # Theme, spacing, colors
├── hooks/         # useComics, useStorage, useNotifications
├── screens/       # Home, Search, Library, History, ComicDetail, Reader
├── storage/       # MMKV (fast) + AsyncStorage (large data)
├── types/         # Complete domain types (Comic, Chapter, Bookmark, etc.)
└── app/           # Expo Router routes (file-based)
```

**Stack**: Expo SDK 58 · React Native 0.88 · Expo Router · TypeScript · MMKV · expo-image

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Expo CLI: `npm i -g expo-cli`
- EAS CLI: `npm i -g eas-cli`
- Android device/emulator (or EAS cloud build)

### Local Development
```bash
# Install dependencies
npm install

# Start dev server
npx expo start

# Run on Android (requires Android Studio + SDK)
npx expo run:android
```

### Cloud Build (Recommended)
```bash
# Login to Expo
npx eas-cli@latest login

# Build development APK
npx eas-cli@latest build --platform android --profile development

# Build production AAB
npx eas-cli@latest build --platform android --profile production
```

---

## 📦 Project Structure

```
akashic-comics/
├── app.json              # Expo config (permissions, plugins, newArchEnabled)
├── eas.json              # EAS build profiles
├── package.json
├── GLOSSARY.md           # Domain terminology
├── assets/               # Icons, splash, sounds
└── src/
    ├── api/
    │   ├── client.ts     # Unified API client with deduplication
    │   └── sources.ts    # Source configs & TypeScript interfaces
    ├── components/
    │   ├── reader/VerticalReader.tsx   # Core reading experience
    │   └── ui/ComicCard.tsx            # Grid/list/featured variants
    ├── hooks/
    │   ├── useComics.ts                # Home, search, detail, chapters
    │   ├── useStorage.ts               # Bookmarks, history, follows
    │   └── useNotifications.ts         # Push + background fetch
    ├── screens/                        # All 6 screens
    ├── storage/index.ts                # MMKV + AsyncStorage wrapper
    └── types/index.ts                  # Core interfaces
```

---

## 🔧 Configuration

### Push Notifications
1. Create Expo project: `npx expo login` → link project
2. Replace `'your-expo-project-id'` in `src/hooks/useNotifications.ts:12`
3. Rebuild: `eas build --platform android`

### Source Priority (Deduplication)
| Source | Priority | Region |
|--------|----------|--------|
| MangaDex | 100 | Global (English) |
| Komikku | 90 | Indonesia |
| Komikindo | 85 | Indonesia |

Higher priority = preferred cover/chapters when merging duplicates.

---

## 📱 Android Permissions

```json
[
  "RECEIVE_BOOT_COMPLETED",
  "VIBRATE",
  "WAKE_LOCK",
  "USE_EXACT_ALARM",
  "SCHEDULE_EXACT_ALARM"
]
```
Required for BackgroundFetch (15min minimum interval) and push notifications.

---

## 🌿 Branching Strategy

| Branch | Purpose |
|--------|---------|
| `main` | Production-ready, tagged releases only |
| `development` | Active development, PR target |

**Rule**: All changes via PR to `development` → PR to `main` for releases.

---

## 📄 License

MIT License — see [LICENSE](LICENSE)

---

## 🙏 Acknowledgments

- **Komikku API** — Indonesian comic data
- **MangaDex API** — Global manga database
- **Expo** — Universal React Native framework
- **MMKV** — High-performance key-value storage

---

<p align="center">
  Made with ❤️ for comic readers everywhere
</p>