// Home Screen - Main discovery screen

import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { Comic } from '@/types';
import { useHomeData } from '@/hooks/useComics';
import { ComicCard } from '@/components/ui/ComicCard';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, BottomTabInset } from '@/constants/theme';

export default function HomeScreen() {
  const { popular, latest, loading, error, refresh } = useHomeData();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const renderSection = (title: string, comics: Comic[], variant: 'grid' | 'list' = 'grid', seeAllRoute?: string) => {
    if (comics.length === 0) return null;
    
    return (
      <ThemedView style={styles.section} type="backgroundElement">
        <ThemedView style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
          {seeAllRoute && (
            <TouchableOpacity onPress={() => router.push(seeAllRoute)}>
              <ThemedText style={styles.seeAllText}>See all</ThemedText>
            </TouchableOpacity>
          )}
        </ThemedView>
        {variant === 'grid' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.gridContainer}
            snapToInterval={140 + Spacing.three}
            decelerationRate="fast"
          >
            {comics.map((comic, index) => (
              <ComicCard
                key={`${comic.canonicalId}-${index}`}
                comic={comic}
                onPress={() => router.push(`/comic/${comic.canonicalId}`)}
                variant="grid"
              />
            ))}
          </ScrollView>
        ) : (
          <View style={styles.listContainer}>
            {comics.map((comic, index) => (
              <ComicCard
                key={`${comic.canonicalId}-${index}`}
                comic={comic}
                onPress={() => router.push(`/comic/${comic.canonicalId}`)}
                variant="list"
              />
            ))}
          </View>
        )}
      </ThemedView>
    );
  };

  if (loading && popular.length === 0) {
    return (
      <ThemedView style={styles.loadingContainer} type="backgroundElement">
        <ThemedText style={styles.loadingText}>Loading...</ThemedText>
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
      {/* Hero / Featured */}
      {popular.length > 0 && (
        <ThemedView style={styles.heroSection} type="backgroundElement">
          <TouchableOpacity
            onPress={() => router.push(`/comic/${popular[0].canonicalId}`)}
            style={styles.heroCard}
            activeOpacity={0.9}
          >
            <ExpoImage
              source={{ uri: popular[0].coverUrl }}
              style={styles.heroImage}
              contentFit="cover"
              placeholder="blur"
              transition={300}
            />
            <View style={styles.heroGradient} />
            <View style={styles.heroContent}>
              <ThemedText style={styles.heroTitle} numberOfLines={1}>{popular[0].title}</ThemedText>
              <ThemedView style={styles.heroMeta}>
                {popular[0].genres.slice(0, 3).map((genre, i) => (
                  <ThemedText key={i} style={styles.heroGenre}>{genre}</ThemedText>
                ))}
              </ThemedView>
              <ThemedText style={styles.heroAction}>Start Reading →</ThemedText>
            </View>
          </TouchableOpacity>
        </ThemedView>
      )}

      {/* Popular */}
      {renderSection('Popular', popular.slice(1, 11), 'grid', '/search?tab=popular')}

      {/* Latest Updates */}
      {renderSection('Latest Updates', latest.slice(0, 10), 'list', '/search?tab=latest')}

      {/* Continue Reading - would come from storage */}
      {/* This would be populated from useLastReadComic hook */}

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
    fontSize: 20,
    fontWeight: '700',
  },
  seeAllText: {
    color: '#208AEF',
    fontSize: 14,
    fontWeight: '500',
  },
  gridContainer: {
    paddingRight: Spacing.four,
    gap: Spacing.three,
  },
  listContainer: {
    gap: Spacing.two,
  },
  heroSection: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  heroCard: {
    aspectRatio: 16/9,
    position: 'relative',
  },
  heroImage: {
    ...StyleSheet.absoluteFill,
  },
  heroGradient: {
    ...StyleSheet.absoluteFill,
  },
  heroContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.four,
  },
  heroTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    marginBottom: Spacing.two,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  heroMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  heroGenre: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 20,
  },
  heroAction: {
    color: '#208AEF',
    fontSize: 14,
    fontWeight: '600',
  },
  bottomSpacer: {
    height: Spacing.four,
  },
});