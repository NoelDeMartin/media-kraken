import { describe, expect, it } from 'vite-plus/test';

import ImdbParser from './ImdbParser';
import { isInvalidExternalMedia, isSkippedExternalMedia } from './MediaParser';

describe('ImdbParser', () => {
    it('parses movies and shows from list exports', async () => {
        const media = await ImdbParser.parse([
            { const: 'tt0073195', title: 'Jaws', titleType: 'Movie', yourRating: '9', dateRated: '2024-05-01' },
            { const: 'tt0903747', title: 'Breaking Bad', titleType: 'TV Series', yourRating: '10' },
            { const: 'tt0185906', title: 'Band of Brothers', titleType: 'tvMiniSeries' },
            { const: 'tt0109830', title: 'Forrest Gump', titleType: 'movie', yourRating: '' },
            { const: 'tt0959621', title: 'Pilot', titleType: 'TV Episode' },
            { const: 'tt2140553', title: 'The Last of Us', titleType: 'Video Game' },
            { const: 'tt0111161', title: 'The Shawshank Redemption' },
            { const: 'tt0068646', title: 'The Godfather', titleType: 'Movie', yourRating: 'great' },
            { const: 'nope', title: 'Broken' },
        ]);

        expect(media[0]).toMatchObject({
            type: 'movie',
            imdbId: 'tt0073195',
            rating: 9,
            watchingStatus: 'watched',
            watchedAt: new Date('2024-05-01'),
        });
        expect(media[1]).toMatchObject({ type: 'show', imdbId: 'tt0903747', rating: 10 });
        expect(media[1]).not.toHaveProperty('watchingStatus', 'watched');
        expect(media[2]).toMatchObject({ type: 'show', imdbId: 'tt0185906' });
        expect(media[3]).toMatchObject({ type: 'movie', imdbId: 'tt0109830', watchingStatus: undefined });
        expect(isSkippedExternalMedia(media[4]!)).toBe(true);
        expect(isSkippedExternalMedia(media[5]!)).toBe(true);
        expect(media[6]).toMatchObject({ type: undefined, imdbId: 'tt0111161', name: 'The Shawshank Redemption' });
        expect(isInvalidExternalMedia(media[7]!)).toBe(true);
        expect(isInvalidExternalMedia(media[8]!)).toBe(true);
    });
});
