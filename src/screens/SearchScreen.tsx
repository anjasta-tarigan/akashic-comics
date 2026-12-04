// Search Screen

import React, { useState, useEffect, useCallback } from 'react';
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, Keyboard, FlatList } from 'react-native';
import { useSearch } from '@/hooks/useComics';
import { ComicCard } from '@/components/ui/ComicCard';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, BottomTabInset } from '@/constants/theme';
import { router } from 'expo-router';

export default function SearchScreen() {
  const { results, loading, error, hasMore, search, loadMore, clear } = useSearch();
  const [searchText, setSearchText] = useState('');
  const [activeTab, setActiveTab] = useState<'search' | 'popular' | 'latest'>('search');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchText);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    if (debouncedQuery && activeTab === 'search') {
      search(debouncedQuery, 1);
    } else if (!debouncedQuery) {
      clear();
    }
  }, [debouncedQuery, activeTab, search, clear]);

  const handleTabPress = useCallback((tab: 'search' | 'popular' | 'latest') => {
    setActiveTab(tab);
    if (tab !== 'search') {
      search('', 1); // Will fetch popular/latest in useSearch
    }
  }, [search]);

  if (activeTab !== 'search') {
    // For popular/latest tabs, we'd need separate hooks or modify useSearch
    return (
      <ThemedView style={styles.container} type="backgroundElement">
        <ThemedText style={styles.comingSoon}>Popular/Latest tabs coming soon</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container} type="backgroundElement">
      {/* Search Bar */}
      <ThemedView style={styles.searchBarContainer} type="backgroundElement">
        <TextInput
          style={styles.searchInput}
          placeholder="Search comics..."
          value={searchText}
          onChangeText={setSearchText}
          placeholderTextColor="#888"
          autoFocus
          onSubmitEditing={Keyboard.dismiss}
        />
        {searchText && (
          <TouchableOpacity style={styles.clearButton} onPress={() => { setSearchText(''); clear(); Keyboard.dismiss(); }}>
            <ThemedText style={styles.clearButtonText}>✕</ThemedText>
          </TouchableOpacity>
        )}
      </ThemedView>

      {/* Tab Bar */}
      <ThemedView style={styles.tabBar} type="backgroundElement">
        {['search', 'popular', 'latest'].map(tab => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tabButton,
              activeTab === tab && styles.tabButtonActive,
            ]}
            onPress={() => handleTabPress(tab as any)}
          >
            <ThemedText style={[
              styles.tabButtonText,
              activeTab === tab && styles.tabButtonTextActive,
            ]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </ThemedView>

      {/* Results */}
      <ScrollView
        style={styles.resultsContainer}
        contentContainerStyle={styles.resultsContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {loading && results.length === 0 && (
          <ThemedView style={styles.loadingState} type="backgroundElement">
            <ThemedText style={styles.loadingText}>Searching...</ThemedText>
          </ThemedView>
        )}

        {error && (
          <ThemedView style={styles.errorState} type="backgroundElement">
            <ThemedText style={styles.errorText}>{error}</ThemedText>
          </ThemedView>
        )}

        {!loading && !error && results.length === 0 && searchText && (
          <ThemedView style={styles.emptyState} type="backgroundElement">
            <ThemedText style={styles.emptyText}>{`No results for "${searchText}"`}</ThemedText>
          </ThemedView>
        )}

        {!loading && !error && results.length === 0 && !searchText && (
          <ThemedView style={styles.emptyState} type="backgroundElement">
            <ThemedText style={styles.emptyText}>Search for comics, manhwa, or manhua</ThemedText>
          </ThemedView>
        )}

        {results.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.gridContainer}
            snapToInterval={140 + Spacing.three}
            decelerationRate="fast"
          >
            {results.map((comic, index) => (
              <ComicCard
                key={`${comic.canonicalId}-${index}`}
                comic={comic}
                onPress={() => router.push(`/comic/${comic.canonicalId}`)}
                variant="grid"
              />
            ))}
          </ScrollView>
        )}

        {hasMore && !loading && (
          <TouchableOpacity style={styles.loadMoreButton} onPress={loadMore}>
            <ThemedText style={styles.loadMoreButtonText}>Load More</ThemedText>
          </TouchableOpacity>
        )}

        {hasMore && loading && (
          <ThemedView style={styles.loadMoreIndicator} type="backgroundElement">
            <ThemedText style={styles.loadingText}>Loading more...</ThemedText>
          </ThemedView>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    color: '#fff',
    fontSize: 16,
  },
  clearButton: {
    padding: Spacing.two,
  },
  clearButtonText: {
    color: '#888',
    fontSize: 20,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  tabButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 20,
  },
  tabButtonActive: {
    backgroundColor: '#208AEF',
  },
  tabButtonText: {
    color: '#888',
    fontSize: 13,
    fontWeight: '500',
  },
  tabButtonTextActive: {
    color: '#fff',
  },
  resultsContainer: {
    flex: 1,
  },
  resultsContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.four,
  },
  loadingState: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
  },
  loadingText: {
    color: '#888',
    fontSize: 16,
  },
  errorState: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
  },
  errorText: {
    color: '#f87171',
    fontSize: 16,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.six,
  },
  emptyText: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
  },
  gridContainer: {
    paddingRight: Spacing.four,
    gap: Spacing.three,
  },
  loadMoreIndicator: {
    paddingVertical: Spacing.four,
    alignItems: 'center',
  },
  loadMoreButton: {
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    backgroundColor: '#208AEF',
    borderRadius: 8,
    alignSelf: 'center',
  },
  loadMoreButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  comingSoon: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
    color: '#888',
    fontSize: 16,
  },
});