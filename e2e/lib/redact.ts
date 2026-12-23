const REDACTED = '[redacted]';
const SECRET_HEADERS = /^(authorization|cookie|set-cookie|dpop|x-api-key)$/i;
const SECRET_NAMES =
    /^(api_key|access_token|id_token|id_token_hint|refresh_token|token|authorization|client_secret|password|secret|code|code_verifier|code_challenge|state|nonce)$/i;

function redactParams(params: URLSearchParams): string {
    return [...params]
        .map(([name, value]) => `${name}=${SECRET_NAMES.test(name) ? REDACTED : encodeURIComponent(value)}`)
        .join('&');
}

function redactJson(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(redactJson);
    }

    if (typeof value !== 'object' || value === null) {
        return value;
    }

    return Object.fromEntries(
        Object.entries(value).map(([name, child]) => [
            name,
            typeof child === 'string' && SECRET_NAMES.test(name) ? REDACTED : redactJson(child),
        ]),
    );
}

export function redactUrl(url: string): string {
    const [, base = url, query, hash] = url.match(/^([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/s) ?? [];

    return [
        base,
        query === undefined ? '' : `?${redactParams(new URLSearchParams(query))}`,
        hash === undefined ? '' : `#${hash.includes('=') ? redactParams(new URLSearchParams(hash)) : hash}`,
    ].join('');
}

export function redactHeader(name: string, value: string): string {
    if (name.toLowerCase() === 'authorization' && value.includes(' ')) {
        return `${value.split(' ')[0]} ${REDACTED}`;
    }

    if (SECRET_HEADERS.test(name)) {
        return REDACTED;
    }

    return /^(location|referer)$/i.test(name) ? redactUrl(value) : value;
}

export function redactBody(body: string, contentType: string): string {
    if (contentType.includes('json')) {
        try {
            return JSON.stringify(redactJson(JSON.parse(body)));
        } catch {
            return body;
        }
    }

    if (contentType.includes('x-www-form-urlencoded')) {
        return redactParams(new URLSearchParams(body));
    }

    return body;
}
