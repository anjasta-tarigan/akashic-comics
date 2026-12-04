// Comic Detail Screen

import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Alert, Platform, useColorScheme } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { Comic, Chapter } from '@/types';
import { useComicDetail } from '@/hooks/useComics';
import { useFollowedSeries, useIsFollowing } from '@/hooks/useStorage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, BottomTabInset } from '@/constants/theme';

export default function ComicDetailScreen() {
  const { canonicalId } = useLocalSearchParams<{ canonicalId: string }>();
  const { comic, loading, error } = useComicDetail(canonicalId || null);
  const { follow, unfollow } = useFollowedSeries();
  const { following, toggle } = useIsFollowing(canonicalId || '');
  const colorScheme = useColorScheme();
  const [selectedSource, setSelectedSource] = useState<string>('');
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [showAllChapters, setShowAllChapters] = useState(false);

  // Select default source (highest priority)
  useEffect(() => {
    if (comic && comic.sources.length > 0) {
      const primary = comic.sources.sort((a, b) => 
        (b.chapterCount || 0) - (a.chapterCount || 0)
      )[0];
      setSelectedSource(primary.sourceId);
    }
  }, [comic]);

  if (loading && !comic) {
    return (
      <ThemedView style={styles.loadingContainer} type="backgroundElement">
        <ThemedText style={styles.loadingText}>Loading...</ThemedText>
      </ThemedView>
    );
  }

  if (error || !comic) {
    return (
      <ThemedView style={styles.errorContainer} type="backgroundElement">
        <ThemedText style={styles.errorText}>Failed to load comic</ThemedText>
        <TouchableOpacity style={styles.retryButton} onPress={() => router.back()}>
          <ThemedText style={styles.retryButtonText}>Go Back</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  // Get chapters for selected source
  const chapters = (comic as any)[`chapters_${selectedSource}`] as Chapter[] || [];
  const displayChapters = showAllChapters ? chapters : chapters.slice(0, 20);
  const primarySource = comic.sources.find(s => s.sourceId === selectedSource) || comic.sources[0];

  const handleFollowToggle = async () => {
    if (following) {
      await unfollow(comic.canonicalId);
    } else {
      await follow({
        comicId: primarySource.comicId,
        canonicalId: comic.canonicalId,
        sourceId: primarySource.sourceId,
        followedAt: new Date().toISOString(),
        notifyEnabled: true,
      });
    }
  };

  const handleReadLatest = () => {
    if (chapters.length > 0) {
      const latest = chapters[chapters.length - 1];
      router.push({
        pathname: '/reader',
        params: {
          canonicalId: comic.canonicalId,
          chapterId: latest.id,
          chapterNumber: latest.number,
          sourceId: selectedSource,
          comicId: primarySource.comicId,
          title: comic.title,
        },
      });
    }
  };

  const handleReadFirst = () => {
    if (chapters.length > 0) {
      const first = chapters[0];
      router.push({
        pathname: '/reader',
        params: {
          canonicalId: comic.canonicalId,
          chapterId: first.id,
          chapterNumber: first.number,
          sourceId: selectedSource,
          comicId: primarySource.comicId,
          title: comic.title,
        },
      });
    }
  };

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Header with Cover */}
      <ThemedView style={styles.header} type="backgroundElement">
        <ExpoImage
          source={{ uri: comic.coverUrl }}
          style={styles.cover}
          contentFit="cover"
          placeholder="blur"
          transition={300}
        />
        <View style={styles.coverGradient} />
        <ThemedView style={styles.coverInfo} type="backgroundElement">
          <ThemedText style={styles.title} numberOfLines={2}>{comic.title}</ThemedText>
          
          <ThemedView style={styles.metaRow}>
            {comic.status && (
              <ThemedView style={[
                styles.statusBadge,
                { backgroundColor: comic.status === 'ongoing' ? '#166534' : '#7f1d1d' },
              ]}>
                <ThemedText style={styles.statusText}>
                  {comic.status.charAt(0).toUpperCase() + comic.status.slice(1)}
                </ThemedText>
              </ThemedView>
            )}
            {comic.type && (
              <ThemedView style={styles.typeBadge}>
                <ThemedText style={styles.typeText}>{comic.type.toUpperCase()}</ThemedText>
              </ThemedView>
            )}
            {comic.year && (
              <ThemedView style={styles.typeBadge}>
                <ThemedText style={styles.typeText}>{comic.year}</ThemedText>
              </ThemedView>
            )}
          </ThemedView>

          {comic.genres.length > 0 && (
            <ThemedView style={styles.genresRow}>
              {comic.genres.slice(0, 6).map((genre, i) => (
                <ThemedView key={i} style={styles.genreBadge}>
                  <ThemedText style={styles.genreText}>{genre}</ThemedText>
                </ThemedView>
              ))}
            </ThemedView>
          )}

          <ThemedView style={styles.statsRow}>
            <ThemedView style={styles.stat}>
              <ThemedText style={styles.statValue}>{chapters.length}</ThemedText>
              <ThemedText style={styles.statLabel}>Chapters</ThemedText>
            </ThemedView>
            <ThemedView style={styles.stat}>
              <ThemedText style={styles.statValue}>
                {comic.followCount ? `${(comic.followCount/1000).toFixed(1)}k` : '—'}
              </ThemedText>
              <ThemedText style={styles.statLabel}>Follows</ThemedText>
            </ThemedView>
            <ThemedView style={styles.stat}>
              <ThemedText style={styles.statValue}>
                {comic.rating ? comic.rating.toFixed(1) : '—'}
              </ThemedText>
              <ThemedText style={styles.statLabel}>Rating</ThemedText>
            </ThemedView>
          </ThemedView>

          {/* Action Buttons */}
          <ThemedView style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionButton, styles.actionButtonPrimary]}
              onPress={handleReadLatest}
              disabled={chapters.length === 0}
            >
              <ThemedText style={styles.actionButtonText}>
                {following ? 'Continue Reading' : 'Start Reading'}
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleFollowToggle}
            >
              <ThemedText style={styles.actionButtonText}>
                {following ? 'Following' : 'Follow'}
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleReadFirst}
              disabled={chapters.length === 0}
            >
              <ThemedText style={styles.actionButtonText}>
                Ch. 1
              </ThemedText>
            </TouchableOpacity>
          </ThemedView>

          {/* Source Selector */}
          {comic.sources.length > 1 && (
            <ThemedView style={styles.sourceSelector} type="backgroundElement">
              <ThemedText style={styles.sourceLabel}>Source:</ThemedText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {comic.sources.map(source => (
                  <TouchableOpacity
                    key={source.sourceId}
                    style={[
                      styles.sourceButton,
                      selectedSource === source.sourceId && styles.sourceButtonActive,
                    ]}
                    onPress={() => setSelectedSource(source.sourceId)}
                  >
                    <ThemedText style={[
                      styles.sourceButtonText,
                      selectedSource === source.sourceId && styles.sourceButtonTextActive,
                    ]}>
                      {source.sourceId === 'komikku' ? 'Komiku' : source.sourceId === 'mangadex' ? 'MangaDex' : source.sourceId}
                      {' '}
                      <ThemedText style={styles.sourceChapterCount}>
                        ({source.chapterCount} ch)
                      </ThemedText>
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </ThemedView>
          )}
        </ThemedView>
      </ThemedView>

      {/* Description */}
      {comic.description && (
        <ThemedView style={styles.section} type="backgroundElement">
          <ThemedText style={styles.sectionTitle}>Description</ThemedText>
          <ThemedText
            style={styles.description}
            numberOfLines={expandedDesc ? 0 : 4}
            onPress={() => setExpandedDesc(!expandedDesc)}
          >
            {comic.description}
            {!expandedDesc && ' ...'}
            {expandedDesc && ' Show less'}
          </ThemedText>
        </ThemedView>
      )}

      {/* Chapter List */}
      <ThemedView style={styles.section} type="backgroundElement">
        <ThemedView style={styles.chapterHeader}>
          <ThemedText style={styles.sectionTitle}>
            Chapters ({chapters.length})
          </ThemedText>
          {chapters.length > 20 && (
            <TouchableOpacity onPress={() => setShowAllChapters(!showAllChapters)}>
              <ThemedText style={styles.toggleChapters}>
                {showAllChapters ? 'Show less' : 'Show all'}
              </ThemedText>
            </TouchableOpacity>
          )}
        </ThemedView>

        {displayChapters.length === 0 ? (
          <ThemedText style={styles.noChapters}>No chapters available</ThemedText>
        ) : (
          <View style={styles.chapterList}>
            {displayChapters.slice().reverse().map((chapter, index) => (
              <TouchableOpacity
                key={chapter.id}
                style={styles.chapterItem}
                onPress={() => router.push({
                  pathname: '/reader',
                  params: {
                    canonicalId: comic.canonicalId,
                    chapterId: chapter.id,
                    chapterNumber: chapter.number,
                    sourceId: selectedSource,
                    comicId: primarySource.comicId,
                    title: comic.title,
                  },
                })}
                activeOpacity={0.8}
              >
                <ThemedView style={styles.chapterInfo}>
                  <ThemedText style={styles.chapterTitle}>
                    {chapter.title ? `Ch. ${chapter.number}: ${chapter.title}` : `Ch. ${chapter.number}`}
                  </ThemedText>
                  <ThemedText style={styles.chapterDate}>
                    {new Date(chapter.publishedAt).toLocaleDateString()}
                  </ThemedText>
                </ThemedView>
                <ThemedText style={styles.chapterArrow}>›</ThemedText>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ThemedView>

      {/* Info */}
      <ThemedView style={styles.section} type="backgroundElement">
        <ThemedText style={styles.sectionTitle}>Information</ThemedText>
        <ThemedView style={styles.infoGrid}>
          {comic.author && (
            <ThemedView style={styles.infoItem}>
              <ThemedText style={styles.infoLabel}>Author</ThemedText>
              <ThemedText style={styles.infoValue}>{comic.author}</ThemedText>
            </ThemedView>
          )}
          {comic.artist && (
            <ThemedView style={styles.infoItem}>
              <ThemedText style={styles.infoLabel}>Artist</ThemedText>
              <ThemedText style={styles.infoValue}>{comic.artist}</ThemedText>
            </ThemedView>
          )}
          <ThemedView style={styles.infoItem}>
            <ThemedText style={styles.infoLabel}>Type</ThemedText>
            <ThemedText style={styles.infoValue}>{comic.type}</ThemedText>
          </ThemedView>
          <ThemedView style={styles.infoItem}>
            <ThemedText style={styles.infoLabel}>Status</ThemedText>
            <ThemedText style={styles.infoValue}>
              {comic.status.charAt(0).toUpperCase() + comic.status.slice(1)}
            </ThemedText>
          </ThemedView>
        </ThemedView>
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
    paddingBottom: BottomTabInset + Spacing.four,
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  errorText: {
    color: '#f87171',
    fontSize: 16,
    marginBottom: Spacing.four,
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
  header: {
    height: 320,
    position: 'relative',
  },
  cover: {
    ...StyleSheet.absoluteFill,
  },
  coverGradient: {
    ...StyleSheet.absoluteFill,
  },
  coverInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.four,
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    marginBottom: Spacing.two,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  metaRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  statusBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 12,
  },
  statusText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  typeBadge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 12,
  },
  typeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '500',
  },
  genresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  genreBadge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 12,
  },
  genreText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.four,
    paddingVertical: Spacing.three,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
  },
  stat: {
    alignItems: 'center',
  },
  statValue: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    color: '#888',
    fontSize: 11,
    marginTop: Spacing.half,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  actionButton: {
    flex: 1,
    paddingVertical: Spacing.three,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  actionButtonPrimary: {
    backgroundColor: '#208AEF',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  sourceSelector: {
    marginTop: Spacing.three,
  },
  sourceLabel: {
    color: '#888',
    fontSize: 12,
    marginBottom: Spacing.two,
  },
  sourceButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginRight: Spacing.two,
  },
  sourceButtonActive: {
    backgroundColor: '#208AEF',
  },
  sourceButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  sourceButtonTextActive: {
    color: '#fff',
  },
  sourceChapterCount: {
    color: '#888',
    fontSize: 11,
    fontWeight: '400',
  },
  section: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: Spacing.three,
  },
  description: {
    color: '#ddd',
    fontSize: 14,
    lineHeight: 22,
  },
  chapterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  toggleChapters: {
    color: '#208AEF',
    fontSize: 13,
    fontWeight: '500',
  },
  noChapters: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
  chapterList: {
    gap: Spacing.one,
  },
  chapterItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 8,
  },
  chapterInfo: {
    flex: 1,
  },
  chapterTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  chapterDate: {
    color: '#666',
    fontSize: 11,
    marginTop: Spacing.half,
  },
  chapterArrow: {
    color: '#444',
    fontSize: 20,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  infoItem: {
    flex: 1,
    minWidth: '45%',
  },
  infoLabel: {
    color: '#666',
    fontSize: 12,
    marginBottom: Spacing.half,
  },
  infoValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  bottomSpacer: {
    height: Spacing.four,
  },
});