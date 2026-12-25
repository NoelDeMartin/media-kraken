import { describe, expect, it } from 'vite-plus/test';

import { tmdbMovieUrl, tmdbShowUrl } from '@/lib/tmdb';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

import { findCollectionSearchEntry, getCollectionMediaEntry, indexCollectionMedia } from './search-index';

describe('Collection search index', () => {
    it('stores compact entries and reconstructs routes', () => {
        // Arrange
        const localMovie = new Movie({ title: 'Local Movie', externalUrls: [tmdbMovieUrl(1)] });
        const remoteShow = new Show({ name: 'Remote Show', externalUrls: [tmdbShowUrl(2)] });

        localMovie.mintUrl();
        remoteShow.url = 'https://alice.example.com/shows/remote-show#it';

        // Act
        const index = {
            movies: indexCollectionMedia([getCollectionMediaEntry(localMovie)]),
            shows: indexCollectionMedia([getCollectionMediaEntry(remoteShow)]),
        };

        // Assert
        expect(index.movies[1]).toEqual(['pending', localMovie.slug]);
        expect(index.shows[2]).toEqual(['pending', remoteShow.slug, remoteShow.url]);
        expect(findCollectionSearchEntry(index, 'movie', 1)).toEqual({
            status: 'pending',
            route: localMovie.route,
        });
        expect(findCollectionSearchEntry(index, 'show', 2)).toEqual({
            status: 'pending',
            route: remoteShow.route,
        });
        expect(findCollectionSearchEntry(index, 'show', 1)).toBeUndefined();
    });
});
