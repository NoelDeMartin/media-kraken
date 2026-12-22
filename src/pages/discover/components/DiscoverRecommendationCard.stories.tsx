import type { Meta, StoryObj } from '@storybook/vue3-vite';

import MediaGrid from '@/components/MediaGrid.vue';
import { canonicalMovieId, type Recommendation, type RecommendationBadge } from '@/lib/recommendations';
import movies from '@/lib/stubs/solid-movies';
import type Movie from '@/models/Movie';
import Discovery from '@/services/Discovery';

import DiscoverRecommendationCard from './DiscoverRecommendationCard.vue';

type Story = StoryObj<typeof meta>;

const sampleMovie = movies.all[0] as Movie;

function getSource(name: string) {
    return Discovery.recommendationSources.find((source) => source.name === name)!;
}

function makeRecommendation(
    movie: Movie,
    badges: RecommendationBadge[],
    options: { pending?: boolean } = {},
): Recommendation {
    const tmdbId = movie.tmdbId ?? 1;

    return {
        id: canonicalMovieId(tmdbId),
        mediaType: 'movie',
        tmdbId,
        title: movie.title,
        posterUrl: movie.posterUrl,
        releaseYear: movie.releaseYear,
        badges,
        overview: movie.description,
        pendingMedia: options.pending ? movie : undefined,
    };
}

const meta: Meta = {
    title: 'Molecules/DiscoverRecommendationCard',
    component: DiscoverRecommendationCard,
    beforeEach() {
        Discovery.setState({ dismissedRecommendations: [] });
    },
};

export const SingleBadge: Story = {
    render: () => (
        <div class="w-44">
            <DiscoverRecommendationCard
                recommendation={makeRecommendation(sampleMovie, [
                    { source: getSource('trending'), reason: 'Trending this week on TMDB' },
                ])}
            />
        </div>
    ),
};

export const MultipleBadges: Story = {
    render: () => (
        <div class="w-44">
            <DiscoverRecommendationCard
                recommendation={makeRecommendation(sampleMovie, [
                    {
                        source: getSource('genre'),
                        reason: 'Popular in Science Fiction, one of your most watched genres',
                    },
                    { source: getSource('bestRated'), reason: 'Recommended because you rated Inception highly' },
                    { source: getSource('followingLists'), reason: 'Appears in 3 lists from people you follow' },
                ])}
            />
        </div>
    ),
};

export const PendingInWatchlist: Story = {
    render: () => (
        <div class="w-44">
            <DiscoverRecommendationCard
                recommendation={makeRecommendation(
                    sampleMovie,
                    [
                        {
                            source: getSource('people'),
                            reason: 'Directed by Christopher Nolan, one of your most watched directors',
                        },
                        { source: getSource('topRated'), reason: 'One of the top rated movies on TMDB' },
                    ],
                    { pending: true },
                )}
            />
        </div>
    ),
};

export const AllSources: Story = {
    render: () => {
        const items: Recommendation[] = [
            makeRecommendation(movies.all[0]!, [
                { source: getSource('genre'), reason: 'Popular in Science Fiction, one of your most watched genres' },
            ]),
            makeRecommendation(movies.all[1] ?? sampleMovie, [
                {
                    source: getSource('people'),
                    reason: 'Directed by Christopher Nolan, one of your most watched directors',
                },
            ]),
            makeRecommendation(movies.all[2] ?? sampleMovie, [
                { source: getSource('bestRated'), reason: 'Recommended because you rated Inception highly' },
            ]),
            makeRecommendation(movies.all[4] ?? sampleMovie, [
                { source: getSource('followingLists'), reason: 'Appears in 2 lists from people you follow' },
            ]),
            makeRecommendation(movies.all[5] ?? sampleMovie, [
                { source: getSource('trending'), reason: 'Trending this week on TMDB' },
            ]),
            makeRecommendation(
                movies.all[6] ?? sampleMovie,
                [{ source: getSource('topRated'), reason: 'One of the top rated movies on TMDB' }],
                { pending: true },
            ),
        ];

        return (
            <div style={{ maxWidth: '90vw', width: '90%', margin: '0 auto' }}>
                <MediaGrid>
                    {items.map((recommendation, index) => (
                        <DiscoverRecommendationCard key={index} recommendation={recommendation} />
                    ))}
                </MediaGrid>
            </div>
        );
    },
};

export default meta;
