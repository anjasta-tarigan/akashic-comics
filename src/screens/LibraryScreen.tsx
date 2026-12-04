// Library Screen - Followed series with bookmarks

import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { router } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { Comic, Bookmark } from '@/types';
import { useFollowedSeries } from '@/hooks/useStorage';
import { ComicCard } from '@/components/ui/ComicCard';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, BottomTabInset } from '@/constants/theme';
import { apiClient } from '@/api/client';

export default function LibraryScreen() {
  const { followed, loading, refresh, unfollow } = useFollowedSeries();
  const [refreshing, setRefreshing] = useState(false);
  const [comics, setComics] = useState<Comic[]>([]);
  const [bookmarks, setBookmarks] = useState<Record<string, Bookmark>>({});
  const [loadingComics, setLoadingComics] = useState(true);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    await loadComicsWithBookmarks();
    setRefreshing(false);
  };

  const loadComicsWithBookmarks = async () => {
    setLoadingComics(true);
    try {
      const comicData: Comic[] = [];
      const bookmarkData: Record<string, Bookmark> = {};

      for (const series of followed) {
        // Try to get cached comic first, otherwise fetch
        const comic = await apiClient.getComicDetail(series.canonicalId);
        if (comic) {
          comicData.push(comic);
        }
        
        const bookmark = await (await import('@/hooks/useStorage')).useBookmark(series.canonicalId);
        // This is a hack - we need a better way
      }

      // Better approach: load bookmarks separately
      const { getBookmarks } = await import('@/storage');
      const allBookmarks = await getBookmarks();
      const bookmarkMap: Record<string, Bookmark> = {};
      allBookmarks.forEach(b => { bookmarkMap[b.canonicalId] = b; });

      setComics(comicData);
      setBookmarks(bookmarkMap);
    } catch (error) {
      console.error('Failed to load library:', error);
    } finally {
      setLoadingComics(false);
    }
  };

  useEffect(() => {
    loadComicsWithBookmarks();
  }, [followed]);

  const handleUnfollow = async (canonicalId: string, title: string) => {
    Alert.alert(
      'Unfollow?',
      `Remove "${title}" from your library?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Unfollow', style: 'destructive', onPress: () => unfollow(canonicalId) },
      ]
    );
  };

  const getContinueReadingChapter = (comic: Comic) => {
    const bookmark = bookmarks[comic.canonicalId];
    if (!bookmark) return null;
    
    const sourceChapters = (comic as any)[`chapters_${bookmark.sourceId}`] as any[] || [];
    return sourceChapters.find(c => c.id === bookmark.chapterId);
  };

  if (loading && followed.length === 0) {
    return (
      <ThemedView style={styles.loadingContainer} type="backgroundElement">
        <ThemedText style={styles.loadingText}>Loading library...</ThemedText>
      </ThemedView>
    );
  }

  if (followed.length === 0) {
    return (
      <ThemedView style={styles.emptyContainer} type="backgroundElement">
        <ThemedText style={styles.emptyTitle}>Your Library is Empty</ThemedText>
        <ThemedText style={styles.emptySubtitle}>
          Follow comics to get notified of new chapters
        </ThemedText>
        <TouchableOpacity style={styles.browseButton} onPress={() => router.push('/search')}>
          <ThemedText style={styles.browseButtonText}>Browse Comics</ThemedText>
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
      {/* Continue Reading Section */}
      <ThemedView style={styles.section} type="backgroundElement">
        <ThemedText style={styles.sectionTitle}>Continue Reading</ThemedText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.continueContainer}
        >
          {comics.map((comic, index) => {
            const bookmark = bookmarks[comic.canonicalId];
            const chapter = getContinueReadingChapter(comic);
            if (!bookmark || !chapter) return null;

            return (
              <TouchableOpacity
                key={`${comic.canonicalId}-${index}`}
                style={styles.continueCard}
                onPress={() => router.push({
                  pathname: '/reader',
                  params: {
                    canonicalId: comic.canonicalId,
                    chapterId: chapter.id,
                    chapterNumber: chapter.number,
                    sourceId: bookmark.sourceId,
                    comicId: comic.sources.find(s => s.sourceId === bookmark.sourceId)?.comicId || '',
                    title: comic.title,
                    initialPageIndex: bookmark.pageIndex,
                    initialScrollPercent: bookmark.scrollPercent,
                  },
                })}
                activeOpacity={0.9}
              >
                <ExpoImage
                  source={{ uri: comic.coverUrl }}
                  style={styles.continueCover}
                  contentFit="cover"
                  placeholder="blur"
                  transition={200}
                />
                <View style={styles.continueGradient} />
                <View style={styles.continueInfo}>
                  <ThemedText style={styles.continueTitle} numberOfLines={1}>{comic.title}</ThemedText>
                  <ThemedText style={styles.continueChapter}>
                    Ch. {chapter.number} • {Math.round(bookmark.scrollPercent)}%
                  </ThemedText>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </ThemedView>

      {/* Followed Series Grid */}
      <ThemedView style={styles.section} type="backgroundElement">
        <ThemedView style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>
            Followed Series ({followed.length})
          </ThemedText>
        </ThemedView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.gridContainer}
          snapToInterval={140 + Spacing.three}
          decelerationRate="fast"
        >
          {comics.map((comic, index) => {
            const bookmark = bookmarks[comic.canonicalId];
            return (
              <View key={`${comic.canonicalId}-${index}`} style={styles.gridItem}>
                <ComicCard
                  comic={comic}
                  onPress={() => router.push(`/comic/${comic.canonicalId}`)}
                  variant="grid"
                />
                {bookmark && (
                  <TouchableOpacity
                    style={styles.continueBadge}
                    onPress={() => {
                      const chapter = getContinueReadingChapter(comic);
                      if (chapter) {
                        router.push({
                          pathname: '/reader',
                          params: {
                            canonicalId: comic.canonicalId,
                            chapterId: chapter.id,
                            chapterNumber: chapter.number,
                            sourceId: bookmark.sourceId,
                            comicId: comic.sources.find(s => s.sourceId === bookmark.sourceId)?.comicId || '',
                            title: comic.title,
                            initialPageIndex: bookmark.pageIndex,
                            initialScrollPercent: bookmark.scrollPercent,
                          },
                        });
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <ThemedText style={styles.continueBadgeText}>
                      Continue Ch. {bookmark.chapterNumber}
                    </ThemedText>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.unfollowButton}
                  onPress={() => handleUnfollow(comic.canonicalId, comic.title)}
                >
                  <ThemedText style={styles.unfollowButtonText}>✕</ThemedText>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      </ThemedView>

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
    gap: Spacing.five,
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
  section: {
    gap: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  continueContainer: {
    paddingRight: Spacing.four,
    gap: Spacing.three,
  },
  continueCard: {
    width: 160,
    aspectRatio: 2/3,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  continueCover: {
    ...StyleSheet.absoluteFill,
  },
  continueGradient: {
    ...StyleSheet.absoluteFill,
  },
  continueInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.three,
  },
  continueTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: Spacing.half,
  },
  continueChapter: {
    color: '#208AEF',
    fontSize: 11,
    fontWeight: '500',
  },
  gridContainer: {
    paddingRight: Spacing.four,
    gap: Spacing.three,
  },
  gridItem: {
    position: 'relative',
    width: 140,
  },
  continueBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: '#208AEF',
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: 6,
    alignItems: 'center',
  },
  continueBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  unfollowButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  unfollowButtonText: {
    color: '#fff',
    fontSize: 14,
  },
  bottomSpacer: {
    height: Spacing.four,
  },
});