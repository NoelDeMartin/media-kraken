import { translate } from '@aerogel/core';
import type { Component } from 'vue';

import type { Recommendation, RecommendationContext } from './types';

export default abstract class RecommendationSource {
    public abstract readonly name: string;
    public abstract readonly icon: Component;
    public abstract readonly badgeClass: string;

    public get label(): string {
        return translate(`discover.recommendations.sources.${this.name}`);
    }

    public abstract isEligible(context: RecommendationContext): boolean;

    public abstract fetchRecommendations(context: RecommendationContext): Promise<Recommendation[]>;
}
