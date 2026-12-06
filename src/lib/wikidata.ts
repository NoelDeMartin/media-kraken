const WIKIDATA_URL_REGEX = /^https?:\/\/(?:www\.|m\.)?wikidata\.org\/(?:entity|wiki)\/(Q\d+)(?:[/?#]|$)/i;
const WIKIDATA_ID_REGEX = /^Q\d+$/i;

export function wikidataUrl(wikidataId: string): string {
    return `http://www.wikidata.org/entity/${wikidataId}`;
}

export function parseWikidataId(url: string): string | null {
    return url.match(WIKIDATA_URL_REGEX)?.[1]?.toUpperCase() ?? null;
}

export function parseWikidataInput(value: string): string | null {
    const trimmed = value.trim();

    if (WIKIDATA_ID_REGEX.test(trimmed)) {
        return trimmed.toUpperCase();
    }

    return parseWikidataId(trimmed);
}
