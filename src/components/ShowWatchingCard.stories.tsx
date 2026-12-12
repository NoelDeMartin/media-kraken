import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import MediaGrid from '@/components/MediaGrid.vue';
import shows from '@/lib/stubs/solid-shows';
import { NOW } from '@/lib/time';
import Show from '@/models/Show';

import ShowWatchingCard from './ShowWatchingCard.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    show: string;
};

const meta: Meta<StoryArgs> = {
    title: 'Molecules/ShowWatchingCard',
    component: ShowWatchingCard,
    argTypes: {
        show: shows.control,
    },
    args: {
        show: shows.first,
    },
};

export const Primary: Story = {
    render(args) {
        const show = shows.resolve(args.show);

        return (
            <div style={{ maxWidth: '90vw', width: '90%', height: '90%', margin: '0 auto' }}>
                <ShowWatchingCard show={show} style={{ width: '14rem' }} />
            </div>
        );
    },
};

export const Grid: Story = {
    render: () => (
        <div style={{ maxWidth: '90vw', width: '90%', margin: '0 auto' }}>
            <MediaGrid itemWidth="14rem">
                {shows.all.map((show) => (
                    <ShowWatchingCard key={show.url} show={show} />
                ))}
            </MediaGrid>
        </div>
    ),
};

function createEdgeCaseShow(options: {
    slug: string;
    name: string;
    episodeName: string;
    seasonNumber?: number;
    episodeNumber?: number;
    backdropUrl?: string;
    upcoming?: boolean;
}): Show {
    const show = new Show({
        url: `local://shows/${options.slug}/index#it`,
        name: options.name,
        backdropUrl: options.backdropUrl,
    });

    const episode = {
        url: `local://shows/${options.slug}/season-1/episode-1#it`,
        seasonNumber: options.seasonNumber ?? 1,
        episodeNumber: options.episodeNumber ?? 1,
        name: options.episodeName,
        publishedAt: new Date(options.upcoming ? NOW + 3 * DAY_MILLISECONDS : NOW - DAY_MILLISECONDS),
    };

    show.getComputedAttribute('watchProgress').setValue({
        releasedPendingCount: options.upcoming ? 0 : 1,
        nextReleasedEpisode: options.upcoming ? null : episode,
        unreleasedEpisodes: options.upcoming ? [episode] : [],
        watchedEpisodes: 0,
        watchedSeasons: 0,
        lastWatchedAt: null,
    });

    return show;
}

export const EdgeCases: Story = {
    render: () => {
        const backdropUrl = shows.all[0]?.backdropUrl;
        const edgeCases = [
            createEdgeCaseShow({
                slug: 'normal-show',
                name: 'The Wire',
                episodeName: 'The Target',
                seasonNumber: 1,
                episodeNumber: 1,
                backdropUrl,
            }),
            createEdgeCaseShow({
                slug: 'long-title',
                name: 'The Extraordinary Adventures of the Midnight Observatory Chronicles: Unabridged Edition',
                episodeName: 'Episode 4',
                seasonNumber: 1,
                episodeNumber: 4,
                backdropUrl,
            }),
            createEdgeCaseShow({
                slug: 'long-episode',
                name: 'Twin Peaks',
                episodeName: 'Chapter 4: The Mysterious Stranger Who Arrived at the Red Room Before Midnight',
                seasonNumber: 2,
                episodeNumber: 4,
                backdropUrl,
            }),
            createEdgeCaseShow({
                slug: 'long-both',
                name: 'The Assassination of Jesse James by the Coward Robert Ford: The Complete Limited Series',
                episodeName: 'The One Where Everybody Finds Out About Everything That Happened Last Summer',
                seasonNumber: 10,
                episodeNumber: 14,
                backdropUrl,
            }),
            createEdgeCaseShow({
                slug: 'long-title-upcoming',
                name: 'The Extraordinary Adventures of the Midnight Observatory Chronicles: Unabridged Edition',
                episodeName: 'Chapter 4: The Mysterious Stranger Who Arrived at the Red Room Before Midnight',
                seasonNumber: 2,
                episodeNumber: 4,
                backdropUrl,
                upcoming: true,
            }),
        ];

        return (
            <div style={{ maxWidth: '90vw', width: '90%', margin: '0 auto' }}>
                <MediaGrid itemWidth="14rem">
                    {edgeCases.map((show) => (
                        <ShowWatchingCard key={show.url} show={show} />
                    ))}
                </MediaGrid>
            </div>
        );
    },
};

export default meta;
