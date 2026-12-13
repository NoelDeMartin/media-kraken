import { useSelection } from '@aerogel/core';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { computed, watch } from 'vue';

import { sampleShow } from '@/lib/storybook/collection';
import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';
import type Episode from '@/models/Episode';

import ShowSeason from './ShowSeason.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    show: string;
    season: number;
    open: boolean;
    selectable: boolean;
};

const meta: Meta<StoryArgs> = {
    title: 'Organisms/ShowSeason',
    component: ShowSeason,
    args: { show: 'Severance', season: 2, open: true, selectable: false },
    render: (args) => ({
        setup() {
            const collection = useSampleCollection();
            const season = computed(
                () =>
                    collection.value &&
                    sampleShow(collection.value, args.show).seasons?.find(({ number }) => number === args.season),
            );
            const unwatchedEpisodes = computed(() =>
                (season.value?.episodes ?? []).filter((episode) => !episode.watched),
            );
            const selection = useSelection(unwatchedEpisodes, { key: 'url' });

            watch(
                unwatchedEpisodes,
                (episodes) => {
                    if (args.selectable && episodes[0]) {
                        selection.toggle(episodes[0], true);
                    }
                },
                { immediate: true },
            );

            function onSelect(episodes: Episode[], value: boolean, range: boolean) {
                const [episode] = episodes;

                if (episodes.length === 1 && episode) {
                    selection.toggle(episode, value, { range });

                    return;
                }

                selection.toggleMany(episodes, value);
            }

            return () =>
                season.value && (
                    <div class="max-w-3xl">
                        <ShowSeason
                            season={season.value}
                            open={args.open}
                            selectable={args.selectable}
                            selected={selection.keys.value}
                            onSelect={onSelect}
                        />
                    </div>
                );
        },
    }),
};

export const PartiallyWatched: Story = {};

export const Selectable: Story = { args: { selectable: true } };

export const Watched: Story = { args: { season: 1 } };

export const Upcoming: Story = { args: { show: 'Pluribus', season: 1 } };

export const Collapsed: Story = { args: { open: false } };

export default meta;
