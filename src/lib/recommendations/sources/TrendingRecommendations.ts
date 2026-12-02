import { translate } from '@aerogel/core';
import IconFire from '~icons/ph/fire-fill';

import TMDB from '@/services/TMDB';

import { cachedTMDB, fromTMDBMovie, fromTMDBShow } from '../helpers';
import RecommendationSource from '../RecommendationSource';
import type { Recommendation, RecommendationBadge, RecommendationContext } from '../types';

export default class TrendingRecommendations extends RecommendationSource {
    public readonly name = 'trending';
    public readonly icon = IconFire;
    public readonly badgeClass = 'text-orange-200';

    public isEligible(): boolean {
        return true;
    }

    public async fetchRecommendations(context: RecommendationContext): Promise<Recommendation[]> {
        const badge: RecommendationBadge = {
            source: this,
            reason: translate('discover.recommendations.reasons.trending'),
        };

        if (context.mediaType === 'movie') {
            const movies = await cachedTMDB('tmdb:trending/movie/week', () => TMDB.getTrendingMovies('week'));

            return movies.map((movie) => fromTMDBMovie(movie, badge, context));
        }

        const shows = await cachedTMDB('tmdb:trending/tv/week', () => TMDB.getTrendingShows('week'));

        return shows.map((show) => fromTMDBShow(show, badge, context));
    }
}
