// Local storage layer using MMKV (fast, synchronous) and AsyncStorage (larger data)

import { createMMKV } from 'react-native-mmkv';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bookmark, ReadingHistoryEntry, FollowedSeries, Comic } from '@/types';

// MMKV instance for high-frequency small writes (reading position, preferences)
const mmkv = createMMKV({
  id: 'akashic-comics',
  encryptionKey: 'akashic-comics-secure-key-2024',
});

// Storage keys
const KEYS = {
  // MMKV keys (fast access)
  LAST_READ_COMIC: 'last_read_comic',
  READER_SETTINGS: 'reader_settings',
  PUSH_TOKEN: 'expo_push_token',
  NOTIFICATION_SETTINGS: 'notification_settings',
  LAST_BACKGROUND_CHECK: 'last_background_check',
  
  // AsyncStorage keys (larger data)
  BOOKMARKS: 'bookmarks',
  READING_HISTORY: 'reading_history',
  FOLLOWED_SERIES: 'followed_series',
  CACHED_COMICS: 'cached_comics',
  CACHED_GENRES: 'cached_genres',
} as const;

// ---- Reader Settings ----
export interface ReaderSettings {
  readingDirection: 'vertical' | 'horizontal';
  preloadAllImages: boolean;
  showPageNumbers: boolean;
  doubleTapToZoom: boolean;
  backgroundColor: string;
  fitWidth: boolean;
}

const DEFAULT_READER_SETTINGS: ReaderSettings = {
  readingDirection: 'vertical',
  preloadAllImages: true,
  showPageNumbers: true,
  doubleTapToZoom: true,
  backgroundColor: '#000000',
  fitWidth: true,
};

export function getReaderSettings(): ReaderSettings {
  const stored = mmkv.getString(KEYS.READER_SETTINGS);
  if (stored) {
    try {
      return { ...DEFAULT_READER_SETTINGS, ...JSON.parse(stored) };
    } catch {
      return DEFAULT_READER_SETTINGS;
    }
  }
  return DEFAULT_READER_SETTINGS;
}

export function setReaderSettings(settings: Partial<ReaderSettings>): void {
  const current = getReaderSettings();
  mmkv.set(KEYS.READER_SETTINGS, JSON.stringify({ ...current, ...settings }));
}

// ---- Bookmarks ----
export async function getBookmarks(): Promise<Bookmark[]> {
  try {
    const stored = await AsyncStorage.getItem(KEYS.BOOKMARKS);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export async function getBookmark(canonicalId: string): Promise<Bookmark | null> {
  const bookmarks = await getBookmarks();
  return bookmarks.find(b => b.canonicalId === canonicalId) || null;
}

export async function setBookmark(bookmark: Bookmark): Promise<void> {
  const bookmarks = await getBookmarks();
  const index = bookmarks.findIndex(b => b.canonicalId === bookmark.canonicalId);
  if (index >= 0) {
    bookmarks[index] = bookmark;
  } else {
    bookmarks.unshift(bookmark);
  }
  await AsyncStorage.setItem(KEYS.BOOKMARKS, JSON.stringify(bookmarks));
}

export async function removeBookmark(canonicalId: string): Promise<void> {
  const bookmarks = await getBookmarks();
  const filtered = bookmarks.filter(b => b.canonicalId !== canonicalId);
  await AsyncStorage.setItem(KEYS.BOOKMARKS, JSON.stringify(filtered));
}

// ---- Reading History ----
export async function getReadingHistory(limit?: number): Promise<ReadingHistoryEntry[]> {
  try {
    const stored = await AsyncStorage.getItem(KEYS.READING_HISTORY);
    const history = stored ? JSON.parse(stored) : [];
    return limit ? history.slice(0, limit) : history;
  } catch {
    return [];
  }
}

export async function addReadingHistory(entry: ReadingHistoryEntry): Promise<void> {
  const history = await getReadingHistory();
  // Remove duplicate entries for same comic+chapter+page (keep latest)
  const filtered = history.filter(h => 
    !(h.canonicalId === entry.canonicalId && h.chapterId === entry.chapterId && h.pageIndex === entry.pageIndex)
  );
  filtered.unshift(entry);
  // Keep unlimited but cap at reasonable size for performance (e.g., 1000 entries)
  const capped = filtered.slice(0, 1000);
  await AsyncStorage.setItem(KEYS.READING_HISTORY, JSON.stringify(capped));
}

export async function clearReadingHistory(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.READING_HISTORY);
}

export async function removeFromHistory(canonicalId: string): Promise<void> {
  const history = await getReadingHistory();
  const filtered = history.filter(h => h.canonicalId !== canonicalId);
  await AsyncStorage.setItem(KEYS.READING_HISTORY, JSON.stringify(filtered));
}

// ---- Followed Series ----
export async function getFollowedSeries(): Promise<FollowedSeries[]> {
  try {
    const stored = await AsyncStorage.getItem(KEYS.FOLLOWED_SERIES);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export async function followSeries(series: FollowedSeries): Promise<void> {
  const followed = await getFollowedSeries();
  const index = followed.findIndex(s => s.canonicalId === series.canonicalId);
  if (index >= 0) {
    followed[index] = series;
  } else {
    followed.unshift(series);
  }
  await AsyncStorage.setItem(KEYS.FOLLOWED_SERIES, JSON.stringify(followed));
}

export async function unfollowSeries(canonicalId: string): Promise<void> {
  const followed = await getFollowedSeries();
  const filtered = followed.filter(s => s.canonicalId !== canonicalId);
  await AsyncStorage.setItem(KEYS.FOLLOWED_SERIES, JSON.stringify(filtered));
}

export async function updateFollowedSeries(canonicalId: string, updates: Partial<FollowedSeries>): Promise<void> {
  const followed = await getFollowedSeries();
  const index = followed.findIndex(s => s.canonicalId === canonicalId);
  if (index >= 0) {
    followed[index] = { ...followed[index], ...updates };
    await AsyncStorage.setItem(KEYS.FOLLOWED_SERIES, JSON.stringify(followed));
  }
}

export async function isFollowing(canonicalId: string): Promise<boolean> {
  const followed = await getFollowedSeries();
  return followed.some(s => s.canonicalId === canonicalId);
}

// ---- Cached Comics (for offline browsing) ----
export async function getCachedComics(): Promise<Comic[]> {
  try {
    const stored = await AsyncStorage.getItem(KEYS.CACHED_COMICS);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export async function setCachedComics(comics: Comic[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.CACHED_COMICS, JSON.stringify(comics));
}

// ---- Cached Genres ----
export async function getCachedGenres(): Promise<string[]> {
  try {
    const stored = await AsyncStorage.getItem(KEYS.CACHED_GENRES);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export async function setCachedGenres(genres: string[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.CACHED_GENRES, JSON.stringify(genres));
}

// ---- Push Token ----
export function getPushToken(): string | null {
  return mmkv.getString(KEYS.PUSH_TOKEN) || null;
}

export function setPushToken(token: string): void {
  mmkv.set(KEYS.PUSH_TOKEN, token);
}

// ---- Notification Settings ----
export interface NotificationSettings {
  enabled: boolean;
  newChapters: boolean;
  readingReminders: boolean;
  reminderTime?: string; // HH:MM format
}

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  newChapters: true,
  readingReminders: false,
};

export function getNotificationSettings(): NotificationSettings {
  const stored = mmkv.getString(KEYS.NOTIFICATION_SETTINGS);
  if (stored) {
    try {
      return { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(stored) };
    } catch {
      return DEFAULT_NOTIFICATION_SETTINGS;
    }
  }
  return DEFAULT_NOTIFICATION_SETTINGS;
}

export function setNotificationSettings(settings: Partial<NotificationSettings>): void {
  const current = getNotificationSettings();
  mmkv.set(KEYS.NOTIFICATION_SETTINGS, JSON.stringify({ ...current, ...settings }));
}

// ---- Background Check Timestamp ----
export function getLastBackgroundCheck(): number {
  return mmkv.getNumber(KEYS.LAST_BACKGROUND_CHECK) || 0;
}

export function setLastBackgroundCheck(timestamp: number): void {
  mmkv.set(KEYS.LAST_BACKGROUND_CHECK, timestamp);
}

// ---- Last Read Comic (for quick resume) ----
export interface LastReadComic {
  canonicalId: string;
  title: string;
  coverUrl: string;
  chapterId: string;
  chapterNumber: string;
  pageIndex: number;
  scrollPercent: number;
  sourceId: string;
  updatedAt: string;
}

export function getLastReadComic(): LastReadComic | null {
  const stored = mmkv.getString(KEYS.LAST_READ_COMIC);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return null;
}

export function setLastReadComic(comic: LastReadComic): void {
  mmkv.set(KEYS.LAST_READ_COMIC, JSON.stringify(comic));
}

// ---- Clear All Data (for testing/reset) ----
export async function clearAllData(): Promise<void> {
  mmkv.clearAll();
  await AsyncStorage.clear();
}