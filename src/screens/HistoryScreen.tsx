// History Screen - Reading history

import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, Alert, FlatList } from 'react-native';
import { Link, router } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { ReadingHistoryEntry, Comic } from '@/types';
import { useReadingHistory } from '@/hooks/useStorage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, BottomTabInset } from '@/constants/theme';
import { apiClient } from '@/api/client';

export default function HistoryScreen() {
  const { history, loading, refresh, clear, remove } = useReadingHistory(200);
  const [refreshing, setRefreshing] = useState(false);
  const [comicsCache, setComicsCache] = useState<Record<string, Comic>>({});
  const [loadingComics, setLoadingComics] = useState(true);
  const [groupedHistory, setGroupedHistory] = useState<Array<{ date: string; entries: ReadingHistoryEntry[] }>>([]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    await loadComicsForHistory();
    setRefreshing(false);
  };

  const loadComicsForHistory = async () => {
    setLoadingComics(true);
    try {
      const cache: Record<string, Comic> = { ...comicsCache };
      const uniqueCanonicalIds = [...new Set(history.map(h => h.canonicalId))];

      for (const canonicalId of uniqueCanonicalIds) {
        if (!cache[canonicalId]) {
          const comic = await apiClient.getComicDetail(canonicalId);
          if (comic) cache[canonicalId] = comic;
        }
      }

      setComicsCache(cache);
      groupHistoryByDate(history, cache);
    } catch (error) {
      console.error('Failed to load history comics:', error);
    } finally {
      setLoadingComics(false);
    }
  };

  const groupHistoryByDate = (entries: ReadingHistoryEntry[], cache: Record<string, Comic>) => {
    const groups: Record<string, ReadingHistoryEntry[]> = {};
    
    for (const entry of entries) {
      const date = new Date(entry.readAt).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
      if (!groups[date]) groups[date] = [];
      groups[date].push(entry);
    }

    const sorted = Object.entries(groups)
      .sort(([a], [b]) => new Date(b).getTime() - new Date(a).getTime())
      .map(([date, entries]) => ({ date, entries }));

    setGroupedHistory(sorted);
  };

  useEffect(() => {
    if (history.length > 0) {
      loadComicsForHistory();
    } else {
      setGroupedHistory([]);
      setLoadingComics(false);
    }
  }, [history]);

  const handleClearAll = () => {
    Alert.alert(
      'Clear History?',
      'This will permanently delete all reading history.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear All', style: 'destructive', onPress: clear },
      ]
    );
  };

  const handleRemoveEntry = (canonicalId: string) => {
    Alert.alert(
      'Remove from History?',
      'This will remove all reading sessions for this comic.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => remove(canonicalId) },
      ]
    );
  };

  const getChapterForEntry = (comic: Comic | undefined, entry: ReadingHistoryEntry) => {
    if (!comic) return null;
    const sourceChapters = (comic as any)[`chapters_${entry.sourceId}`] as any[] || [];
    return sourceChapters.find(c => c.id === entry.chapterId);
  };

  const renderHistoryItem = ({ item }: { item: { date: string; entries: ReadingHistoryEntry[] } }) => {
    return (
      <ThemedView style={styles.dateGroup} type="backgroundElement" key={item.date}>
        <ThemedText style={styles.dateHeader}>{item.date}</ThemedText>
        {item.entries.map((entry, index) => {
          const comic = comicsCache[entry.canonicalId];
          const chapter = getChapterForEntry(comic, entry);
          
          return (
            <TouchableOpacity
              key={`${entry.canonicalId}-${entry.chapterId}-${entry.readAt}`}
              style={styles.historyItem}
              onPress={() => {
                if (comic && chapter) {
                  router.push({
                    pathname: '/reader',
                    params: {
                      canonicalId: entry.canonicalId,
                      chapterId: chapter.id,
                      chapterNumber: chapter.number,
                      sourceId: entry.sourceId,
                      comicId: comic.sources.find(s => s.sourceId === entry.sourceId)?.comicId || '',
                      title: comic.title,
                      initialPageIndex: entry.pageIndex,
                      initialScrollPercent: entry.scrollPercent,
                    },
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <ExpoImage
                source={{ uri: comic?.coverUrl || '' }}
                style={styles.historyCover}
                contentFit="cover"
                placeholder="blur"
                transition={200}
              />
              <ThemedView style={styles.historyInfo} type="backgroundElement">
                <ThemedText style={styles.historyTitle} numberOfLines={1}>
                  {comic?.title || entry.canonicalId}
                </ThemedText>
                <ThemedText style={styles.historyChapter}>
                  {chapter ? `Ch. ${chapter.number}` : `Ch. ${entry.chapterNumber}`}
                  {chapter?.title && ` • ${chapter.title}`}
                </ThemedText>
                <ThemedText style={styles.historyProgress}>
                  Page {entry.pageIndex + 1} • {Math.round(entry.scrollPercent)}%
                </ThemedText>
                <ThemedText style={styles.historyTime}>
                  {new Date(entry.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </ThemedText>
              </ThemedView>
              <TouchableOpacity
                style={styles.removeButton}
                onPress={(e) => {
                  e.stopPropagation();
                  handleRemoveEntry(entry.canonicalId);
                }}
              >
                <ThemedText style={styles.removeButtonText}>✕</ThemedText>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        })}
      </ThemedView>
    );
  };

  if (loading && history.length === 0) {
    return (
      <ThemedView style={styles.loadingContainer} type="backgroundElement">
        <ThemedText style={styles.loadingText}>Loading history...</ThemedText>
      </ThemedView>
    );
  }

  if (history.length === 0) {
    return (
      <ThemedView style={styles.emptyContainer} type="backgroundElement">
        <ThemedText style={styles.emptyTitle}>No Reading History</ThemedText>
        <ThemedText style={styles.emptySubtitle}>
          Comics you read will appear here
        </ThemedText>
        <TouchableOpacity style={styles.browseButton} onPress={() => router.push('/search')}>
          <ThemedText style={styles.browseButtonText}>Start Reading</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  return (
    <ScrollView
      style={styles.scrollView}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={['#208AEF']}
        />
      }
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <ThemedView style={styles.header} type="backgroundElement">
        <ThemedText style={styles.headerTitle}>Reading History</ThemedText>
        <TouchableOpacity style={styles.clearButton} onPress={handleClearAll}>
          <ThemedText style={styles.clearButtonText}>Clear All</ThemedText>
        </TouchableOpacity>
      </ThemedView>

      {loadingComics ? (
        <ThemedView style={styles.loadingState} type="backgroundElement">
          <ThemedText style={styles.loadingText}>Loading details...</ThemedText>
        </ThemedView>
      ) : (
        <View style={styles.historyList}>
          {groupedHistory.map(group => renderHistoryItem({ item: group }))}
        </View>
      )}

      <ThemedView style={styles.bottomSpacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: '#000',
  },
  contentContainer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.four,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#888',
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: Spacing.two,
  },
  emptySubtitle: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: Spacing.four,
  },
  browseButton: {
    backgroundColor: '#208AEF',
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
    borderRadius: 12,
  },
  browseButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: Spacing.two,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  clearButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  clearButtonText: {
    color: '#f87171',
    fontSize: 13,
    fontWeight: '500',
  },
  loadingState: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
  },
  dateGroup: {
    gap: Spacing.two,
  },
  dateHeader: {
    color: '#208AEF',
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  historyItem: {
    flexDirection: 'row',
    backgroundColor: '#111',
    borderRadius: 10,
    overflow: 'hidden',
  },
  historyCover: {
    width: 70,
    height: 100,
  },
  historyInfo: {
    flex: 1,
    padding: Spacing.three,
    justifyContent: 'center',
    gap: Spacing.half,
  },
  historyTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  historyChapter: {
    color: '#208AEF',
    fontSize: 12,
    fontWeight: '500',
  },
  historyProgress: {
    color: '#888',
    fontSize: 11,
  },
  historyTime: {
    color: '#666',
    fontSize: 11,
  },
  removeButton: {
    padding: Spacing.three,
    justifyContent: 'center',
  },
  removeButtonText: {
    color: '#666',
    fontSize: 18,
  },
  historyList: {
    gap: Spacing.four,
  },
  bottomSpacer: {
    height: Spacing.four,
  },
});