import { stringToSlug } from '@noeldemartin/utils';
import type { Page } from '@playwright/test';

import { fixture } from './fixtures';

function handleRequest(url: URL) {
    if (url.pathname === '/3/search/multi') {
        return handleSearch(url.searchParams.get('query') ?? '');
    }

    if (url.pathname === '/3/genre/movie/list') {
        return fixture('/genre/movie/list.json');
    }

    if (url.pathname === '/3/genre/tv/list') {
        return fixture('/genre/tv/list.json');
    }

    const findMatch = url.pathname.match(/^\/3\/find\/([^/]+)$/);

    if (findMatch) {
        return fixture(`/find/${findMatch[1]}.json`);
    }

    const movieMatch = url.pathname.match(/^\/3\/movie\/(\d+)$/);

    if (movieMatch) {
        return fixture(`/movie/${movieMatch[1]}.json`);
    }

    const showMatch = url.pathname.match(/^\/3\/tv\/(\d+)$/);

    if (showMatch) {
        return handleShow(showMatch[1] as string, url.searchParams.get('append_to_response')?.split(',') ?? []);
    }

    const externalIdsMatch = url.pathname.match(/^\/3\/tv\/(\d+)\/external_ids$/);

    if (externalIdsMatch) {
        return fixture(`/tv/${externalIdsMatch[1]}/external_ids.json`);
    }

    const seasonMatch = url.pathname.match(/^\/3\/tv\/(\d+)\/season\/(\d+)$/);

    if (seasonMatch) {
        return fixture(`/tv/${seasonMatch[1]}/season/${seasonMatch[2]}.json`);
    }

    if (
        url.pathname.startsWith('/3/trending/') ||
        url.pathname === '/3/movie/top_rated' ||
        url.pathname === '/3/tv/top_rated' ||
        url.pathname.startsWith('/3/discover/') ||
        /^\/3\/(movie|tv)\/\d+\/recommendations$/.test(url.pathname)
    ) {
        return JSON.stringify({ results: [], page: 1, total_results: 0, total_pages: 1 });
    }

    if (/^\/3\/person\/\d+\/(movie|tv)_credits$/.test(url.pathname)) {
        return JSON.stringify({ cast: [], crew: [] });
    }

    return null;
}

function handleShow(id: string, appendToResponse: string[]) {
    const show = fixture(`/tv/${id}.json`);

    if (!show) {
        return null;
    }

    const seasons = appendToResponse
        .filter((path) => path.startsWith('season/'))
        .map((path) => [path, fixture(`/tv/${id}/${path}.json`)] as const)
        .flatMap(([path, season]) => (season ? [[path, JSON.parse(season)]] : []));

    return JSON.stringify({ ...(JSON.parse(show) as object), ...Object.fromEntries(seasons) });
}

function handleSearch(query: string) {
    const slug = stringToSlug(query);

    return (
        fixture(`/search/${slug}.json`) ?? JSON.stringify({ results: [], page: 1, total_results: 0, total_pages: 1 })
    );
}

export async function interceptTMDBRequests(page: Page): Promise<void> {
    await page.route('https://api.themoviedb.org/**', (route) => {
        const url = new URL(route.request().url());
        const response = handleRequest(url);

        if (!response) {
            return route.fulfill({ status: 404 });
        }

        return route.fulfill({
            status: 200,
            body: response,
        });
    });
}
