import { translate } from '@aerogel/core';
import IconUser from '~icons/ph/user-fill';

import TMDB from '@/services/TMDB';

import {
    cachedTMDB,
    deduplicateById,
    fromTMDBMovie,
    fromTMDBShow,
    hasEnoughHistory,
    isEligibleRecommendation,
    resolveSettledLists,
} from '../helpers';
import RecommendationSource from '../RecommendationSource';
import type { Recommendation, RecommendationBadge, RecommendationContext } from '../types';

const MIN_MOVIE_PERSON_COUNT = 3;
const MIN_SHOW_PERSON_COUNT = 2;
const MAX_MAKERS_PER_QUERY = 2;
const MAX_ACTORS_PER_QUERY = 2;
const MAX_CREDITS_PER_PERSON = 10;
const MOVIE_VOTE_COUNT_FLOOR = 50;
const SHOW_VOTE_COUNT_FLOOR = 25;
const TALK_GENRE_ID = 10767;
const NEWS_GENRE_ID = 10763;
const EXCLUDED_ACTOR_GENRE_IDS = new Set([TALK_GENRE_ID, NEWS_GENRE_ID]);
const SHOW_MAKER_JOBS = new Set(['Creator', 'Executive Producer']);

export default class PeopleRecommendations extends RecommendationSource {
    public readonly name = 'people';
    public readonly icon = IconUser;
    public readonly badgeClass = 'text-sky-200';

    public isEligible(context: RecommendationContext): boolean {
        if (!hasEnoughHistory(context)) {
            return false;
        }

        const { makers, cast } = this.getEligiblePeople(context);

        return makers.length > 0 || cast.length > 0;
    }

    public async fetchRecommendations(context: RecommendationContext): Promise<Recommendation[]> {
        const { makers, cast } = this.getEligiblePeople(context);
        const selectedMakers = makers.slice(0, MAX_MAKERS_PER_QUERY);
        const selectedCast = cast.slice(0, MAX_ACTORS_PER_QUERY);

        return resolveSettledLists([
            ...selectedMakers.map(({ key }) => this.fetchMakerRecommendations(key, context)),
            ...selectedCast.map(({ key }) => this.fetchCastRecommendations(key, context)),
        ]);
    }

    private async fetchMakerRecommendations(
        person: { tmdbId: number | null; name: string },
        context: RecommendationContext,
    ): Promise<Recommendation[]> {
        if (context.mediaType === 'movie') {
            const credits = await this.fetchPersonMovieCredits(person.tmdbId!);
            const badge: RecommendationBadge = {
                source: this,
                reason: translate('discover.recommendations.reasons.director', { name: person.name }),
            };

            return this.selectPersonRecommendations(
                this.sortByPopularity(
                    credits.crew.filter(
                        (credit) =>
                            credit.job === 'Director' &&
                            this.meetsVoteCountFloor(credit.vote_count, MOVIE_VOTE_COUNT_FLOOR),
                    ),
                ).map((credit) => fromTMDBMovie(credit, badge, context)),
                context,
            );
        }

        const credits = await this.fetchPersonShowCredits(person.tmdbId!);
        const badge: RecommendationBadge = {
            source: this,
            reason: translate('discover.recommendations.reasons.creator', { name: person.name }),
        };

        return this.selectPersonRecommendations(
            this.sortByPopularity(
                credits.crew.filter(
                    (credit) =>
                        Boolean(credit.job && SHOW_MAKER_JOBS.has(credit.job)) &&
                        this.meetsVoteCountFloor(credit.vote_count, SHOW_VOTE_COUNT_FLOOR),
                ),
            ).map((credit) => fromTMDBShow(credit, badge, context)),
            context,
        );
    }

    private async fetchCastRecommendations(
        person: { tmdbId: number | null; name: string },
        context: RecommendationContext,
    ): Promise<Recommendation[]> {
        const badge: RecommendationBadge = {
            source: this,
            reason: translate('discover.recommendations.reasons.actor', { name: person.name }),
        };

        if (context.mediaType === 'movie') {
            const credits = await this.fetchPersonMovieCredits(person.tmdbId!);

            return this.selectPersonRecommendations(
                this.filterAndSortCastCredits(credits.cast, MOVIE_VOTE_COUNT_FLOOR).map((credit) =>
                    fromTMDBMovie(credit, badge, context),
                ),
                context,
            );
        }

        const credits = await this.fetchPersonShowCredits(person.tmdbId!);

        return this.selectPersonRecommendations(
            this.filterAndSortCastCredits(credits.cast, SHOW_VOTE_COUNT_FLOOR).map((credit) =>
                fromTMDBShow(credit, badge, context),
            ),
            context,
        );
    }

    private getEligiblePeople(context: RecommendationContext) {
        const stats =
            context.mediaType === 'movie' ? context.snapshot.mediaStats.movies : context.snapshot.mediaStats.shows;
        const minCount = context.mediaType === 'movie' ? MIN_MOVIE_PERSON_COUNT : MIN_SHOW_PERSON_COUNT;

        return {
            makers: stats.makers.filter((entry) => entry.key.tmdbId !== null && entry.count >= minCount),
            cast: stats.cast.filter((entry) => entry.key.tmdbId !== null && entry.count >= minCount),
        };
    }

    private fetchPersonMovieCredits(tmdbId: number) {
        return cachedTMDB(`tmdb:person/${tmdbId}/movie_credits`, () => TMDB.getPersonMovieCredits(tmdbId));
    }

    private fetchPersonShowCredits(tmdbId: number) {
        return cachedTMDB(`tmdb:person/${tmdbId}/tv_credits`, () => TMDB.getPersonShowCredits(tmdbId));
    }

    private isSelfAppearance(character?: string | null): boolean {
        return Boolean(character && /\bself\b/i.test(character));
    }

    private hasExcludedActorGenre(genreIds?: number[]): boolean {
        return Boolean(genreIds?.some((id) => EXCLUDED_ACTOR_GENRE_IDS.has(id)));
    }

    private filterAndSortCastCredits<
        T extends { character?: string | null; genre_ids?: number[]; vote_count?: number; popularity?: number },
    >(credits: T[], voteCountFloor: number): T[] {
        return this.sortByPopularity(
            credits.filter(
                (credit) =>
                    !this.isSelfAppearance(credit.character) &&
                    !this.hasExcludedActorGenre(credit.genre_ids) &&
                    this.meetsVoteCountFloor(credit.vote_count, voteCountFloor),
            ),
        );
    }

    private sortByPopularity<T extends { popularity?: number }>(credits: T[]): T[] {
        return credits.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    }

    private meetsVoteCountFloor(voteCount: number | undefined, floor: number): boolean {
        return voteCount === undefined || voteCount >= floor;
    }

    private selectPersonRecommendations(
        recommendations: Recommendation[],
        context: RecommendationContext,
    ): Recommendation[] {
        return deduplicateById(
            recommendations.filter((recommendation) => isEligibleRecommendation(recommendation, context)),
        ).slice(0, MAX_CREDITS_PER_PERSON);
    }
}
