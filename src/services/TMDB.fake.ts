import { arrayUnique, facade } from '@noeldemartin/utils';
import type { z } from 'zod';

import movies from '@/lib/fixtures/tmdb/movies.json';
import shows from '@/lib/fixtures/tmdb/shows.json';

import { TMDBService } from './TMDB';

type Fixture = {
    id: number;
    title?: string;
    name?: string;
    release_date?: string;
    first_air_date?: string;
    imdb_id?: string | null;
    genres?: { id: number; name: string }[];
    external_ids?: { imdb_id?: string | null; wikidata_id?: string | null };
    seasons?: { season_number: number }[];
    created_by?: { id: number; name: string }[];
    credits?: {
        cast?: { id: number; name: string; character?: string | null }[];
        crew?: { id: number; name: string; job?: string | null; department?: string | null }[];
    };
};

const MOVIES = movies as unknown as Fixture[];
const SHOWS = shows as unknown as Fixture[];

export class FakeTMDBService extends TMDBService {
    protected override async request<T extends z.ZodType>(
        schema: T,
        path: string,
        parameters: Record<string, string | number> = {},
    ): Promise<z.infer<T>> {
        return schema.parse(this.respond(path, parameters));
    }

    private respond(path: string, parameters: Record<string, string | number>): unknown {
        const [resource, id, subresource, seasonNumber] = path.split('/');

        switch (resource) {
            case 'search':
                return this.searchFixtures(
                    String(parameters.query),
                    id === 'multi' ? String(parameters.type) : String(id),
                    parameters.primary_release_year ?? parameters.first_air_date_year,
                );
            case 'find': {
                const source = parameters.external_source === 'wikidata_id' ? 'wikidata_id' : 'imdb_id';
                const matches = (fixture: Fixture) =>
                    (source === 'imdb_id' && fixture.imdb_id === id) || fixture.external_ids?.[source] === id;

                return {
                    movie_results: MOVIES.filter(matches),
                    tv_results: SHOWS.filter(matches),
                    person_results: [],
                };
            }
            case 'genre':
                return {
                    genres: arrayUnique(
                        (id === 'movie' ? MOVIES : SHOWS).flatMap((media) => media.genres ?? []),
                        (genre) => String(genre.id),
                    ),
                };
            case 'discover':
                return this.discoverFixtures(id === 'movie' ? MOVIES : SHOWS, parameters);
            case 'trending':
                return this.paginate(this.toResults(id === 'movie' ? MOVIES : SHOWS));
            case 'person': {
                const personId = Number(id);

                if (subresource === 'movie_credits') {
                    return this.personCredits(MOVIES, personId);
                }

                if (subresource === 'tv_credits') {
                    return this.personCredits(SHOWS, personId);
                }

                break;
            }
            case 'movie': {
                if (id === 'top_rated') {
                    return this.paginate(this.toResults(MOVIES));
                }

                const movie = this.find(MOVIES, id);

                if (subresource === 'recommendations') {
                    return this.paginate(this.toResults(MOVIES.filter((item) => item.id !== movie.id)));
                }

                return { ...movie, external_ids: movie.external_ids ?? { imdb_id: movie.imdb_id ?? null } };
            }
            case 'tv': {
                if (id === 'top_rated') {
                    return this.paginate(this.toResults(SHOWS));
                }

                const show = this.find(SHOWS, id);

                if (subresource === 'external_ids') {
                    return show.external_ids ?? { imdb_id: null };
                }

                if (subresource === 'season') {
                    return show.seasons?.find((season) => season.season_number === Number(seasonNumber));
                }

                if (subresource === 'recommendations') {
                    return this.paginate(this.toResults(SHOWS.filter((item) => item.id !== show.id)));
                }

                const appended = String(parameters.append_to_response ?? '').split(',');

                return {
                    ...show,
                    ...Object.fromEntries(
                        show.seasons
                            ?.map((season) => [`season/${season.season_number}`, season] as const)
                            .filter(([key]) => appended.includes(key)) ?? [],
                    ),
                };
            }
        }

        throw new Error(`Fake TMDB request not implemented: ${path}`);
    }

    private searchFixtures(query: string, types: string, year?: string | number): unknown {
        const matches = (name?: string, date?: string) =>
            !!name?.toLowerCase().includes(query.toLowerCase()) && (!year || !!date?.startsWith(String(year)));
        const results = [
            ...(types.includes('movie') ? MOVIES : [])
                .filter((movie) => matches(movie.title, movie.release_date))
                .map((movie) => ({ ...movie, media_type: 'movie' })),
            ...(types.includes('tv') ? SHOWS : [])
                .filter((show) => matches(show.name, show.first_air_date))
                .map((show) => ({ ...show, media_type: 'tv' })),
        ];

        return this.paginate(results);
    }

    private toResults(fixtures: Fixture[]): Record<string, unknown>[] {
        return fixtures.map((fixture, index) => ({
            ...fixture,
            genre_ids: fixture.genres?.map((genre) => genre.id) ?? [],
            popularity: Math.max(10, 100 - index),
            vote_average: 7.5 + (index % 20) * 0.1,
            vote_count: 500 + index * 50,
        }));
    }

    private paginate(results: Record<string, unknown>[]): unknown {
        return { page: 1, total_pages: 1, total_results: results.length, results };
    }

    private discoverFixtures(fixtures: Fixture[], parameters: Record<string, string | number>): unknown {
        const withGenres = parameters.with_genres
            ? String(parameters.with_genres)
                  .split(/[|,]/)
                  .map(Number)
                  .filter((genreId) => !Number.isNaN(genreId))
            : [];

        const filtered =
            withGenres.length > 0
                ? fixtures.filter((fixture) => fixture.genres?.some((genre) => withGenres.includes(genre.id)))
                : fixtures;

        return this.paginate(this.toResults(filtered));
    }

    private personCredits(fixtures: Fixture[], personId: number): unknown {
        const results = this.toResults(fixtures);
        const cast: Record<string, unknown>[] = [];
        const crew: Record<string, unknown>[] = [];

        fixtures.forEach((fixture, index) => {
            const base = results[index]!;
            const castCredit = fixture.credits?.cast?.find((member) => member.id === personId);

            if (castCredit) {
                cast.push({ ...base, character: castCredit.character ?? null });
            }

            const crewCredits = fixture.credits?.crew?.filter((member) => member.id === personId) ?? [];

            for (const credit of crewCredits) {
                crew.push({ ...base, job: credit.job ?? null, department: credit.department ?? null });
            }

            if (fixture.created_by?.some((creator) => creator.id === personId)) {
                crew.push({ ...base, job: 'Creator', department: 'Directing' });
            }
        });

        return { cast, crew };
    }

    private find(fixtures: Fixture[], id?: string): Fixture {
        const fixture = fixtures.find((media) => media.id === Number(id));

        if (!fixture) {
            throw new Error(`TMDB fixture not found: ${id}`);
        }

        return fixture;
    }
}

export default facade(FakeTMDBService);
