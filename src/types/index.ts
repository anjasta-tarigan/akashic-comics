// Core domain types for Akashic Comics

export type SourceId = 'komikku' | 'mangadex' | string;

export interface SourceConfig {
  id: SourceId;
  name: string;
  baseUrl: string;
  language: 'id' | 'en' | 'multi';
  priority: number; // Higher = preferred for deduplication
  supportsSearch: boolean;
  supportsPopular: boolean;
  supportsLatest: boolean;
  supportsGenres: boolean;
}

// Comic/Series types
export interface BaseComic {
  id: string; // Source-specific ID
  sourceId: SourceId;
  title: string;
  alternativeTitles?: string[];
  coverUrl: string;
  description?: string;
  author?: string;
  artist?: string;
  status: 'ongoing' | 'completed' | 'hiatus' | 'cancelled';
  type: 'manga' | 'manhwa' | 'manhua' | 'novel' | 'oneshot';
  genres: string[];
  tags?: string[];
  year?: number;
  rating?: number;
  followCount?: number;
  viewCount?: number;
  lastUpdatedAt: string; // ISO date
  chapterCount?: number;
}

export interface Comic extends BaseComic {
  // Canonical comic has merged data from multiple sources
  sources: SourceComicRef[];
  canonicalId: string; // Deduplication key: normalized title + author
}

export interface SourceComicRef {
  sourceId: SourceId;
  comicId: string;
  chapterCount: number;
  lastChapterAt: string;
  url: string;
}

export interface Chapter {
  id: string;
  sourceId: SourceId;
  comicId: string;
  number: string; // Can be "1", "1.5", "Vol. 1 Ch. 1"
  title?: string;
  volume?: string;
  language: string;
  pageCount: number;
  publishedAt: string; // ISO date
  pages?: Page[]; // Populated when chapter detail fetched
  externalUrl?: string;
}

export interface Page {
  index: number; // 1-indexed
  url: string;
  width?: number;
  height?: number;
  size?: number;
}

// API Response types
export interface PaginatedResponse<T> {
  data: T[];
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    hasNext: boolean;
  };
}

export interface SearchResult {
  comics: Comic[];
  hasMore: boolean;
  page: number;
}

// Reading tracking types
export interface Bookmark {
  comicId: string;
  canonicalId: string;
  chapterId: string;
  chapterNumber: string;
  pageIndex: number; // 0-indexed
  scrollPercent: number; // 0-100
  updatedAt: string; // ISO date
  sourceId: SourceId; // Which source's chapter we're reading
}

export interface ReadingHistoryEntry {
  id: string; // UUID
  comicId: string;
  canonicalId: string;
  chapterId: string;
  chapterNumber: string;
  pageIndex: number;
  scrollPercent: number;
  readAt: string; // ISO date
  sourceId: SourceId;
  durationMs?: number;
}

export interface FollowedSeries {
  comicId: string;
  canonicalId: string;
  sourceId: SourceId;
  followedAt: string; // ISO date
  lastNotifiedChapterId?: string;
  lastCheckedAt?: string;
  notifyEnabled: boolean;
}

// Notification types
export interface ChapterUpdateNotification {
  canonicalId: string;
  comicTitle: string;
  newChapter: Chapter;
  sourceId: SourceId;
}

// Reader state
export interface ReaderState {
  comicId: string;
  canonicalId: string;
  chapterId: string;
  chapterNumber: string;
  pages: Page[];
  currentPageIndex: number;
  scrollPercent: number;
  isLoading: boolean;
  error?: string;
}

// Reader Settings
export interface ReaderSettings {
  readingDirection: 'vertical' | 'horizontal';
  preloadAllImages: boolean;
  showPageNumbers: boolean;
  doubleTapToZoom: boolean;
  backgroundColor: string;
  fitWidth: boolean;
}

// UI State
export type TabName = 'home' | 'library' | 'history' | 'search';

export interface Genre {
  id: string;
  name: string;
  count?: number;
}