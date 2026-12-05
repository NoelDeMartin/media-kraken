const IMDB_URL_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:m\.)?imdb\.com\/title\/([a-zA-Z0-9]+)/g;
const IMDB_ID_REGEX = /^tt\d+$/i;

export function imdbUrl(imdbId: string): string {
    return `https://www.imdb.com/title/${imdbId}/`;
}

export function parseImdbId(url: string): string | null {
    const id = url.split('/').filter(Boolean).pop();

    return id?.split(/[?#]/)[0] ?? null;
}

export function extractImdbUrls(text: string): { imdbId: string; url: string }[] {
    const matches: { imdbId: string; url: string }[] = [];
    const regex = new RegExp(IMDB_URL_REGEX.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        matches.push({ imdbId: String(match[1]), url: match[0] });
    }

    return matches;
}

export function parseImdbInput(value: string): string | null {
    const trimmed = value.trim();

    if (!trimmed) {
        return null;
    }

    if (IMDB_ID_REGEX.test(trimmed)) {
        return trimmed.toLowerCase();
    }

    const [urlMatch] = extractImdbUrls(trimmed);

    return urlMatch ? urlMatch.imdbId.toLowerCase() : null;
}
