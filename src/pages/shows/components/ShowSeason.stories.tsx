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
            const show = computed(() => collection.value && sampleShow(collection.value, args.show));
            const season = computed(() => show.value?.seasons?.find(({ number }) => number === args.season));
            const episodes = computed(() => season.value?.episodes ?? []);
            const selection = useSelection(episodes, { key: 'url' });

            watch(
                episodes,
                (items) => {
                    if (args.selectable && items[0]) {
                        selection.toggle(items[0], true);
                    }
                },
                { immediate: true },
            );

            return () =>
                show.value &&
                season.value && (
                    <div class="max-w-3xl">
                        <ShowSeason
                            show={show.value}
                            season={season.value}
                            open={args.open}
                            selectable={args.selectable}
                            selected={selection.keys.value}
                            onSelectEpisode={(episode: Episode, value: boolean, range: boolean) =>
                                selection.toggle(episode, value, { range })
                            }
                            onSelectSeason={(episodes: Episode[], value: boolean) =>
                                selection.toggleMany(episodes, value)
                            }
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
