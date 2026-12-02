import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { spyOn } from 'storybook/test';

import { canonicalMovieId, canonicalShowId, shuffle, type Recommendation } from '@/lib/recommendations';
import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';
import stubMovies from '@/lib/stubs/solid-movies';
import { tmdbMovieUrl } from '@/lib/tmdb';
import Movie from '@/models/Movie';
import type Show from '@/models/Show';
import { provideFollowingLists } from '@/pages/discover/composables/useFollowingLists';
import Discovery from '@/services/Discovery';

import DiscoverRecommendations from './DiscoverRecommendations.vue';

type Story = StoryObj<typeof meta>;

function getSource(name: string) {
    return Discovery.recommendationSources.find((source) => source.name === name)!;
}

const SAMPLE_SOURCES = [
    { source: getSource('genre'), reason: 'Popular in Science Fiction, one of your most watched genres' },
    { source: getSource('people'), reason: 'Directed by Christopher Nolan, one of your most watched directors' },
    { source: getSource('bestRated'), reason: 'Recommended because you rated Inception highly' },
    { source: getSource('followingLists'), reason: 'Appears in 2 lists from people you follow' },
    { source: getSource('trending'), reason: 'Trending this week on TMDB' },
    { source: getSource('topRated'), reason: 'One of the top rated movies on TMDB' },
];

const SAMPLE_MOVIES_WITH_POSTERS = stubMovies.all.filter(
    (movie) => movie.posterUrl && movie.title !== 'Invalid Poster',
) as Movie[];
const SAMPLE_POSTERS = SAMPLE_MOVIES_WITH_POSTERS.map((movie) => movie.posterUrl!);

function makeSampleRecommendations(movies: Movie[], shows: Show[]): Recommendation[] {
    const pendingMovies: Recommendation[] = movies
        .filter((movie) => movie.watchingStatus === 'pending' && movie.tmdbId !== null)
        .slice(0, 3)
        .map((movie, index) => ({
            id: canonicalMovieId(movie.tmdbId!),
            mediaType: 'movie',
            tmdbId: movie.tmdbId,
            title: movie.title,
            posterUrl: movie.posterUrl ?? SAMPLE_POSTERS[index % SAMPLE_POSTERS.length],
            releaseYear: movie.releaseYear,
            badges:
                index === 0
                    ? [SAMPLE_SOURCES[0]!, SAMPLE_SOURCES[2]!]
                    : [SAMPLE_SOURCES[index % SAMPLE_SOURCES.length]!],
            pendingMedia: movie,
        }));

    const pendingShows: Recommendation[] = shows
        .filter((show) => show.watchingStatus === 'pending' && show.tmdbId !== null)
        .slice(0, 2)
        .map((show, index) => ({
            id: canonicalShowId(show.tmdbId!),
            mediaType: 'show',
            tmdbId: show.tmdbId,
            title: show.name,
            posterUrl: show.posterUrl,
            releaseYear: show.releaseYear,
            badges: [SAMPLE_SOURCES[index % SAMPLE_SOURCES.length]!],
            pendingMedia: show,
        }));

    const extraMovies: Recommendation[] = Array.from({ length: 12 }, (_, index) => {
        const template = SAMPLE_MOVIES_WITH_POSTERS[index % SAMPLE_MOVIES_WITH_POSTERS.length];
        const tmdbId = 10001 + index;
        const title = template?.title ?? `Recommended Movie ${index + 1}`;
        const posterUrl = template?.posterUrl;
        const releaseYear = template?.releaseYear ?? 2020 + (index % 5);
        const listMedia = new Movie({
            title,
            description: template?.description ?? 'A recommended movie from your Discover feed.',
            posterUrl,
            externalUrls: [tmdbMovieUrl(tmdbId)],
        });

        return {
            id: canonicalMovieId(tmdbId),
            mediaType: 'movie',
            tmdbId,
            title,
            posterUrl,
            releaseYear,
            listMedia,
            badges:
                index % 4 === 1
                    ? [
                          SAMPLE_SOURCES[(index + 1) % SAMPLE_SOURCES.length]!,
                          SAMPLE_SOURCES[(index + 3) % SAMPLE_SOURCES.length]!,
                      ]
                    : [SAMPLE_SOURCES[(index + 1) % SAMPLE_SOURCES.length]!],
        };
    });

    const extraShows: Recommendation[] = Array.from({ length: 8 }, (_, index) => ({
        id: canonicalShowId(index + 100),
        mediaType: 'show',
        tmdbId: index + 100,
        title: `Recommended Show ${index + 1}`,
        releaseYear: 2021 + (index % 4),
        listMedia: shows[index % Math.max(shows.length, 1)],
        badges: [SAMPLE_SOURCES[(index + 1) % SAMPLE_SOURCES.length]!],
    }));

    return [...pendingMovies, ...extraMovies, ...pendingShows, ...extraShows];
}

function setupSampleRecommendations() {
    const discovery = Discovery.requireInstance();

    discovery.setState({ dismissedRecommendations: [] });
    spyOn(discovery, 'generateRecommendations').mockImplementation(async ({ mediaType, movies, shows }) =>
        shuffle(
            makeSampleRecommendations(movies, shows).filter((item) => item.mediaType === mediaType),
            Math.random,
        ),
    );
}

const meta: Meta = {
    title: 'Organisms/DiscoverRecommendations',
    component: DiscoverRecommendations,
    render: () => ({
        setup() {
            const collection = useSampleCollection();

            provideFollowingLists();

            return () =>
                collection.value && (
                    <div class="max-w-5xl">
                        <DiscoverRecommendations />
                    </div>
                );
        },
    }),
};

export const Default: Story = {
    beforeEach: setupSampleRecommendations,
};

export const Loading: Story = {
    beforeEach: () => {
        const discovery = Discovery.requireInstance();

        discovery.setState({ dismissedRecommendations: [] });
        spyOn(discovery, 'generateRecommendations').mockImplementation(() => new Promise(() => {}));
    },
};

export const Empty: Story = {
    beforeEach: () => {
        const discovery = Discovery.requireInstance();

        discovery.setState({ dismissedRecommendations: [] });
        spyOn(discovery, 'generateRecommendations').mockResolvedValue([]);
    },
};

export default meta;
