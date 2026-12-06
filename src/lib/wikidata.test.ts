import { describe, expect, it } from 'vite-plus/test';

import { parseWikidataId, parseWikidataInput, wikidataUrl } from './wikidata';

describe('Wikidata', () => {
    it('Parses Wikidata urls', () => {
        expect(parseWikidataId('http://www.wikidata.org/entity/Q42')).toBe('Q42');
        expect(parseWikidataId('https://www.wikidata.org/wiki/Q42')).toBe('Q42');
        expect(parseWikidataId('https://m.wikidata.org/wiki/Q42')).toBe('Q42');
        expect(parseWikidataId('https://wikidata.org/wiki/q42?uselang=en')).toBe('Q42');
        expect(parseWikidataId('https://www.wikidata.org/wiki/Q42#P31')).toBe('Q42');
        expect(parseWikidataId('https://www.wikidata.org/wiki/Property:P31')).toBeNull();
        expect(parseWikidataId('https://www.wikidata.org/wiki/Q42abc')).toBeNull();
        expect(parseWikidataId('https://example.com/wiki/Q42')).toBeNull();
    });

    it('Parses Wikidata inputs', () => {
        expect(parseWikidataInput('Q42')).toBe('Q42');
        expect(parseWikidataInput(' q42 ')).toBe('Q42');
        expect(parseWikidataInput('https://www.wikidata.org/wiki/Q42')).toBe('Q42');
        expect(parseWikidataInput('P31')).toBeNull();
        expect(parseWikidataInput('tt0903747')).toBeNull();
    });

    it('Builds canonical Wikidata urls', () => {
        expect(wikidataUrl('Q42')).toBe('http://www.wikidata.org/entity/Q42');
    });
});
