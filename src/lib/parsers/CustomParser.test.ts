import { describe, expect, it } from 'vite-plus/test';

import CustomParser from './CustomParser';
import { isInvalidExternalMedia } from './MediaParser';

describe('CustomParser', () => {
    it('parses ratings', async () => {
        const media = await CustomParser.parse([
            { name: 'Spirited Away', rating: '10' },
            { name: 'The Matrix', rating: ' 7 ' },
            { name: 'Inception', rating: '0' },
        ]);

        expect(media.map((item) => ('rating' in item ? item.rating : undefined))).toEqual([10, 7, 0]);
    });

    it('ignores missing ratings', async () => {
        const media = await CustomParser.parse([{ name: 'Spirited Away' }, { name: 'The Matrix', rating: '  ' }]);

        expect(
            media.map((item) => ({
                rating: 'rating' in item ? item.rating : undefined,
                validationError: isInvalidExternalMedia(item) ? item.validationError : undefined,
            })),
        ).toEqual([
            { rating: undefined, validationError: undefined },
            { rating: undefined, validationError: undefined },
        ]);
    });

    it('rejects invalid ratings', async () => {
        const media = await CustomParser.parse([
            { name: 'Spirited Away', rating: '7.5' },
            { name: 'The Matrix', rating: '11' },
            { name: 'Inception', rating: '-1' },
            { name: 'Interstellar', rating: 'abc' },
        ]);

        for (const item of media) {
            expect(isInvalidExternalMedia(item)).toBe(true);

            if (isInvalidExternalMedia(item)) {
                expect(item.validationError).toContain('Rating must be a whole number between 0 and 10');
            }
        }
    });

    it('parses media types', async () => {
        const media = await CustomParser.parse([
            { name: 'Spirited Away', type: 'movie' },
            { name: 'Breaking Bad', type: ' Show ' },
            { showName: 'Breaking Bad', season: '1', number: '1', date: '2024-01-20', type: 'episode' },
            { name: 'Inception' },
        ]);

        expect(
            media.map((item) => ({
                type: 'type' in item ? item.type : undefined,
                validationError: isInvalidExternalMedia(item) ? item.validationError : undefined,
            })),
        ).toEqual([
            { type: 'movie', validationError: undefined },
            { type: 'show', validationError: undefined },
            { type: 'episode', validationError: undefined },
            { type: undefined, validationError: undefined },
        ]);
    });

    it('rejects invalid media types', async () => {
        const media = await CustomParser.parse([{ name: 'Spirited Away', type: 'book' }]);

        expect(isInvalidExternalMedia(media[0]!)).toBe(true);
        expect(isInvalidExternalMedia(media[0]!) && media[0].validationError).toContain(
            'Type must be movie, show, or episode',
        );
    });

    it('defaults missing type to defaultType when IMDb ID is not provided', async () => {
        const media = await CustomParser.parse(
            [{ name: 'Breaking Bad' }, { name: 'Jaws', type: 'movie' }, { name: 'Breaking Bad', imdb: 'tt0903747' }],
            { defaultType: 'show' },
        );

        expect(media.map((item) => ('type' in item ? item.type : undefined))).toEqual(['show', 'movie', undefined]);
    });

    it('parses valid watching statuses per type', async () => {
        const media = await CustomParser.parse([
            { name: 'Spirited Away', type: 'movie', status: 'watched' },
            { name: 'The Matrix', type: 'movie', status: 'pending' },
            { name: 'Lost', type: 'movie', status: 'dropped' },
            { name: 'Breaking Bad', type: 'show', status: ' Watching ' },
            { name: 'The Wire', type: 'show', status: 'COMPLETED' },
            { name: 'Severance', type: 'show', status: 'pending' },
            { name: 'Dexter', type: 'show', status: 'dropped' },
        ]);

        expect(
            media.map((item) => ({
                watchingStatus: 'watchingStatus' in item ? item.watchingStatus : undefined,
                validationError: isInvalidExternalMedia(item) ? item.validationError : undefined,
            })),
        ).toEqual([
            { watchingStatus: 'watched', validationError: undefined },
            { watchingStatus: 'pending', validationError: undefined },
            { watchingStatus: 'dropped', validationError: undefined },
            { watchingStatus: 'watching', validationError: undefined },
            { watchingStatus: 'completed', validationError: undefined },
            { watchingStatus: 'pending', validationError: undefined },
            { watchingStatus: 'dropped', validationError: undefined },
        ]);
    });

    it('rejects invalid watching statuses for a media type', async () => {
        const media = await CustomParser.parse([
            { name: 'Spirited Away', type: 'movie', status: 'watching' },
            { name: 'The Matrix', type: 'movie', status: 'completed' },
            { name: 'Breaking Bad', type: 'show', status: 'watched' },
            { name: 'Breaking Bad', status: 'paused' },
        ]);

        for (const item of media) {
            expect(isInvalidExternalMedia(item)).toBe(true);
        }
    });

    it('parses episodes using explicit show, season, number, and name columns', async () => {
        const media = await CustomParser.parse([
            { type: 'episode', showName: 'Breaking Bad', season: '1', number: '1', name: 'Pilot', date: '2024-01-20' },
            {
                type: 'episode',
                showImdb: 'https://www.imdb.com/title/tt0903747/',
                season: '1',
                number: '2',
                date: '2024-01-21',
            },
            {
                type: 'episode',
                showTmdb: 'https://www.themoviedb.org/tv/1396-breaking-bad',
                name: 'Pilot',
                date: '2024-01-22',
            },
            { type: 'episode', showName: 'Breaking Bad', season: '1', number: '1' },
            { type: 'episode', showName: 'Breaking Bad', season: '1', date: '2024-01-20' },
            { type: 'episode', showName: 'Breaking Bad', number: '1', date: '2024-01-20' },
            { type: 'episode', showName: 'Breaking Bad', season: '-1', number: '1', date: '2024-01-20' },
            { type: 'episode', showName: 'Breaking Bad', season: '1', number: '0', date: '2024-01-20' },
            { type: 'episode', showImdb: 'invalid', season: '1', number: '1', date: '2024-01-20' },
        ]);

        expect(media.slice(0, 3)).toEqual([
            expect.objectContaining({
                type: 'episode',
                showName: 'Breaking Bad',
                seasonNumber: 1,
                episodeNumber: 1,
                episodeName: 'Pilot',
            }),
            expect.objectContaining({
                type: 'episode',
                showImdbId: 'tt0903747',
                seasonNumber: 1,
                episodeNumber: 2,
            }),
            expect.objectContaining({
                type: 'episode',
                showTmdbId: 1396,
                episodeName: 'Pilot',
            }),
        ]);

        expect(isInvalidExternalMedia(media[3]!) && media[3].validationError).toContain(
            'Date is required for episodes',
        );
        expect(isInvalidExternalMedia(media[4]!) && media[4].validationError).toContain(
            'Either season and number, or episode name is required',
        );
        expect(isInvalidExternalMedia(media[5]!) && media[5].validationError).toContain(
            'Either season and number, or episode name is required',
        );
        expect(isInvalidExternalMedia(media[6]!) && media[6].validationError).toContain(
            'Season must be a non-negative whole number',
        );
        expect(isInvalidExternalMedia(media[7]!) && media[7].validationError).toContain(
            'Number must be a positive whole number',
        );
        expect(isInvalidExternalMedia(media[8]!) && media[8].validationError).toContain(
            'Show IMDb must be an IMDb ID or IMDb URL',
        );
    });

    it('parses TMDB IDs and URLs', async () => {
        const media = await CustomParser.parse([
            { type: 'movie', tmdb: '578' },
            { type: 'show', tmdb: 'https://www.themoviedb.org/tv/1396-breaking-bad' },
            { tmdb: 'https://www.themoviedb.org/movie/129-spirited-away' },
            { tmdb: '1396' },
            { type: 'movie', tmdb: 'not-an-id' },
        ]);

        expect(media.slice(0, 3)).toEqual([
            expect.objectContaining({ type: 'movie', tmdbId: 578 }),
            expect.objectContaining({ type: 'show', tmdbId: 1396 }),
            expect.objectContaining({ type: 'movie', tmdbId: 129 }),
        ]);

        expect(isInvalidExternalMedia(media[3]!) && media[3].validationError).toContain('Type is required');
        expect(isInvalidExternalMedia(media[4]!) && media[4].validationError).toContain(
            'TMDB must be a positive numeric ID or TMDB URL',
        );
    });

    it('parses IMDb IDs and URLs', async () => {
        const media = await CustomParser.parse([
            { imdb: 'tt0245429' },
            { imdb: 'https://www.imdb.com/title/tt0903747/' },
            { imdb: 'https://m.imdb.com/title/tt0073195?ref_=fn_al_tt_1' },
            { imdb: 'not-an-imdb-id' },
        ]);

        expect(media.slice(0, 3)).toEqual([
            expect.objectContaining({ imdbId: 'tt0245429' }),
            expect.objectContaining({ imdbId: 'tt0903747' }),
            expect.objectContaining({ imdbId: 'tt0073195' }),
        ]);

        expect(isInvalidExternalMedia(media[3]!) && media[3].validationError).toContain(
            'IMDb must be an IMDb ID or IMDb URL',
        );
    });

    it('parses Wikidata IDs and URLs', async () => {
        const media = await CustomParser.parse([
            { wikidata: 'Q155653' },
            { type: 'show', wikidata: 'https://www.wikidata.org/wiki/Q1079' },
            { wikidata: 'http://www.wikidata.org/entity/q155653' },
            {
                type: 'episode',
                showWikidata: 'Q1079',
                season: '1',
                number: '1',
                date: '2024-01-20',
            },
            { wikidata: 'not-a-wikidata-id' },
            { type: 'episode', showWikidata: 'tt0903747', season: '1', number: '1', date: '2024-01-20' },
            { type: 'episode', wikidata: 'Q1079', season: '1', number: '1', date: '2024-01-20' },
        ]);

        expect(media.slice(0, 4)).toEqual([
            expect.objectContaining({ type: undefined, wikidataId: 'Q155653' }),
            expect.objectContaining({ type: 'show', wikidataId: 'Q1079' }),
            expect.objectContaining({ type: undefined, wikidataId: 'Q155653' }),
            expect.objectContaining({ type: 'episode', showWikidataId: 'Q1079' }),
        ]);

        expect(isInvalidExternalMedia(media[4]!) && media[4].validationError).toContain(
            'Wikidata must be a Wikidata ID or Wikidata URL',
        );
        expect(isInvalidExternalMedia(media[5]!) && media[5].validationError).toContain(
            'Show Wikidata must be a Wikidata ID or Wikidata URL',
        );
        expect(isInvalidExternalMedia(media[6]!) && media[6].validationError).toContain(
            'Use Show IMDb / Show TMDB / Show Wikidata instead of IMDb / TMDB / Wikidata for episodes',
        );
    });

    it('rejects mismatched TMDB URLs, invalid dates, and imdb/tmdb columns on episodes', async () => {
        const media = await CustomParser.parse([
            { type: 'movie', tmdb: 'https://www.themoviedb.org/tv/1396-breaking-bad' },
            {
                type: 'episode',
                showTmdb: 'https://www.themoviedb.org/movie/578-jaws',
                season: '1',
                number: '1',
                date: '2024-01-20',
            },
            { type: 'movie', name: 'Jaws', date: 'not-a-date' },
            { type: 'episode', imdb: 'tt0903747', season: '1', number: '1', date: '2024-01-20' },
        ]);

        expect(isInvalidExternalMedia(media[0]!) && media[0].validationError).toContain(
            'TMDB URL is for a show, but Type is movie',
        );
        expect(isInvalidExternalMedia(media[1]!) && media[1].validationError).toContain(
            'Show TMDB URL must be for a show, not a movie',
        );
        expect(isInvalidExternalMedia(media[2]!) && media[2].validationError).toContain('Date must be a valid date');
        expect(isInvalidExternalMedia(media[3]!) && media[3].validationError).toContain(
            'Use Show IMDb / Show TMDB / Show Wikidata instead of IMDb / TMDB / Wikidata for episodes',
        );
    });
});
