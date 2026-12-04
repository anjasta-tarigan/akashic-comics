// Reader Screen - Wrapper for VerticalReader

import React, { useState, useEffect, useCallback } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { StyleSheet, Alert, Platform, BackHandler, TouchableOpacity } from 'react-native';
import { VerticalReader } from '@/components/reader/VerticalReader';
import { Page } from '@/types';
import { useChapterPages } from '@/hooks/useComics';
import { addReadingHistory } from '@/storage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

interface ReaderParams {
  canonicalId: string;
  chapterId: string;
  chapterNumber: string;
  sourceId: string;
  comicId: string;
  title: string;
  initialPageIndex?: string;
  initialScrollPercent?: string;
}

export default function ReaderScreen() {
  const params = useLocalSearchParams();
  const {
    canonicalId,
    chapterId,
    chapterNumber,
    sourceId,
    comicId,
    title,
    initialPageIndex,
    initialScrollPercent,
  } = params as unknown as ReaderParams;

  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [scrollPercent, setScrollPercent] = useState(0);

  const { pages: fetchedPages, error: pagesError, reload } = useChapterPages(
    sourceId,
    comicId,
    chapterId
  );

  useEffect(() => {
    if (fetchedPages.length > 0) {
      setPages(fetchedPages);
      setLoading(false);
    }
    if (pagesError) {
      setError(pagesError);
      setLoading(false);
    }
  }, [fetchedPages, pagesError]);

  const handlePageChange = useCallback((pageIndex: number, percent: number) => {
    setCurrentPageIndex(pageIndex);
    setScrollPercent(percent);
  }, []);

  const handleExit = useCallback(() => {
    router.back();
  }, []);

  // Save reading history when exiting or changing chapter
  const saveHistory = useCallback(async () => {
    if (pages.length > 0) {
      await addReadingHistory({
        id: `${canonicalId}-${chapterId}-${Date.now()}`,
        canonicalId,
        comicId,
        chapterId,
        chapterNumber,
        pageIndex: currentPageIndex,
        scrollPercent,
        readAt: new Date().toISOString(),
        sourceId,
        durationMs: 0,
      });
    }
  }, [canonicalId, chapterId, comicId, chapterNumber, currentPageIndex, scrollPercent, sourceId, pages.length]);

  // Handle hardware back button on Android
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      saveHistory();
      router.back();
      return true;
    });
    return () => subscription.remove();
  }, [saveHistory]);

  // Save on unmount
  useEffect(() => {
    return () => {
      saveHistory();
    };
  }, [saveHistory]);

  if (loading) {
    return (
      <ThemedView style={styles.loadingContainer} type="backgroundElement">
        <ThemedText style={styles.loadingText}>Loading chapter...</ThemedText>
      </ThemedView>
    );
  }

  if (error) {
    return (
      <ThemedView style={styles.errorContainer} type="backgroundElement">
        <ThemedText style={styles.errorText}>{error}</ThemedText>
        <ThemedView style={styles.errorActions} type="backgroundElement">
          <TouchableOpacity style={styles.retryButton} onPress={reload}>
            <ThemedText style={styles.retryButtonText}>Retry</ThemedText>
          </TouchableOpacity>
          <TouchableOpacity style={styles.exitButton} onPress={handleExit}>
            <ThemedText style={styles.exitButtonText}>Exit</ThemedText>
          </TouchableOpacity>
        </ThemedView>
      </ThemedView>
    );
  }

  return (
    <VerticalReader
      pages={pages}
      comicId={comicId}
      canonicalId={canonicalId}
      title={title}
      chapterId={chapterId}
      chapterNumber={chapterNumber}
      sourceId={sourceId}
      initialPageIndex={parseInt(initialPageIndex || '0', 10)}
      initialScrollPercent={parseFloat(initialScrollPercent || '0')}
      onExit={handleExit}
      onPageChange={handlePageChange}
    />
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  loadingText: {
    color: '#888',
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: Spacing.four,
  },
  errorText: {
    color: '#f87171',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: Spacing.four,
  },
  errorActions: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  retryButton: {
    backgroundColor: '#208AEF',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  exitButton: {
    backgroundColor: '#333',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: 8,
  },
  exitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});