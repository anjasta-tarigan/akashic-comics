// Source configurations

import { SourceConfig } from '@/types';

export const SOURCE_CONFIGS: Record<string, SourceConfig> = {
  komikku: {
    id: 'komikku',
    name: 'Komiku',
    baseUrl: 'https://komiku-api.fly.dev',
    language: 'id',
    priority: 90,
    supportsSearch: true,
    supportsPopular: true,
    supportsLatest: true,
    supportsGenres: true,
  },
  komikindo: {
    id: 'komikindo',
    name: 'Komikindo',
    baseUrl: 'https://komikindo-api.vercel.app', // Example - may need self-hosted
    language: 'id',
    priority: 85,
    supportsSearch: true,
    supportsPopular: true,
    supportsLatest: true,
    supportsGenres: false,
  },
  mangadex: {
    id: 'mangadex',
    name: 'MangaDex',
    baseUrl: 'https://api.mangadex.org',
    language: 'multi',
    priority: 100,
    supportsSearch: true,
    supportsPopular: true,
    supportsLatest: true,
    supportsGenres: true,
  },
};

export const DEFAULT_SOURCES = ['komikku', 'mangadex'] as const;
export type DefaultSourceId = typeof DEFAULT_SOURCES[number];

// Source-specific API interfaces
export interface KomikkuComic {
  title: string;
  image: string;
  desc: string;
  type: string;
  endpoint: string;
  // Additional fields from detail endpoint
  author?: string;
  status?: string;
  rating?: string;
  genre?: string[];
  chapter_list?: Array<{
    name: string;
    endpoint: string;
  }>;
}

export interface KomikkuChapter {
  title: string;
  image: string[];
}

export interface MangaDexManga {
  id: string;
  type: 'manga';
  attributes: {
    title: Record<string, string>;
    altTitles: Array<Record<string, string>>;
    description: Record<string, string>;
    status: string;
    year: number;
    tags: Array<{
      id: string;
      type: 'tag';
      attributes: { name: Record<string, string>; group?: string };
    }>;
    contentRating: string;
    updatedAt: string;
    // relationships will have author, artist, cover_art
  };
  relationships: Array<{
    id: string;
    type: string;
    attributes?: any;
  }>;
}

export interface MangaDexChapter {
  id: string;
  type: 'chapter';
  attributes: {
    volume?: string;
    chapter?: string;
    title?: string;
    translatedLanguage: string;
    pages: number;
    publishAt: string;
    externalUrl?: string;
  };
  relationships: Array<{
    id: string;
    type: 'manga' | 'scanlation_group' | 'user';
  }>;
}

export interface MangaDexAtHomeResponse {
  baseUrl: string;
  chapter: {
    hash: string;
    data: string[];
    dataSaver: string[];
  };
}