import { Cache, Events, Lang, env } from '@aerogel/core';
import {
    arrayChunk,
    arrayFilter,
    arrayUnique,
    facade,
    isTruthy,
    objectFromEntries,
    stringToSlug,
} from '@noeldemartin/utils';
import { watch } from 'vue';
import { z } from 'zod';

import TMDBUnavailableError from '@/lib/errors/TMDBUnavailableError';

import Service from './TMDB.state';

const MAX_APPENDED_RESPONSES = 20;
const TITLE_WITH_YEAR_REGEX = /^(.+?)\s+\(?((?:18|19|20)\d{2})\)?$/;

const TMDBMovieSchema = z.object({
    id: z.number(),
    title: z.string(),
    overview: z.string().optional(),
    release_date: z.string().optional(),
    poster_path: z.string().nullable(),
});

const TMDBGenreSchema = z.object({
    id: z.number(),
    name: z.string(),
});

const TMDBGenreListSchema = z.object({
    genres: z.array(TMDBGenreSchema),
});

const TMDBCastMemberSchema = z.object({
    id: z.number(),
    name: z.string(),
    character: z.string().nullish(),
    order: z.number(),
    profile_path: z.string().nullish(),
});

const TMDBCrewMemberSchema = z.object({
    id: z.number(),
    name: z.string(),
    job: z.string(),
    profile_path: z.string().nullish(),
});

const TMDBCreditsSchema = z
    .object({
        cast: z
            .array(TMDBCastMemberSchema)
            .nullish()
            .transform((val) => val ?? []),
        crew: z
            .array(TMDBCrewMemberSchema)
            .nullish()
            .transform((val) => val ?? []),
    })
    .nullish();

const TMDBKeywordSchema = z.object({
    id: z.number(),
    name: z.string(),
});

const TMDBKeywordsSchema = z
    .object({
        keywords: z.array(TMDBKeywordSchema).optional(),
        results: z.array(TMDBKeywordSchema).optional(),
    })
    .nullish()
    .transform((val) =>
        val ? [...(val.keywords ?? []), ...(val.results ?? [])].map((keyword) => keyword.name.trim()) : undefined,
    );

const TMDBMediaDetailsSchema = z.object({
    genres: z.array(TMDBGenreSchema).default([]),
    keywords: TMDBKeywordsSchema,
    credits: TMDBCreditsSchema,
    origin_country: z.array(z.string()).default([]),
    production_countries: z
        .array(
            z.object({
                iso_3166_1: z.string(),
            }),
        )
        .default([]),
    spoken_languages: z
        .array(
            z.object({
                iso_639_1: z.string(),
            }),
        )
        .default([]),
});

const TMDBExternalIdsSchema = z.object({
    imdb_id: z.string().nullable().optional(),
    wikidata_id: z.string().nullable().optional(),
});

const TMDBMovieDetailsSchema = TMDBMovieSchema.extend(TMDBMediaDetailsSchema.shape).extend({
    imdb_id: z.string().nullable().optional(),
    runtime: z.number().nullable().optional(),
    external_ids: TMDBExternalIdsSchema.nullish(),
});

const TMDBShowSchema = z.object({
    id: z.number(),
    name: z.string(),
    overview: z.string().optional(),
    first_air_date: z.string().optional(),
    poster_path: z.string().nullable(),
    backdrop_path: z.string().nullable(),
});

const TMDBSeasonSchema = z.object({
    id: z.number(),
    name: z.string(),
    season_number: z.number(),
    episode_count: z.number().optional(),
    overview: z.string().optional(),
    air_date: z.string().nullable(),
});

const TMDBEpisodeSchema = z.object({
    id: z.number(),
    name: z.string(),
    episode_number: z.number(),
    season_number: z.number(),
    overview: z.string().optional(),
    air_date: z.string().nullable(),
    runtime: z.number().nullable(),
});

const TMDBShowDetailsSchema = TMDBShowSchema.extend(TMDBMediaDetailsSchema.shape).extend({
    seasons: z.array(TMDBSeasonSchema),
    external_ids: TMDBExternalIdsSchema.nullish(),
    created_by: z
        .array(
            z.object({
                id: z.number(),
                name: z.string(),
                profile_path: z.string().nullish(),
            }),
        )
        .nullish()
        .transform((val) => val ?? []),
    number_of_seasons: z.number().nullish(),
    number_of_episodes: z.number().nullish(),
    status: z.string().nullish(),
    last_air_date: z.string().nullish(),
});

const TMDBSeasonDetailsSchema = TMDBSeasonSchema.extend({ episodes: z.array(TMDBEpisodeSchema) });

const TMDBSeasonEpisodesSchema = TMDBSeasonDetailsSchema.pick({ season_number: true, episodes: true });

const TMDBShowUpdatesSchema = TMDBShowDetailsSchema.pick({
    seasons: true,
    number_of_seasons: true,
    number_of_episodes: true,
    status: true,
    last_air_date: true,
}).catchall(z.unknown());

const SearchMovieResultSchema = TMDBMovieSchema.extend({
    media_type: z.literal('movie'),
    popularity: z.number().nullish(),
});

const SearchShowResultSchema = TMDBShowSchema.extend({
    media_type: z.literal('tv'),
    popularity: z.number().nullish(),
});

const SearchMultiResponseSchema = z.object({
    page: z.number(),
    total_results: z.number(),
    total_pages: z.number(),
    results: z.array(
        z.discriminatedUnion('media_type', [
            SearchMovieResultSchema,
            SearchShowResultSchema,
            z.looseObject({ media_type: z.literal('person') }),
        ]),
    ),
});

const SearchMoviesResponseSchema = z.object({
    results: z.array(SearchMovieResultSchema.extend({ media_type: z.literal('movie').default('movie') })),
});

const SearchShowsResponseSchema = z.object({
    results: z.array(SearchShowResultSchema.extend({ media_type: z.literal('tv').default('tv') })),
});

const FindResponseSchema = z.object({
    movie_results: z.array(TMDBMovieSchema),
    tv_results: z.array(TMDBShowSchema),
    person_results: z.array(z.looseObject({})),
});

const OptionalNullableNumberSchema = z
    .number()
    .nullish()
    .transform((val) => val ?? undefined);

const TMDBResultMetricsSchema = z.object({
    popularity: OptionalNullableNumberSchema,
    vote_average: OptionalNullableNumberSchema,
    vote_count: OptionalNullableNumberSchema,
    genre_ids: z
        .array(z.number())
        .nullish()
        .transform((val) => val ?? undefined),
});

const OptionalNullableStringSchema = z
    .string()
    .nullish()
    .transform((val) => val ?? undefined);

const NullableStringSchema = z
    .string()
    .nullish()
    .transform((val) => val ?? null);

const TMDBMovieResultSchema = TMDBMovieSchema.extend({
    overview: OptionalNullableStringSchema,
    release_date: OptionalNullableStringSchema,
    poster_path: NullableStringSchema,
}).extend(TMDBResultMetricsSchema.shape);

const TMDBShowResultSchema = TMDBShowSchema.extend({
    overview: OptionalNullableStringSchema,
    first_air_date: OptionalNullableStringSchema,
    poster_path: NullableStringSchema,
    backdrop_path: NullableStringSchema,
}).extend(TMDBResultMetricsSchema.shape);

const PaginatedMoviesResponseSchema = z.object({
    page: z.number(),
    total_results: z.number(),
    total_pages: z.number(),
    results: z.array(TMDBMovieResultSchema),
});

const PaginatedShowsResponseSchema = z.object({
    page: z.number(),
    total_results: z.number(),
    total_pages: z.number(),
    results: z.array(TMDBShowResultSchema),
});

const TMDBPersonMovieCastCreditSchema = TMDBMovieResultSchema.extend({
    character: z.string().nullish(),
});

const TMDBPersonMovieCrewCreditSchema = TMDBMovieResultSchema.extend({
    job: z.string().nullish(),
    department: z.string().nullish(),
});

const TMDBPersonMovieCreditsSchema = z.object({
    cast: z.array(TMDBPersonMovieCastCreditSchema).default([]),
    crew: z.array(TMDBPersonMovieCrewCreditSchema).default([]),
});

const TMDBPersonShowCastCreditSchema = TMDBShowResultSchema.extend({
    character: z.string().nullish(),
    episode_count: z.number().nullish(),
});

const TMDBPersonShowCrewCreditSchema = TMDBShowResultSchema.extend({
    job: z.string().nullish(),
    department: z.string().nullish(),
    episode_count: z.number().nullish(),
});

const TMDBPersonShowCreditsSchema = z.object({
    cast: z.array(TMDBPersonShowCastCreditSchema).default([]),
    crew: z.array(TMDBPersonShowCrewCreditSchema).default([]),
});

export interface TMDBDiscoverParams {
    page?: number;
    sort_by?: string;
    with_genres?: string;
    without_genres?: string;
    'vote_count.gte'?: number;
    'vote_average.gte'?: number;
    [key: string]: string | number | undefined;
}

export interface TMDBPerson {
    id: number;
    name: string;
    profile_path?: string | null;
}

export interface TMDBCastCredit extends TMDBPerson {
    characters: string[];
}

export type TMDBMovie = z.infer<typeof TMDBMovieSchema>;
export type TMDBMediaDetails = z.infer<typeof TMDBMediaDetailsSchema>;
export type TMDBMovieDetails = z.infer<typeof TMDBMovieDetailsSchema>;
export type TMDBGenre = z.infer<typeof TMDBGenreSchema>;
export type TMDBGenreList = z.infer<typeof TMDBGenreListSchema>;
export type TMDBCastMember = z.infer<typeof TMDBCastMemberSchema>;
export type TMDBCrewMember = z.infer<typeof TMDBCrewMemberSchema>;
export type TMDBShow = z.infer<typeof TMDBShowSchema>;
export type TMDBSeason = z.infer<typeof TMDBSeasonSchema>;
export type TMDBEpisode = z.infer<typeof TMDBEpisodeSchema>;
export type TMDBShowDetails = z.infer<typeof TMDBShowDetailsSchema>;
export type TMDBExternalIds = z.infer<typeof TMDBExternalIdsSchema>;
export type TMDBFindResult = { movie: TMDBMovie | null; show: TMDBShow | null };
export type TMDBMovieSearchResult = z.infer<typeof SearchMovieResultSchema>;
export type TMDBShowSearchResult = z.infer<typeof SearchShowResultSchema>;
export type TMDBSearchResult = TMDBMovieSearchResult | TMDBShowSearchResult;
export type TMDBSeasonDetails = z.infer<typeof TMDBSeasonDetailsSchema>;
export type TMDBSeasonEpisodes = z.infer<typeof TMDBSeasonEpisodesSchema>;
export type TMDBShowUpdates = z.infer<typeof TMDBShowUpdatesSchema>;
export type TMDBMediaWithStaff<T extends TMDBMediaDetails = TMDBMediaDetails> = Omit<T, 'credits'> & {
    cast?: TMDBCastCredit[];
};
export type TMDBMovieWithStaff = TMDBMediaWithStaff<TMDBMovieDetails> & {
    directors?: TMDBPerson[];
};
export type TMDBShowWithStaff = Omit<TMDBMediaWithStaff<TMDBShowDetails>, 'created_by'> & {
    creators?: TMDBPerson[];
};
export type TMDBCredits = z.infer<typeof TMDBCreditsSchema>;
export type TMDBMovieResult = z.infer<typeof TMDBMovieResultSchema>;
export type TMDBShowResult = z.infer<typeof TMDBShowResultSchema>;
export type TMDBPersonMovieCastCredit = z.infer<typeof TMDBPersonMovieCastCreditSchema>;
export type TMDBPersonMovieCrewCredit = z.infer<typeof TMDBPersonMovieCrewCreditSchema>;
export type TMDBPersonMovieCredits = z.infer<typeof TMDBPersonMovieCreditsSchema>;
export type TMDBPersonShowCastCredit = z.infer<typeof TMDBPersonShowCastCreditSchema>;
export type TMDBPersonShowCrewCredit = z.infer<typeof TMDBPersonShowCrewCreditSchema>;
export type TMDBPersonShowCredits = z.infer<typeof TMDBPersonShowCreditsSchema>;

export class TMDBService extends Service {
    public translateGenre(id: number): string | null {
        return (Lang.locale && this.genreTranslations[Lang.locale]?.[id]) || null;
    }

    public async search(query: string, options: { types?: 'movie' | 'tv' } = {}): Promise<TMDBSearchResult[]> {
        if (query.length === 0) {
            return [];
        }

        const types = options.types ? [options.types] : ['movie', 'tv'];
        const [, title, year] = query.trim().match(TITLE_WITH_YEAR_REGEX) ?? [];

        if (!title || !year) {
            return this.searchByQuery(query, types);
        }

        const [queryResults = [], ...yearLookupResults] = await this.settleLookups([
            this.searchByQuery(query, types),
            ...types.map((type) =>
                type === 'movie' ? this.searchMoviesByYear(title, year) : this.searchShowsByYear(title, year),
            ),
        ]);
        const yearResults = yearLookupResults.flat().sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));

        if (yearResults.length === 0) {
            return queryResults;
        }

        const results = arrayUnique([...yearResults, ...queryResults], (result) => `${result.media_type}-${result.id}`);

        return this.prioritizeExactTitles(results, [query, title]);
    }

    private async searchByQuery(query: string, types: string[]): Promise<TMDBSearchResult[]> {
        const results = await this.requestResults(SearchMultiResponseSchema, 'search/multi', {
            query,
            type: types.join(','),
        });

        return results.filter((result): result is TMDBSearchResult => types.includes(result.media_type));
    }

    private async searchMoviesByYear(title: string, year: string): Promise<TMDBSearchResult[]> {
        return this.requestResults(SearchMoviesResponseSchema, 'search/movie', {
            query: title,
            primary_release_year: year,
        });
    }

    private async searchShowsByYear(title: string, year: string): Promise<TMDBSearchResult[]> {
        return this.requestResults(SearchShowsResponseSchema, 'search/tv', {
            query: title,
            first_air_date_year: year,
        });
    }

    private async settleLookups(lookups: Promise<TMDBSearchResult[]>[]): Promise<TMDBSearchResult[][]> {
        const settledLookups = await Promise.allSettled(lookups);
        const failure = settledLookups.find((lookup) => lookup.status === 'rejected');
        const results = settledLookups.map((lookup) => (lookup.status === 'fulfilled' ? lookup.value : []));

        if (failure && results.every((lookupResults) => lookupResults.length === 0)) {
            throw failure.reason;
        }

        return results;
    }

    private prioritizeExactTitles(results: TMDBSearchResult[], titles: string[]): TMDBSearchResult[] {
        const slugs = titles.map((title) => stringToSlug(title));
        const isExactMatch = (result: TMDBSearchResult) =>
            slugs.includes(stringToSlug(result.media_type === 'movie' ? result.title : result.name));

        return [...results.filter(isExactMatch), ...results.filter((result) => !isExactMatch(result))];
    }

    public async findByImdbId(imdbId: string): Promise<TMDBFindResult> {
        return this.findByExternalId(imdbId, 'imdb_id');
    }

    public async findByWikidataId(wikidataId: string): Promise<TMDBFindResult> {
        return this.findByExternalId(wikidataId, 'wikidata_id');
    }

    private async findByExternalId(id: string, source: 'imdb_id' | 'wikidata_id'): Promise<TMDBFindResult> {
        const response = await this.request(FindResponseSchema, `find/${id}`, {
            external_source: source,
        });

        return {
            movie: response.movie_results[0] ?? null,
            show: response.tv_results[0] ?? null,
        };
    }

    public async getMovie(
        id: number,
        options: { includeCredits: boolean; includeKeywords: boolean },
    ): Promise<TMDBMovieWithStaff> {
        const { credits, ...details } = await this.request(
            TMDBMovieDetailsSchema,
            `movie/${id}`,
            this.getAppendToResponseParameters([
                'external_ids',
                options.includeCredits && 'credits',
                options.includeKeywords && 'keywords',
            ]),
        );

        if (!options.includeCredits) {
            return details;
        }

        return {
            ...details,
            cast: this.parseCast(credits),
            directors:
                credits?.crew
                    .filter((crewMember) => crewMember.job === 'Director')
                    .map(({ id, name, profile_path }) => ({ id, name, profile_path })) ?? [],
        };
    }

    public async getShow(
        id: number,
        options: { includeSeasons: boolean; includeCredits: boolean; includeKeywords: boolean },
    ): Promise<{
        details: TMDBShowWithStaff;
        externalIds: TMDBExternalIds;
        seasons: { season: TMDBShowDetails['seasons'][number]; details: TMDBSeasonDetails }[];
    }> {
        const details = await this.getShowDetails(id, {
            includeCredits: options.includeCredits,
            includeKeywords: options.includeKeywords,
        });
        const seasons = options.includeSeasons
            ? await Promise.all(
                  details.seasons.map(async (season) => ({
                      season,
                      details: await this.getSeasonDetails(details.id, season.season_number),
                  })),
              )
            : [];

        return { details, externalIds: details.external_ids ?? {}, seasons };
    }

    public async getShowUpdates(
        id: number,
        seasonNumbers: number[],
    ): Promise<{ details: TMDBShowUpdates; seasons: TMDBSeasonEpisodes[] }> {
        const responses = await Promise.all(
            arrayChunk(seasonNumbers, MAX_APPENDED_RESPONSES).map((numbers) =>
                this.request(
                    TMDBShowUpdatesSchema,
                    `tv/${id}`,
                    this.getAppendToResponseParameters(numbers.map((number) => `season/${number}`)),
                ),
            ),
        );

        const [details] = responses;

        if (!details) {
            throw new Error('At least one season is required to get show updates');
        }

        const seasons = seasonNumbers
            .map((number) => responses.map((response) => response[`season/${number}`]).find(isTruthy))
            .filter(isTruthy)
            .map((season) => TMDBSeasonEpisodesSchema.parse(season));

        return { details, seasons };
    }

    public async getShowExternalIds(id: number): Promise<TMDBExternalIds> {
        return this.request(TMDBExternalIdsSchema, `tv/${id}/external_ids`);
    }

    public async discoverMovies(params: TMDBDiscoverParams = {}): Promise<TMDBMovieResult[]> {
        return this.requestResults(PaginatedMoviesResponseSchema, 'discover/movie', params);
    }

    public async discoverShows(params: TMDBDiscoverParams = {}): Promise<TMDBShowResult[]> {
        return this.requestResults(PaginatedShowsResponseSchema, 'discover/tv', params);
    }

    public async getMovieRecommendations(movieId: number, page = 1): Promise<TMDBMovieResult[]> {
        return this.requestResults(PaginatedMoviesResponseSchema, `movie/${movieId}/recommendations`, { page });
    }

    public async getShowRecommendations(showId: number, page = 1): Promise<TMDBShowResult[]> {
        return this.requestResults(PaginatedShowsResponseSchema, `tv/${showId}/recommendations`, { page });
    }

    public async getPersonMovieCredits(personId: number): Promise<TMDBPersonMovieCredits> {
        return this.request(TMDBPersonMovieCreditsSchema, `person/${personId}/movie_credits`);
    }

    public async getPersonShowCredits(personId: number): Promise<TMDBPersonShowCredits> {
        return this.request(TMDBPersonShowCreditsSchema, `person/${personId}/tv_credits`);
    }

    public async getTrendingMovies(timeWindow: 'day' | 'week' = 'week'): Promise<TMDBMovieResult[]> {
        return this.requestResults(PaginatedMoviesResponseSchema, `trending/movie/${timeWindow}`);
    }

    public async getTrendingShows(timeWindow: 'day' | 'week' = 'week'): Promise<TMDBShowResult[]> {
        return this.requestResults(PaginatedShowsResponseSchema, `trending/tv/${timeWindow}`);
    }

    public async getTopRatedMovies(page = 1): Promise<TMDBMovieResult[]> {
        return this.requestResults(PaginatedMoviesResponseSchema, 'movie/top_rated', { page });
    }

    public async getTopRatedShows(page = 1): Promise<TMDBShowResult[]> {
        return this.requestResults(PaginatedShowsResponseSchema, 'tv/top_rated', { page });
    }

    protected override async boot(): Promise<void> {
        await this.watchGenres();
    }

    private async getShowDetails(
        id: number,
        options: { includeCredits: boolean; includeKeywords: boolean },
    ): Promise<TMDBShowWithStaff> {
        const {
            credits,
            created_by: creators,
            ...details
        } = await this.request(
            TMDBShowDetailsSchema,
            `tv/${id}`,
            this.getAppendToResponseParameters([
                'external_ids',
                options.includeCredits && 'credits',
                options.includeKeywords && 'keywords',
            ]),
        );

        if (!options.includeCredits) {
            return details;
        }

        return {
            ...details,
            cast: this.parseCast(credits),
            creators: creators.map(({ id, name, profile_path }) => ({ id, name, profile_path })),
        };
    }

    private getAppendToResponseParameters(subresources: (string | false)[]): Record<string, string> {
        const appendToResponse = arrayFilter(subresources);

        return appendToResponse.length > 0 ? { append_to_response: appendToResponse.join(',') } : {};
    }

    private async getSeasonDetails(showId: number, seasonNumber: number): Promise<TMDBSeasonDetails> {
        return this.request(TMDBSeasonDetailsSchema, `tv/${showId}/season/${seasonNumber}`);
    }

    private async getGenres(language: string): Promise<TMDBGenre[]> {
        const [movieGenres, showGenres] = await Promise.all([
            this.request(TMDBGenreListSchema, 'genre/movie/list', { language }),
            this.request(TMDBGenreListSchema, 'genre/tv/list', { language }),
        ]);

        return [...movieGenres.genres, ...showGenres.genres];
    }

    private async watchGenres(): Promise<void> {
        await Lang.booted;

        Events.on('clear-cache', async () => {
            this.genreTranslations = {};

            await this.loadGenreTranslations(Lang.locale);
        });

        watch(
            () => Lang.locale,
            (value) => this.loadGenreTranslations(value),
            { immediate: true },
        );
    }

    private async loadGenreTranslations(locale: string): Promise<void> {
        if (!locale || locale in this.genreTranslations) {
            return;
        }

        this.genreTranslations = {
            ...this.genreTranslations,
            [locale]: await this.getLocaleGenreTranslations(locale),
        };
    }

    private async getLocaleGenreTranslations(locale: string): Promise<Record<number, string>> {
        return Cache.get(`tmdb-genres-${locale}`, {
            refresh: async () => {
                const genres = await this.getGenres(locale);

                return objectFromEntries(genres.map((genre) => [genre.id, genre.name]));
            },
        });
    }

    private parseCast(credits: TMDBCredits): TMDBCastCredit[] {
        return (
            credits?.cast
                .slice()
                .sort((a, b) => a.order - b.order)
                .slice(0, 6)
                .map(({ id, name, profile_path, character }) => ({
                    id,
                    name,
                    profile_path,
                    characters:
                        character
                            ?.split(' / ')
                            .map((name) => name.trim())
                            .filter((name) => name.length > 0) ?? [],
                })) ?? []
        );
    }

    private async requestResults<T extends z.ZodType<{ results: unknown[] }>>(
        schema: T,
        path: string,
        parameters?: Record<string, string | number | undefined>,
    ): Promise<z.infer<T>['results']> {
        const response = await this.request(schema, path, parameters && this.normalizeParams(parameters));

        return response.results;
    }

    private normalizeParams(params: Record<string, string | number | undefined>): Record<string, string | number> {
        const normalized: Record<string, string | number> = {};

        Object.keys(params)
            .sort()
            .forEach((key) => {
                const value = params[key];

                if (value !== undefined) {
                    normalized[key] = value;
                }
            });

        return normalized;
    }

    protected async request<T extends z.ZodType>(
        schema: T,
        path: string,
        parameters: Record<string, string | number> = {},
    ): Promise<z.infer<T>> {
        const url = new URL(`https://api.themoviedb.org/3/${path}`);
        const searchParams: Record<string, string | number> = {
            api_key: env('VITE_TMDB_API_KEY'),
            language: 'en-US',
            ...parameters,
        };

        Object.entries(searchParams).forEach(([key, value]) => {
            url.searchParams.append(key, String(value));
        });

        const response = await fetch(url.href).catch((error) => {
            throw new TMDBUnavailableError('request failed', { cause: error });
        });

        if (response.status === 429 || response.status >= 500) {
            throw new TMDBUnavailableError(`${response.status} ${response.statusText}`);
        }

        if (!response.ok) {
            throw new Error(`TMDB API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        return schema.parse(data);
    }
}

export default facade(TMDBService);
