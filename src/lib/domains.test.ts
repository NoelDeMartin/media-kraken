import { describe, expect, it } from 'vite-plus/test';

import { externalSite, normalizeExternalUrl, sortExternalUrls } from './domains';

describe('Domains', () => {
    it('Detects external sites', () => {
        expect(externalSite('https://www.wikidata.org/wiki/Q103569')).toBe('wikidata');
        expect(externalSite('https://www.themoviedb.org/movie/348')).toBe('tmdb');
        expect(externalSite('https://www.imdb.com/title/tt0078748/')).toBe('imdb');
        expect(externalSite('https://m.imdb.com/title/tt0078748/')).toBe('imdb');
        expect(externalSite('https://www.wikidata.org/wiki/Property:P345')).toBeNull();
        expect(externalSite('https://notimdb.com/title/tt0078748/')).toBeNull();
    });

    it('Normalizes external urls', () => {
        expect(normalizeExternalUrl('https://www.wikidata.org/wiki/q103569')).toBe(
            'http://www.wikidata.org/entity/Q103569',
        );
        expect(normalizeExternalUrl('https://www.imdb.com/title/tt0078748/')).toBe(
            'https://www.imdb.com/title/tt0078748',
        );
    });

    it('Sorts external urls', () => {
        expect(
            sortExternalUrls([
                'https://www.imdb.com/title/tt0078748/',
                'https://www.themoviedb.org/movie/348',
                'https://example.com/alien',
                'http://www.wikidata.org/entity/Q103569',
                'https://en.wikipedia.org/wiki/Alien_(film)',
            ]),
        ).toEqual([
            'https://example.com/alien',
            'https://en.wikipedia.org/wiki/Alien_(film)',
            'http://www.wikidata.org/entity/Q103569',
            'https://www.themoviedb.org/movie/348',
            'https://www.imdb.com/title/tt0078748/',
        ]);
    });
});
