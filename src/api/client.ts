// Unified API Client for multiple comic sources

import {
  Comic,
  Chapter,
  Page,
  SearchResult,
  PaginatedResponse,
  SourceId,
  BaseComic,
  Genre,
} from '@/types';
import { SOURCE_CONFIGS, KomikkuComic, KomikkuChapter, MangaDexManga, MangaDexChapter, MangaDexAtHomeResponse } from './sources';

// Utility functions
function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAuthor(author?: string): string {
  return author?.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim() || '';
}

function generateCanonicalId(title: string, author?: string): string {
  return `${normalizeTitle(title)}|${normalizeAuthor(author)}`;
}

// Source-specific mappers
function mapKomikkuComic(data: KomikkuComic, endpoint: string): BaseComic {
  const genres = data.genre || [];
  const chapterCount = data.chapter_list?.length || 0;
  const lastChapterAt = data.chapter_list?.[0]?.name ? new Date().toISOString() : new Date().toISOString();

  return {
    id: endpoint.replace(/^\/manga\//, '').replace(/\/$/, ''),
    sourceId: 'komikku',
    title: data.title,
    coverUrl: data.image,
    description: data.desc,
    author: data.author,
    status: (data.status?.toLowerCase().includes('ongoing') ? 'ongoing' : 'completed') as any,
    type: data.type.toLowerCase() as any,
    genres,
    lastUpdatedAt: lastChapterAt,
    chapterCount,
  };
}

function mapMangaDexManga(data: MangaDexManga): BaseComic {
  const attrs = data.attributes;
  const title = attrs.title.en || attrs.title.ja || Object.values(attrs.title)[0] || 'Unknown';
  const altTitles = attrs.altTitles.flatMap(t => Object.values(t));
  const description = attrs.description.en || attrs.description.ja || Object.values(attrs.description)[0] || '';
  
  // Extract author/artist from relationships
  let author: string | undefined;
  let artist: string | undefined;
  let coverUrl = '';
  
  for (const rel of data.relationships) {
    if (rel.type === 'author' && rel.attributes?.name) author = rel.attributes.name;
    if (rel.type === 'artist' && rel.attributes?.name) artist = rel.attributes.name;
    if (rel.type === 'cover_art' && rel.attributes?.fileName) {
      coverUrl = `https://uploads.mangadex.org/covers/${data.id}/${rel.attributes.fileName}.256.jpg`;
    }
  }

  // Extract genres from tags
  const genres = attrs.tags
    .filter(t => t.attributes?.group === 'genre')
    .map(t => t.attributes?.name?.en || '')
    .filter(Boolean);

  return {
    id: data.id,
    sourceId: 'mangadex',
    title,
    alternativeTitles: altTitles,
    coverUrl,
    description,
    author,
    artist,
    status: attrs.status as any,
    type: 'manga',
    genres,
    year: attrs.year,
    lastUpdatedAt: attrs.updatedAt || new Date().toISOString(),
  };
}

// HTTP client with timeout and retry
class HttpClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(baseUrl: string, defaultHeaders: Record<string, string> = {}) {
    this.baseUrl = baseUrl;
    this.defaultHeaders = defaultHeaders;
  }

  async get<T>(path: string, params?: Record<string, string | string[]>): Promise<T> {
    const url = new URL(path, this.baseUrl);
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        const values = Array.isArray(v) ? v : [v];
        values.forEach(val => url.searchParams.append(k, val));
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(url.toString(), {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'AkashicComics/1.0',
          ...this.defaultHeaders,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request timeout');
      }
      throw error;
    }
  }
}

// Source-specific clients
class KomikkuClient {
  private http: HttpClient;

  constructor() {
    this.http = new HttpClient(SOURCE_CONFIGS.komikku.baseUrl);
  }

  async getHome(): Promise<{ popular: KomikkuComic[]; new_comics: KomikkuComic[] }> {
    return this.http.get('/manga/home');
  }

  async getPopular(page = 1): Promise<PaginatedResponse<KomikkuComic>> {
    return this.http.get('/komiku/popular', { page: String(page) });
  }

  async getLatest(page = 1): Promise<PaginatedResponse<KomikkuComic>> {
    return this.http.get('/komiku/updated', { page: String(page) });
  }

  async getByGenre(genre: string, page = 1): Promise<PaginatedResponse<KomikkuComic>> {
    return this.http.get(`/komiku/genres/${genre}`, { page: String(page) });
  }

  async search(query: string, page = 1): Promise<PaginatedResponse<KomikkuComic>> {
    return this.http.get('/komiku/search', { query, page: String(page) });
  }

  async getDetail(endpoint: string): Promise<{ data: KomikkuComic }> {
    return this.http.get(`/komiku/comic${endpoint}`);
  }

  async getChapter(endpoint: string): Promise<{ data: KomikkuChapter }> {
    return this.http.get(`/komiku/chapter${endpoint}`);
  }

  async getGenres(): Promise<{ data: Genre[] }> {
    return this.http.get('/komiku/genres');
  }
}

class MangaDexClient {
  private http: HttpClient;

  constructor() {
    this.http = new HttpClient(SOURCE_CONFIGS.mangadex.baseUrl);
  }

  async search(title: string, page = 1, limit = 20): Promise<{ data: MangaDexManga[]; total: number }> {
    const params: Record<string, string | string[]> = {
      title,
      limit: String(limit),
      offset: String((page - 1) * limit),
      'includes[]': ['cover_art', 'author', 'artist'],
      'contentRating[]': ['safe', 'suggestive', 'erotica'],
    };
    const result = await this.http.get<{ data: MangaDexManga[]; total: number }>('/manga', params);
    return result;
  }

  async getManga(id: string): Promise<{ data: MangaDexManga }> {
    return this.http.get(`/manga/${id}`, {
      'includes[]': ['cover_art', 'author', 'artist'],
    });
  }

  async getChapters(mangaId: string, language = 'en', page = 1, limit = 100): Promise<{ data: MangaDexChapter[] }> {
    return this.http.get(`/manga/${mangaId}/feed`, {
      'translatedLanguage[]': language,
      limit: String(limit),
      offset: String((page - 1) * limit),
      order: 'chapter,asc',
    });
  }

  async getChapterPages(chapterId: string): Promise<MangaDexAtHomeResponse> {
    return this.http.get(`/at-home/server/${chapterId}`);
  }

  async getLatest(page = 1, limit = 20): Promise<{ data: MangaDexManga[]; total: number }> {
    return this.http.get('/manga', {
      limit: String(limit),
      offset: String((page - 1) * limit),
      order: 'latestUploadedChapter,desc',
      'includes[]': 'cover_art',
      'contentRating[]': ['safe', 'suggestive'],
    });
  }

  async getPopular(page = 1, limit = 20): Promise<{ data: MangaDexManga[]; total: number }> {
    return this.http.get('/manga', {
      limit: String(limit),
      offset: String((page - 1) * limit),
      order: 'followedCount,desc',
      'includes[]': 'cover_art',
      'contentRating[]': ['safe', 'suggestive'],
    });
  }
}

// Unified API Client
export class ApiClient {
  private komikku: KomikkuClient;
  private mangadex: MangaDexClient;
  private comicCache: Map<string, Comic> = new Map();
  private canonicalIndex: Map<string, Comic> = new Map(); // canonicalId -> Comic

  constructor() {
    this.komikku = new KomikkuClient();
    this.mangadex = new MangaDexClient();
  }

  // ---- Home / Discovery ----

  async getHomeData(): Promise<{
    popular: Comic[];
    latest: Comic[];
    komikkuPopular: Comic[];
    komikkuLatest: Comic[];
  }> {
    const [komikkuHome, mangadexLatest, mangadexPopular, komikkuPopular, komikkuLatest] = await Promise.allSettled([
      this.komikku.getHome(),
      this.mangadex.getLatest(1, 20),
      this.mangadex.getPopular(1, 20),
      this.komikku.getPopular(1),
      this.komikku.getLatest(1),
    ]);

    const popular: Comic[] = [];
    const latest: Comic[] = [];

    // Merge Mangadex popular
    if (mangadexPopular.status === 'fulfilled') {
      popular.push(...mangadexPopular.value.data.map(mapMangaDexManga).map(c => this.mergeComic(c)));
    }

    // Merge Komikku popular
    if (komikkuPopular.status === 'fulfilled') {
      popular.push(...komikkuPopular.value.data.map(c => mapKomikkuComic(c, c.endpoint)).map(c => this.mergeComic(c)));
    }

    // Merge Mangadex latest
    if (mangadexLatest.status === 'fulfilled') {
      latest.push(...mangadexLatest.value.data.map(mapMangaDexManga).map(c => this.mergeComic(c)));
    }

    // Merge Komikku latest
    if (komikkuLatest.status === 'fulfilled') {
      latest.push(...komikkuLatest.value.data.map(c => mapKomikkuComic(c, c.endpoint)).map(c => this.mergeComic(c)));
    }

    // Deduplicate
    return {
      popular: this.deduplicateComics(popular),
      latest: this.deduplicateComics(latest),
      komikkuPopular: komikkuPopular.status === 'fulfilled' 
        ? komikkuPopular.value.data.map(c => mapKomikkuComic(c, c.endpoint)).map(c => this.mergeComic(c))
        : [],
      komikkuLatest: komikkuLatest.status === 'fulfilled'
        ? komikkuLatest.value.data.map(c => mapKomikkuComic(c, c.endpoint)).map(c => this.mergeComic(c))
        : [],
    };
  }

  async searchComics(query: string, page = 1): Promise<SearchResult> {
    const [komikkuResult, mangadexResult] = await Promise.allSettled([
      this.komikku.search(query, page),
      this.mangadex.search(query, page, 20),
    ]);

    const comics: Comic[] = [];

    if (komikkuResult.status === 'fulfilled') {
      comics.push(...komikkuResult.value.data.map(c => mapKomikkuComic(c, c.endpoint)).map(c => this.mergeComic(c)));
    }

    if (mangadexResult.status === 'fulfilled') {
      comics.push(...mangadexResult.value.data.map(mapMangaDexManga).map(c => this.mergeComic(c)));
    }

    return {
      comics: this.deduplicateComics(comics),
      hasMore: (komikkuResult.status === 'fulfilled' && komikkuResult.value.pagination?.hasNext) ||
               (mangadexResult.status === 'fulfilled' && mangadexResult.value.total > page * 20),
      page,
    };
  }

  async getComicsBySource(sourceId: SourceId, type: 'popular' | 'latest' | 'genre', page = 1, genre?: string): Promise<Comic[]> {
    let comics: BaseComic[] = [];

    if (sourceId === 'komikku') {
      if (type === 'popular') {
        const result = await this.komikku.getPopular(page);
        comics = result.data.map(c => mapKomikkuComic(c, c.endpoint));
      } else if (type === 'latest') {
        const result = await this.komikku.getLatest(page);
        comics = result.data.map(c => mapKomikkuComic(c, c.endpoint));
      } else if (type === 'genre' && genre) {
        const result = await this.komikku.getByGenre(genre, page);
        comics = result.data.map(c => mapKomikkuComic(c, c.endpoint));
      }
    } else if (sourceId === 'mangadex') {
      if (type === 'popular') {
        const result = await this.mangadex.getPopular(page);
        comics = result.data.map(mapMangaDexManga);
      } else if (type === 'latest') {
        const result = await this.mangadex.getLatest(page);
        comics = result.data.map(mapMangaDexManga);
      }
    }

    return comics.map(c => this.mergeComic(c));
  }

  async getGenres(sourceId: SourceId = 'komikku'): Promise<Genre[]> {
    if (sourceId === 'komikku') {
      const result = await this.komikku.getGenres();
      return result.data;
    }
    return [];
  }

  // ---- Comic Detail ----

  async getComicDetail(canonicalId: string): Promise<Comic | null> {
    // Check cache first
    const cached = this.canonicalIndex.get(canonicalId);
    if (cached) return cached;

    // We need to find which source has this canonical ID
    // For now, search by title
    const parts = canonicalId.split('|');
    const title = parts[0];
    const author = parts[1];

    const searchResult = await this.searchComics(title, 1);
    const match = searchResult.comics.find(c => c.canonicalId === canonicalId);
    
    if (match) {
      // Fetch full detail from each source
      await this.enrichComicDetails(match);
      return match;
    }

    return null;
  }

  private async enrichComicDetails(comic: Comic): Promise<void> {
    const detailPromises = comic.sources.map(async (ref) => {
      if (ref.sourceId === 'komikku') {
        try {
          const detail = await this.komikku.getDetail(ref.comicId);
          return { ref, chapters: detail.data.chapter_list || [] };
        } catch { return null; }
      } else if (ref.sourceId === 'mangadex') {
        try {
          const chapters = await this.mangadex.getChapters(ref.comicId, 'en', 1, 500);
          return { ref, chapters: chapters.data };
        } catch { return null; }
      }
      return null;
    });

    const results = await Promise.allSettled(detailPromises);
    
    for (const result of results) {
      if (result.status === 'fulfilled' && result.value) {
        const { ref, chapters } = result.value;
        // Convert to unified Chapter format
        const unifiedChapters: Chapter[] = chapters.map((ch: any, idx: number) => {
          if (ref.sourceId === 'komikku') {
            return {
              id: ch.endpoint.replace(/^\/ch\//, '').replace(/\/$/, ''),
              sourceId: 'komikku',
              comicId: ref.comicId,
              number: ch.name.replace(/^Chapter\s+/i, ''),
              title: ch.name,
              language: 'id',
              pageCount: 0, // Will be fetched on read
              publishedAt: new Date().toISOString(),
              externalUrl: `https://komiku.id${ch.endpoint}`,
            };
          } else {
            return {
              id: ch.id,
              sourceId: 'mangadex',
              comicId: ref.comicId,
              number: ch.attributes.chapter || String(idx + 1),
              title: ch.attributes.title,
              volume: ch.attributes.volume,
              language: ch.attributes.translatedLanguage,
              pageCount: ch.attributes.pages,
              publishedAt: ch.attributes.publishAt,
              externalUrl: ch.attributes.externalUrl,
            };
          }
        }).sort((a, b) => parseFloat(a.number) - parseFloat(b.number));

        ref.chapterCount = unifiedChapters.length;
        ref.lastChapterAt = unifiedChapters[unifiedChapters.length - 1]?.publishedAt || ref.lastChapterAt;
        
        // Store chapters on comic (extend BaseComic)
        (comic as any)[`chapters_${ref.sourceId}`] = unifiedChapters;
      }
    }
  }

  async getChapterPages(sourceId: SourceId, comicId: string, chapterId: string): Promise<Page[]> {
    if (sourceId === 'komikku') {
      const result = await this.komikku.getChapter(`/ch/${chapterId}/`);
      return result.data.image.map((url, idx) => ({
        index: idx + 1,
        url,
      }));
    } else if (sourceId === 'mangadex') {
      const result = await this.mangadex.getChapterPages(chapterId);
      const baseUrl = `${result.baseUrl}/data/${result.chapter.hash}`;
      return result.chapter.data.map((filename, idx) => ({
        index: idx + 1,
        url: `${baseUrl}/${filename}`,
      }));
    }
    return [];
  }

  // ---- Deduplication & Merging ----

  private mergeComic(base: BaseComic): Comic {
    const canonicalId = generateCanonicalId(base.title, base.author);
    
    let existing = this.canonicalIndex.get(canonicalId);
    
    if (existing) {
      // Merge source reference
      const existingRef = existing.sources.find(s => s.sourceId === base.sourceId);
      if (!existingRef) {
        existing.sources.push({
          sourceId: base.sourceId,
          comicId: base.id,
          chapterCount: base.chapterCount || 0,
          lastChapterAt: base.lastUpdatedAt,
          url: this.getComicUrl(base.sourceId, base.id),
        });
      }
      // Update cover if this source has higher priority
      const sourceConfig = SOURCE_CONFIGS[base.sourceId];
      const existingSourceConfig = SOURCE_CONFIGS[existing.sources[0]?.sourceId || ''];
      if (sourceConfig && existingSourceConfig && sourceConfig.priority > existingSourceConfig.priority) {
        existing.coverUrl = base.coverUrl;
      }
      // Merge genres
      existing.genres = [...new Set([...existing.genres, ...base.genres])];
      return existing;
    }

    const comic: Comic = {
      ...base,
      canonicalId,
      sources: [{
        sourceId: base.sourceId,
        comicId: base.id,
        chapterCount: base.chapterCount || 0,
        lastChapterAt: base.lastUpdatedAt,
        url: this.getComicUrl(base.sourceId, base.id),
      }],
    };

    this.canonicalIndex.set(canonicalId, comic);
    this.comicCache.set(`${base.sourceId}:${base.id}`, comic);
    return comic;
  }

  private getComicUrl(sourceId: SourceId, comicId: string): string {
    if (sourceId === 'komikku') return `https://komiku.id/manga/${comicId}/`;
    if (sourceId === 'mangadex') return `https://mangadex.org/title/${comicId}`;
    return '';
  }

  private deduplicateComics(comics: Comic[]): Comic[] {
    const seen = new Map<string, Comic>();
    
    for (const comic of comics) {
      const existing = seen.get(comic.canonicalId);
      if (!existing) {
        seen.set(comic.canonicalId, comic);
      } else {
        // Merge sources
        for (const source of comic.sources) {
          if (!existing.sources.find(s => s.sourceId === source.sourceId)) {
            existing.sources.push(source);
          }
        }
        // Prefer higher priority source for cover
        const primarySource = existing.sources.sort((a, b) => 
          (SOURCE_CONFIGS[b.sourceId]?.priority || 0) - (SOURCE_CONFIGS[a.sourceId]?.priority || 0)
        )[0];
        if (primarySource && primarySource.sourceId !== existing.sources[0]?.sourceId) {
          const primaryComic = comics.find(c => c.sources[0]?.sourceId === primarySource.sourceId);
          if (primaryComic) existing.coverUrl = primaryComic.coverUrl;
        }
      }
    }

    return Array.from(seen.values());
  }

  // ---- Chapter Checking for Notifications ----

  async checkForNewChapters(followed: Array<{ canonicalId: string; sourceId: SourceId; comicId: string; lastNotifiedChapterId?: string }>): Promise<Array<{ canonicalId: string; newChapters: Chapter[] }>> {
    const results: Array<{ canonicalId: string; newChapters: Chapter[] }> = [];

    for (const item of followed) {
      try {
        let latestChapter: Chapter | null = null;

        if (item.sourceId === 'komikku') {
          const detail = await this.komikku.getDetail(item.comicId);
          const chapters = detail.data.chapter_list || [];
          if (chapters.length > 0) {
            latestChapter = {
              id: chapters[0].endpoint.replace(/^\/ch\//, '').replace(/\/$/, ''),
              sourceId: 'komikku',
              comicId: item.comicId,
              number: chapters[0].name.replace(/^Chapter\s+/i, ''),
              title: chapters[0].name,
              language: 'id',
              pageCount: 0,
              publishedAt: new Date().toISOString(),
              externalUrl: `https://komiku.id${chapters[0].endpoint}`,
            };
          }
        } else if (item.sourceId === 'mangadex') {
          const chapters = await this.mangadex.getChapters(item.comicId, 'en', 1, 5);
          if (chapters.data.length > 0) {
            const ch = chapters.data[0];
            latestChapter = {
              id: ch.id,
              sourceId: 'mangadex',
              comicId: item.comicId,
              number: ch.attributes.chapter || '1',
              title: ch.attributes.title,
              volume: ch.attributes.volume,
              language: ch.attributes.translatedLanguage,
              pageCount: ch.attributes.pages,
              publishedAt: ch.attributes.publishAt,
              externalUrl: ch.attributes.externalUrl,
            };
          }
        }

        if (latestChapter && latestChapter.id !== item.lastNotifiedChapterId) {
          results.push({ canonicalId: item.canonicalId, newChapters: [latestChapter] });
        }
      } catch (error) {
        console.error(`Failed to check updates for ${item.canonicalId}:`, error);
      }
    }

    return results;
  }
}

// Singleton instance
export const apiClient = new ApiClient();