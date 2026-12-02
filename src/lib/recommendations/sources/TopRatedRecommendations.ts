import { translate } from '@aerogel/core';
import IconTrophy from '~icons/ph/trophy-fill';

import TMDB from '@/services/TMDB';

import { cachedTMDB, fromTMDBMovie, fromTMDBShow } from '../helpers';
import RecommendationSource from '../RecommendationSource';
import type { Recommendation, RecommendationBadge, RecommendationContext } from '../types';

export default class TopRatedRecommendations extends RecommendationSource {
    public readonly name = 'topRated';
    public readonly icon = IconTrophy;
    public readonly badgeClass = 'text-yellow-200';

    public isEligible(): boolean {
        return true;
    }

    public async fetchRecommendations(context: RecommendationContext): Promise<Recommendation[]> {
        const badge: RecommendationBadge = {
            source: this,
            reason: translate(
                context.mediaType === 'movie'
                    ? 'discover.recommendations.reasons.topRatedMovies'
                    : 'discover.recommendations.reasons.topRatedShows',
            ),
        };

        if (context.mediaType === 'movie') {
            const movies = await cachedTMDB('tmdb:movie/top_rated', () => TMDB.getTopRatedMovies());

            return movies.map((movie) => fromTMDBMovie(movie, badge, context));
        }

        const shows = await cachedTMDB('tmdb:tv/top_rated', () => TMDB.getTopRatedShows());

        return shows.map((show) => fromTMDBShow(show, badge, context));
    }
}
