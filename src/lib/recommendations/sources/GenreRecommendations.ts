import { translate } from '@aerogel/core';
import IconMask from '~icons/ph/mask-happy-fill';

import { formatGenre } from '@/lib/formatting';
import { tmdbGenreId } from '@/lib/genres';
import { TMDB_GENRES } from '@/lib/tmdb';
import TMDB from '@/services/TMDB';

import { cachedTMDB, fromTMDBMovie, fromTMDBShow, hasEnoughHistory, resolveSettledLists } from '../helpers';
import RecommendationSource from '../RecommendationSource';
import type { Recommendation, RecommendationBadge, RecommendationContext, RecommendationMediaType } from '../types';

const MIN_GENRE_COUNT = 3;
const MAX_GENRE_QUERIES = 3;

export default class GenreRecommendations extends RecommendationSource {
    public readonly name = 'genre';
    public readonly icon = IconMask;
    public readonly badgeClass = 'text-indigo-200';

    public isEligible(context: RecommendationContext): boolean {
        return hasEnoughHistory(context) && this.getEligibleGenres(context).length > 0;
    }

    public async fetchRecommendations(context: RecommendationContext): Promise<Recommendation[]> {
        const genres = this.getEligibleGenres(context).slice(0, MAX_GENRE_QUERIES);

        return resolveSettledLists(
            genres.map(async (entry) => {
                const rawGenreId = tmdbGenreId(entry.key)!;
                const discoverGenreId = this.mapDiscoverGenreId(rawGenreId, context.mediaType);
                const badge: RecommendationBadge = {
                    source: this,
                    reason: translate('discover.recommendations.reasons.genre', {
                        genre: formatGenre(entry.key),
                    }),
                };

                if (context.mediaType === 'movie') {
                    const movies = await cachedTMDB(`tmdb:discover/movie:${discoverGenreId}`, () =>
                        TMDB.discoverMovies({
                            with_genres: String(discoverGenreId),
                            sort_by: 'popularity.desc',
                            'vote_count.gte': 100,
                        }),
                    );

                    return movies.map((movie) => fromTMDBMovie(movie, badge, context));
                }

                const shows = await cachedTMDB(`tmdb:discover/tv:${discoverGenreId}`, () =>
                    TMDB.discoverShows({
                        with_genres: String(discoverGenreId),
                        sort_by: 'popularity.desc',
                        'vote_count.gte': 50,
                    }),
                );

                return shows.map((show) => fromTMDBShow(show, badge, context));
            }),
        );
    }

    private getEligibleGenres(context: RecommendationContext) {
        const stats =
            context.mediaType === 'movie' ? context.snapshot.mediaStats.movies : context.snapshot.mediaStats.shows;

        return stats.genres.filter((entry) => tmdbGenreId(entry.key) !== null && entry.count >= MIN_GENRE_COUNT);
    }

    private mapDiscoverGenreId(genreId: number, mediaType: RecommendationMediaType): number {
        if (mediaType === 'show' && genreId === TMDB_GENRES['Science Fiction']) {
            return TMDB_GENRES['Sci-Fi & Fantasy'];
        }

        return genreId;
    }
}
