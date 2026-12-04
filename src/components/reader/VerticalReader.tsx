// Vertical Scroll Comic Reader with Full Chapter Preload

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Dimensions, ActivityIndicator, TouchableOpacity, Text, SafeAreaView, Platform, ScrollViewInstance } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Page, ReaderSettings } from '@/types';
import { getReaderSettings, setLastReadComic } from '@/storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface VerticalReaderProps {
  pages: Page[];
  comicId: string;
  canonicalId: string;
  title: string;
  chapterId: string;
  chapterNumber: string;
  sourceId: string;
  initialPageIndex?: number;
  initialScrollPercent?: number;
  onExit: () => void;
  onPageChange?: (pageIndex: number, scrollPercent: number) => void;
}

export const VerticalReader: React.FC<VerticalReaderProps> = ({
  pages,
  comicId,
  canonicalId,
  title,
  chapterId,
  chapterNumber,
  sourceId,
  initialPageIndex = 0,
  initialScrollPercent = 0,
  onExit,
  onPageChange,
}) => {
  const [settings] = useState<ReaderSettings>(getReaderSettings());
  const [currentPageIndex, setCurrentPageIndex] = useState(initialPageIndex);
  const [scrollPercent, setScrollPercent] = useState(initialScrollPercent);
  const [showControls, setShowControls] = useState(true);
  const [loadingPages, setLoadingPages] = useState<Set<number>>(new Set(pages.map((_, i) => i)));
  const [errorPages, setErrorPages] = useState<Set<number>>(new Set());
  
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const lastSaveTime = useRef(0);
  const saveThrottleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageHeightsRef = useRef<number[]>([]);
  const totalHeightRef = useRef(0);
  const initialScrolledRef = useRef(false);

  // Save reading position - defined before handleScroll
  const saveReadingPosition = useCallback((pageIndex: number, percent: number) => {
    setLastReadComic({
      canonicalId,
      title,
      coverUrl: pages[0]?.url || '',
      chapterId,
      chapterNumber,
      pageIndex,
      scrollPercent: percent,
      sourceId,
      updatedAt: new Date().toISOString(),
    });
  }, [canonicalId, title, pages, chapterId, chapterNumber, sourceId]);

  // Handle scroll to track current page and scroll position
  const handleScroll = useCallback((event: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const y = contentOffset.y;
    const height = layoutMeasurement.height;
    const contentHeight = contentSize.height;

    // Calculate scroll percent
    const percent = contentHeight > height ? (y / (contentHeight - height)) * 100 : 0;
    setScrollPercent(Math.min(100, Math.max(0, percent)));

    // Determine current page based on scroll position
    let accumulated = 0;
    let newPageIndex = 0;
    for (let i = 0; i < pageHeightsRef.current.length; i++) {
      accumulated += pageHeightsRef.current[i];
      if (y + height / 2 < accumulated) {
        newPageIndex = i;
        break;
      }
      newPageIndex = i;
    }

    if (newPageIndex !== currentPageIndex) {
      setCurrentPageIndex(newPageIndex);
    }

    // Throttled save
    const now = Date.now();
    if (now - lastSaveTime.current > 5000) { // Save every 5 seconds
      lastSaveTime.current = now;
      saveReadingPosition(newPageIndex, percent);
    } else if (saveThrottleRef.current) {
      clearTimeout(saveThrottleRef.current);
      saveThrottleRef.current = setTimeout(() => {
        lastSaveTime.current = Date.now();
        saveReadingPosition(newPageIndex, percent);
      }, 5000);
    }

    onPageChange?.(newPageIndex, percent);
  }, [currentPageIndex, onPageChange, saveReadingPosition]);

  // Handle image load to track heights
  const handleImageLoad = useCallback((index: number, height: number) => {
    pageHeightsRef.current[index] = height;
    totalHeightRef.current = pageHeightsRef.current.reduce((a, b) => a + b, 0);
    setLoadingPages(prev => {
      const next = new Set(prev);
      next.delete(index);
      return next;
    });
  }, []);

  const handleImageError = useCallback((index: number) => {
    setErrorPages(prev => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });
    setLoadingPages(prev => {
      const next = new Set(prev);
      next.delete(index);
      return next;
    });
  }, []);

  // Tap to toggle controls
  const handleTap = useCallback(() => {
    setShowControls(prev => !prev);
  }, []);

  // Navigation
  const goToPage = useCallback((index: number) => {
    if (index < 0 || index >= pages.length) return;
    const targetY = pageHeightsRef.current.slice(0, index).reduce((a, b) => a + b, 0);
    scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
  }, [pages.length]);

  const goToNextChapter = useCallback(() => {
    console.log('Next chapter requested');
  }, []);

  const goToPrevChapter = useCallback(() => {
    console.log('Previous chapter requested');
  }, []);

  // Preload all images on mount
  useEffect(() => {
    if (settings.preloadAllImages) {
      setLoadingPages(new Set(pages.map((_, i) => i)));
    }
  }, [pages, settings.preloadAllImages]);

  // Scroll to initial position
  useEffect(() => {
    if (initialScrolledRef.current) return;
    if (totalHeightRef.current > 0) {
      if (initialScrollPercent > 0) {
        const targetY = (totalHeightRef.current * initialScrollPercent) / 100;
        scrollViewRef.current?.scrollTo({ y: targetY, animated: false });
      } else if (initialPageIndex > 0) {
        const targetY = pageHeightsRef.current.slice(0, initialPageIndex).reduce((a, b) => a + b, 0);
        scrollViewRef.current?.scrollTo({ y: targetY, animated: false });
      }
      initialScrolledRef.current = true;
    }
  }, [initialPageIndex, initialScrollPercent]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (saveThrottleRef.current) {
        clearTimeout(saveThrottleRef.current);
      }
      // Final save
      saveReadingPosition(currentPageIndex, scrollPercent);
    };
  }, [currentPageIndex, scrollPercent, saveReadingPosition]);

  if (pages.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No pages to display</Text>
          <TouchableOpacity style={styles.exitButton} onPress={onExit}>
            <Text style={styles.exitButtonText}>Exit</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Controls */}
      {showControls && (
        <View style={styles.topControls}>
          <TouchableOpacity style={styles.controlButton} onPress={onExit}>
            <Text style={styles.controlText}>✕</Text>
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.chapterTitle}>{title}</Text>
            <Text style={styles.chapterNumber}>Ch. {chapterNumber}</Text>
          </View>
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              {currentPageIndex + 1} / {pages.length}
            </Text>
          </View>
        </View>
      )}

      {/* Reader ScrollView */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        bounces={false}
        onTouchStart={handleTap}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
      >
        {pages.map((page, index) => (
          <View key={page.url} style={styles.pageWrapper} onLayout={e => {
            const h = e.nativeEvent.layout.height;
            if (h > 0) handleImageLoad(index, h);
          }}>
            {settings.preloadAllImages || loadingPages.has(index) ? (
              <ExpoImage
                source={{ uri: page.url }}
                style={[
                  styles.pageImage,
                  settings.fitWidth && { width: SCREEN_WIDTH },
                ]}
                contentFit={settings.fitWidth ? 'cover' : 'contain'}
                transition={200}
                placeholder={settings.backgroundColor}
                onLoadEnd={() => handleImageLoad(index, 0)}
                onError={() => handleImageError(index)}
              />
            ) : (
              <View style={[styles.pagePlaceholder, { backgroundColor: settings.backgroundColor }]}>
                <ActivityIndicator size="large" color="#666" />
              </View>
            )}
            
            {errorPages.has(index) && (
              <View style={styles.errorOverlay}>
                <Text style={styles.errorText}>Failed to load image</Text>
                <TouchableOpacity style={styles.retryButton} onPress={() => {
                  setErrorPages(prev => { const n = new Set(prev); n.delete(index); return n; });
                  setLoadingPages(prev => { const n = new Set(prev); n.add(index); return n; });
                }}>
                  <Text style={styles.retryButtonText}>Retry</Text>
                </TouchableOpacity>
              </View>
            )}

            {loadingPages.has(index) && !errorPages.has(index) && (
              <View style={[styles.loadingOverlay, { backgroundColor: settings.backgroundColor }]}>
                <ActivityIndicator size="large" color="#888" />
                <Text style={styles.loadingText}>Loading...</Text>
              </View>
            )}
          </View>
        ))}

        {/* Bottom padding for last page */}
        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Bottom Controls */}
      {showControls && (
        <View style={styles.bottomControls}>
          <TouchableOpacity 
            style={[styles.navButton, currentPageIndex === 0 && styles.navButtonDisabled]} 
            onPress={goToPrevChapter}
            disabled={currentPageIndex === 0}
          >
            <Text style={styles.navButtonText}>← Prev Chapter</Text>
          </TouchableOpacity>
          
          <View style={styles.pageIndicator}>
            {settings.showPageNumbers && (
              <Text style={styles.pageIndicatorText}>
                Page {currentPageIndex + 1} of {pages.length}
              </Text>
            )}
            <Text style={styles.scrollPercentText}>
              {Math.round(scrollPercent)}%
            </Text>
          </View>

          <TouchableOpacity 
            style={[styles.navButton, styles.navButtonNext]} 
            onPress={goToNextChapter}
          >
            <Text style={styles.navButtonText}>Next Chapter →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Tap area for controls toggle */}
      <TouchableOpacity
        style={styles.tapOverlay}
        onPress={handleTap}
        onPressIn={() => {}}
        onPressOut={() => {}}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    alignItems: 'center',
  },
  pageWrapper: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
  },
  pageImage: {
    width: SCREEN_WIDTH,
  },
  pagePlaceholder: {
    width: SCREEN_WIDTH,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  loadingText: {
    color: '#888',
    marginTop: 8,
    fontSize: 14,
  },
  errorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    zIndex: 2,
    padding: 20,
  },
  errorText: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: '#208AEF',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  topControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 24,
    paddingBottom: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    zIndex: 10,
  },
  bottomControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    paddingTop: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    zIndex: 10,
  },
  controlButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '300',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  chapterTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  chapterNumber: {
    color: '#aaa',
    fontSize: 12,
  },
  progressContainer: {
    width: 44,
  },
  progressText: {
    color: '#fff',
    fontSize: 12,
    textAlign: 'right',
  },
  navButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    alignItems: 'center',
  },
  navButtonDisabled: {
    opacity: 0.4,
  },
  navButtonNext: {
    marginLeft: 12,
  },
  navButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  pageIndicator: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  pageIndicatorText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  scrollPercentText: {
    color: '#888',
    fontSize: 12,
  },
  tapOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
  },
  bottomPadding: {
    height: 100,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    color: '#fff',
    fontSize: 18,
    marginBottom: 24,
    textAlign: 'center',
  },
  exitButton: {
    backgroundColor: '#208AEF',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  exitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default VerticalReader;