// Comic Card Component

import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Comic } from '@/types';
import { Spacing } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

interface ComicCardProps {
  comic: Comic;
  onPress: () => void;
  variant?: 'grid' | 'list' | 'featured';
  showSource?: boolean;
}

export const ComicCard: React.FC<ComicCardProps> = ({
  comic,
  onPress,
  variant = 'grid',
  showSource = true,
}) => {
  const primarySource = comic.sources[0];
  const sourceName = primarySource?.sourceId === 'komikku' ? 'Komiku' : 
                     primarySource?.sourceId === 'mangadex' ? 'MangaDex' : 
                     primarySource?.sourceId || '';

  const styles = StyleSheet.create({
    container: {
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: '#1a1a1a',
    },
    grid: {
      width: 140,
      aspectRatio: 2/3,
    },
    list: {
      flexDirection: 'row',
      height: 100,
      width: '100%',
    },
    featured: {
      width: '100%',
      aspectRatio: 16/9,
      borderRadius: 16,
    },
    cover: {
      ...StyleSheet.absoluteFill,
    },
    gradient: {
      ...StyleSheet.absoluteFill,
    },
    content: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      padding: Spacing.three,
    },
    listContent: {
      flex: 1,
      padding: Spacing.three,
      justifyContent: 'center',
    },
    title: {
      color: '#fff',
      fontSize: variant === 'grid' ? 12 : variant === 'list' ? 14 : 18,
      fontWeight: '600',
      marginBottom: Spacing.half,
      lineHeight: variant === 'grid' ? 16 : 20,
    },
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.two,
    },
    metaText: {
      color: '#aaa',
      fontSize: variant === 'grid' ? 10 : 12,
    },
    chapterCount: {
      color: '#208AEF',
      fontSize: variant === 'grid' ? 10 : 12,
      fontWeight: '500',
    },
  });

  if (variant === 'grid') {
    return (
      <TouchableOpacity style={[styles.container, styles.grid]} onPress={onPress} activeOpacity={0.8}>
        <ExpoImage
          source={{ uri: comic.coverUrl }}
          style={styles.cover}
          contentFit="cover"
          placeholder="blur"
          transition={200}
        />
        <View style={styles.gradient} />
        <View style={styles.content}>
          <ThemedText style={styles.title} numberOfLines={2}>{comic.title}</ThemedText>
          <View style={styles.meta}>
            {showSource && sourceName && (
              <ThemedText style={[styles.metaText, styles.chapterCount]}>{sourceName}</ThemedText>
            )}
            {comic.chapterCount && (
              <ThemedText style={styles.metaText}>{comic.chapterCount} chapters</ThemedText>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (variant === 'list') {
    return (
      <TouchableOpacity style={[styles.container, styles.list]} onPress={onPress} activeOpacity={0.8}>
        <ExpoImage
          source={{ uri: comic.coverUrl }}
          style={{ width: 70, height: '100%', borderRadius: 8 }}
          contentFit="cover"
          placeholder="blur"
          transition={200}
        />
        <View style={styles.listContent}>
          <ThemedText style={styles.title} numberOfLines={2}>{comic.title}</ThemedText>
          <View style={styles.meta}>
            {showSource && sourceName && (
              <ThemedText style={[styles.metaText, styles.chapterCount]}>{sourceName}</ThemedText>
            )}
            {comic.genres.length > 0 && (
              <ThemedText style={styles.metaText}>{comic.genres.slice(0, 3).join(', ')}</ThemedText>
            )}
            {comic.chapterCount && (
              <ThemedText style={styles.metaText}>{comic.chapterCount} chapters</ThemedText>
            )}
            {comic.status && (
              <ThemedText style={[styles.metaText, { color: comic.status === 'ongoing' ? '#4ade80' : '#f87171' }]}>
                {comic.status}
              </ThemedText>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // Featured variant
  return (
    <TouchableOpacity style={[styles.container, styles.featured]} onPress={onPress} activeOpacity={0.8}>
      <ExpoImage
        source={{ uri: comic.coverUrl }}
        style={styles.cover}
        contentFit="cover"
        placeholder="blur"
        transition={200}
      />
      <View style={styles.gradient} />
      <View style={styles.content}>
        <ThemedText style={styles.title} numberOfLines={1}>{comic.title}</ThemedText>
        <View style={styles.meta}>
          {showSource && sourceName && (
            <ThemedText style={[styles.metaText, styles.chapterCount]}>{sourceName}</ThemedText>
          )}
          {comic.genres.length > 0 && (
            <ThemedText style={styles.metaText}>{comic.genres.slice(0, 3).join(', ')}</ThemedText>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default ComicCard;