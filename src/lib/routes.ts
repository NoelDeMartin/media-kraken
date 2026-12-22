import { isLocalUrl } from 'soukai-bis';
import type { RouteLocationRaw } from 'vue-router';

export function remoteMediaUrl(url: string | undefined): string | undefined {
    return url && !isLocalUrl(url) ? url : undefined;
}

export function movieRoute(slug: string, remoteUrl?: string): RouteLocationRaw {
    return {
        name: 'movies.show',
        params: { movie: slug },
        query: remoteUrl ? { url: remoteUrl } : undefined,
    };
}

export function showRoute(slug: string, remoteUrl?: string): RouteLocationRaw {
    return {
        name: 'shows.show',
        params: { show: slug },
        query: remoteUrl ? { url: remoteUrl } : undefined,
    };
}
