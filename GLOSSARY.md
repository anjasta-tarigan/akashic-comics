# Akashic Comics - Domain Glossary

## Core Concepts

**Comic** (also *Series*, *Title*)
: A manga/manhwa/manhua series with metadata (title, author, cover, description, genres, status, type). Identified by a unique `comicId` within a source.

**Source** (also *Provider*, *Site*)
: A comic hosting website or API (e.g., Komikindo, Komiku, MangaDex). Each source has its own ID scheme and HTML/API structure.

**Chapter**
: A single installment of a comic, containing ordered page images. Identified by `chapterId` within a source. Has number, title, volume, language, publish date.

**Page** (also *Image*, *Panel*)
: A single image within a chapter. Has URL, width, height, page number (1-indexed).

**Reading Session**
: A user's continuous reading of one chapter. Tracks: comicId, chapterId, current page index, scroll position (%), timestamp.

**Bookmark**
: A saved reading position for a comic. Stores: comicId, chapterId, pageIndex, scrollPercent, updatedAt. One per comic.

**Reading History**
: Chronological log of reading sessions. Stores: comicId, chapterId, pageIndex, scrollPercent, readAt. Append-only, unlimited retention.

**Followed Series** (also *Subscription*, *Library Entry*)
: A comic the user tracks for new chapter notifications. Stores: comicId, sourceId, followedAt, lastNotifiedChapterId.

---

## Data Flow Terms

**Deduplication Key**
: Normalized tuple `(normalizedTitle, normalizedAuthor)` used to merge comics across sources. Prefers the source with the most recent chapter update.

**Canonical Comic**
: The merged representation of a comic across all sources. Contains aggregated chapter list with source attribution per chapter.

**Source Chapter**
: A chapter from a specific source. Multiple source chapters can map to one canonical chapter number.

---

## Notification Terms

**Push Token**
: Expo push token for this device. Stored locally, sent to Expo push service when scheduling notifications.

**Notification Job**
: Background task (via `expo-background-fetch`) that runs periodically, checks followed series for new chapters, triggers local notifications.

**Chapter Delta**
: Difference between locally known latest chapter and remotely available latest chapter for a followed series.

---

## Technical Terms

**Expo Router**
: File-based routing for React Native. Routes live in `src/app/`.

**MMKV / AsyncStorage**
: Local persistence. MMKV for high-frequency small writes (reading position), AsyncStorage for larger blobs.

**Vertical Reader**
: Full-chapter preload, single-column vertical scroll. Images load all at once on chapter open.

**Image Proxy**
: Optional middleware to rewrite image URLs (bypass hotlink protection, convert to WebP, add referrer headers).