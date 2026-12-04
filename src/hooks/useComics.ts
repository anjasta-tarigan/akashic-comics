// Custom hooks for comic data fetching and state management

import { useState, useEffect, useCallback, useRef } from 'react';
import { Comic, Page, SearchResult, Genre } from '@/types';
import { apiClient } from '@/api/client';
import { getCachedComics, setCachedComics, getCachedGenres, setCachedGenres } from '@/storage';

// ---- Home Data Hook ----
export function useHomeData() {
  const [popular, setPopular] = useState<Comic[]>([]);
  const [latest, setLatest] = useState<Comic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getHomeData();
      if (!mountedRef.current) return;
      setPopular(data.popular);
      setLatest(data.latest);
      // Cache for offline
      await setCachedComics([...data.popular, ...data.latest]);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load home data');
      // Try to load from cache
      const cached = await getCachedComics();
      if (cached.length > 0) {
        const mid = Math.floor(cached.length / 2);
        setPopular(cached.slice(0, mid));
        setLatest(cached.slice(mid));
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  return { popular, latest, loading, error, refresh: load };
}

// ---- Search Hook ----
export function useSearch() {
  const [results, setResults] = useState<Comic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const search = useCallback(async (q: string, pageNum = 1) => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setQuery(q);
    setPage(pageNum);
    setLoading(true);
    setError(null);

    try {
      const result: SearchResult = await apiClient.searchComics(q, pageNum);
      if (pageNum === 1) {
        setResults(result.comics);
      } else {
        setResults(prev => [...prev, ...result.comics]);
      }
      setHasMore(result.hasMore);
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) {
      search(query, page + 1);
    }
  }, [loading, hasMore, query, page, search]);

  const clear = useCallback(() => {
    setResults([]);
    setQuery('');
    setPage(1);
    setHasMore(false);
  }, []);

  return { results, loading, error, hasMore, search, loadMore, clear, query };
}

// ---- Comic Detail Hook ----
export function useComicDetail(canonicalId: string | null) {
  const [comic, setComic] = useState<Comic | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canonicalId) {
      setComic(null);
      return;
    }

    let mounted = true;
    setLoading(true);
    setError(null);

    apiClient.getComicDetail(canonicalId)
      .then(data => {
        if (mounted) {
          setComic(data);
        }
      })
      .catch(err => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load comic detail');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => { mounted = false; };
  }, [canonicalId]);

  return { comic, loading, error };
}

// ---- Chapter Pages Hook ----
export function useChapterPages(sourceId: string, comicId: string, chapterId: string) {
  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!sourceId || !comicId || !chapterId) return;
    if (!mountedRef.current) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getChapterPages(sourceId as any, comicId, chapterId);
      if (!mountedRef.current) return;
      setPages(data);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load chapter pages');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [sourceId, comicId, chapterId]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  return { pages, loading, error, reload: load };
}

// ---- Genres Hook ----
export function useGenres(sourceId: string = 'komikku') {
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    setLoading(true);
    setError(null);
    try {
      // Try cache first
      const cached = await getCachedGenres();
      if (!mountedRef.current) return;
      if (cached.length > 0) {
        setGenres(cached.map(name => ({ id: name, name })));
      }
      const data = await apiClient.getGenres(sourceId as any);
      if (!mountedRef.current) return;
      setGenres(data);
      await setCachedGenres(data.map(g => g.name));
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load genres');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [sourceId]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  return { genres, loading, error, refresh: load };
}

// ---- Source-specific comics hook ----
export function useSourceComics(sourceId: string, type: 'popular' | 'latest' | 'genre', genre?: string) {
  const [comics, setComics] = useState<Comic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const mountedRef = useRef(true);

  const load = useCallback(async (pageNum = 1) => {
    if (!mountedRef.current) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getComicsBySource(sourceId as any, type, pageNum, genre);
      if (!mountedRef.current) return;
      if (pageNum === 1) {
        setComics(data);
      } else {
        setComics(prev => [...prev, ...data]);
      }
      setHasMore(data.length > 0);
      setPage(pageNum);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load comics');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [sourceId, type, genre]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) {
      load(page + 1);
    }
  }, [loading, hasMore, page, load]);

  useEffect(() => {
    mountedRef.current = true;
    load(1);
    return () => { mountedRef.current = false; };
  }, [load]);

  return { comics, loading, error, hasMore, loadMore, refresh: () => load(1) };
}