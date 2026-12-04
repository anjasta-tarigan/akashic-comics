// Custom hooks for local storage (bookmarks, history, followed series)

import { useState, useEffect, useCallback, useRef } from 'react';
import { Bookmark, ReadingHistoryEntry, FollowedSeries } from '@/types';
import {
  getBookmarks,
  setBookmark,
  removeBookmark,
  getBookmark,
  getReadingHistory,
  addReadingHistory,
  clearReadingHistory,
  removeFromHistory,
  getFollowedSeries,
  followSeries,
  unfollowSeries,
  updateFollowedSeries,
  isFollowing,
  getLastReadComic,
  setLastReadComic,
} from '@/storage';

// ---- Bookmarks Hook ----
export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    const data = await getBookmarks();
    if (!mountedRef.current) return;
    setBookmarks(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  const add = useCallback(async (bookmark: Bookmark) => {
    await setBookmark(bookmark);
    await load();
  }, [load]);

  const remove = useCallback(async (canonicalId: string) => {
    await removeBookmark(canonicalId);
    await load();
  }, [load]);

  const get = useCallback(async (canonicalId: string) => {
    return getBookmark(canonicalId);
  }, []);

  return { bookmarks, loading, add, remove, get, refresh: load };
}

export function useBookmark(canonicalId: string) {
  const [bookmark, setBookmarkState] = useState<Bookmark | null>(null);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    const data = await getBookmark(canonicalId);
    if (!mountedRef.current) return;
    setBookmarkState(data);
    setLoading(false);
  }, [canonicalId]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  const update = useCallback(async (updates: Partial<Bookmark>) => {
    if (bookmark) {
      const updated = { ...bookmark, ...updates };
      await setBookmark(updated);
      setBookmarkState(updated);
    }
  }, [bookmark]);

  return { bookmark, loading, update, refresh: load };
}

// ---- Reading History Hook ----
export function useReadingHistory(limit?: number) {
  const [history, setHistory] = useState<ReadingHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    const data = await getReadingHistory(limit);
    if (!mountedRef.current) return;
    setHistory(data);
    setLoading(false);
  }, [limit]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  const add = useCallback(async (entry: ReadingHistoryEntry) => {
    await addReadingHistory(entry);
    await load();
  }, [load]);

  const clear = useCallback(async () => {
    await clearReadingHistory();
    setHistory([]);
  }, []);

  const remove = useCallback(async (canonicalId: string) => {
    await removeFromHistory(canonicalId);
    await load();
  }, [load]);

  return { history, loading, add, clear, remove, refresh: load };
}

// ---- Followed Series Hook ----
export function useFollowedSeries() {
  const [followed, setFollowed] = useState<FollowedSeries[]>([]);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    const data = await getFollowedSeries();
    if (!mountedRef.current) return;
    setFollowed(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  const follow = useCallback(async (series: FollowedSeries) => {
    await followSeries(series);
    await load();
  }, [load]);

  const unfollow = useCallback(async (canonicalId: string) => {
    await unfollowSeries(canonicalId);
    await load();
  }, [load]);

  const update = useCallback(async (canonicalId: string, updates: Partial<FollowedSeries>) => {
    await updateFollowedSeries(canonicalId, updates);
    await load();
  }, [load]);

  const check = useCallback(async (canonicalId: string) => {
    return isFollowing(canonicalId);
  }, []);

  return { followed, loading, follow, unfollow, update, check, refresh: load };
}

export function useIsFollowing(canonicalId: string) {
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    const result = await isFollowing(canonicalId);
    if (!mountedRef.current) return;
    setFollowing(result);
    setLoading(false);
  }, [canonicalId]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  const toggle = useCallback(async (series?: FollowedSeries) => {
    if (following) {
      await unfollowSeries(canonicalId);
      setFollowing(false);
    } else if (series) {
      await followSeries(series);
      setFollowing(true);
    }
  }, [following, canonicalId]);

  return { following, loading, toggle, refresh: load };
}

// ---- Last Read Comic Hook ----
export function useLastReadComic() {
  const [lastRead, setLastRead] = useState<{
    canonicalId: string;
    title: string;
    coverUrl: string;
    chapterId: string;
    chapterNumber: string;
    pageIndex: number;
    scrollPercent: number;
    sourceId: string;
    updatedAt: string;
  } | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    const data = getLastReadComic();
    if (!mountedRef.current) return;
    setLastRead(data);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => { mountedRef.current = false; };
  }, [load]);

  const update = useCallback(async (comic: {
    canonicalId: string;
    title: string;
    coverUrl: string;
    chapterId: string;
    chapterNumber: string;
    pageIndex: number;
    scrollPercent: number;
    sourceId: string;
  }) => {
    const data = {
      ...comic,
      updatedAt: new Date().toISOString(),
    };
    setLastReadComic(data);
    setLastRead(data);
  }, []);

  return { lastRead, update, refresh: load };
}