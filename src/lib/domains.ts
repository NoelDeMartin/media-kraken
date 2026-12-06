import { arrayUnique, urlParse } from '@noeldemartin/utils';

import { parseWikidataId, wikidataUrl } from '@/lib/wikidata';

const EXTERNAL_SITES_ORDER: (ExternalSite | null)[] = [null, 'wikidata', 'tmdb', 'imdb'];

function externalSiteOrder(url: string): number {
    return EXTERNAL_SITES_ORDER.indexOf(externalSite(url));
}

export type ExternalSite = 'wikidata' | 'tmdb' | 'imdb';

export function externalSite(url: string): ExternalSite | null {
    if (parseWikidataId(url)) {
        return 'wikidata';
    }

    const host = urlParse(url)?.domain;

    if (host === 'themoviedb.org' || host?.endsWith('.themoviedb.org')) {
        return 'tmdb';
    }

    if (host === 'imdb.com' || host?.endsWith('.imdb.com')) {
        return 'imdb';
    }

    return null;
}

export function sortExternalUrls(urls: string[]): string[] {
    return [...urls].sort((a, b) => externalSiteOrder(a) - externalSiteOrder(b));
}

export function findExternalId<T>(prefix: string, urls: string[], parser: (url: string) => T | null): T | null {
    for (const url of urls) {
        if (!url.startsWith(prefix)) {
            continue;
        }

        const id = parser(url);

        if (!id) {
            continue;
        }

        return id;
    }

    return null;
}

export function mergeExternalUrls(existingUrls: string[], newUrls: string[]): string[] {
    return arrayUnique([...existingUrls, ...newUrls], normalizeExternalUrl);
}

export function normalizeExternalUrl(url: string): string {
    const wikidataId = parseWikidataId(url);

    return wikidataId ? wikidataUrl(wikidataId) : url.replace(/\/+$/, '');
}

export function hasMatchingExternalUrl(urls: string[], otherUrls: string[]): boolean {
    const normalizedUrls = new Set(urls.map(normalizeExternalUrl));

    return otherUrls.some((url) => normalizedUrls.has(normalizeExternalUrl(url)));
}
