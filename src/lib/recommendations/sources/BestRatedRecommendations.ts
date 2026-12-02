import { translate } from '@aerogel/core';
import IconStar from '~icons/ph/star-fill';

import { mediaDisplayName } from '@/lib/media';
import type Movie from '@/models/Movie';
import type Show from '@/models/Show';
import TMDB from '@/services/TMDB';

import { cachedTMDB, fromTMDBMovie, fromTMDBShow, resolveSettledLists, sampleItems } from '../helpers';
import RecommendationSource from '../RecommendationSource';
import type { Recommendation, RecommendationBadge, RecommendationContext } from '../types';

const MIN_BEST_RATING = 7;
const PREFERRED_BEST_RATING = 8;
const MAX_BEST_RATED_SEEDS = 4;

export default class BestRatedRecommendations extends RecommendationSource {
    public readonly name = 'bestRated';
    public readonly icon = IconStar;
    public readonly badgeClass = 'text-amber-200';

    public isEligible(context: RecommendationContext): boolean {
        return this.getBestRatedSeeds(context).length > 0;
    }

    public async fetchRecommendations(context: RecommendationContext): Promise<Recommendation[]> {
        const seeds = sampleItems(this.getBestRatedSeeds(context), MAX_BEST_RATED_SEEDS, context.random);

        return resolveSettledLists(
            seeds.map(async (seed) => {
                const badge: RecommendationBadge = {
                    source: this,
                    reason: translate('discover.recommendations.reasons.bestRated', { title: mediaDisplayName(seed) }),
                };

                if (context.mediaType === 'movie') {
                    const movies = await cachedTMDB(`tmdb:movie/${seed.tmdbId}/recommendations`, () =>
                        TMDB.getMovieRecommendations(seed.tmdbId!),
                    );

                    return movies.map((movie) => fromTMDBMovie(movie, badge, context));
                }

                const shows = await cachedTMDB(`tmdb:tv/${seed.tmdbId}/recommendations`, () =>
                    TMDB.getShowRecommendations(seed.tmdbId!),
                );

                return shows.map((show) => fromTMDBShow(show, badge, context));
            }),
        );
    }

    private getBestRatedSeeds(context: RecommendationContext): (Movie | Show)[] {
        const candidates: (Movie | Show)[] =
            context.mediaType === 'movie'
                ? context.movies.filter((movie) => movie.watchingStatus === 'watched')
                : context.shows.filter(
                      (show) => show.watchingStatus === 'watching' || show.watchingStatus === 'completed',
                  );

        const pool = candidates.filter((media) => media.tmdbId !== null && (media.rating ?? 0) >= MIN_BEST_RATING);
        const preferred = pool.filter((media) => (media.rating ?? 0) >= PREFERRED_BEST_RATING);

        return preferred.length > 0 ? preferred : pool;
    }
}
