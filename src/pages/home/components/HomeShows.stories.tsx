import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { onMounted, ref } from 'vue';

import { seedSampleCollection } from '@/lib/storybook/collection';
import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';
import { NOW } from '@/lib/time';
import Show from '@/models/Show';

import HomeShows from './HomeShows.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta<typeof HomeShows> = {
    title: 'Organisms/HomeShows',
    component: HomeShows,
};

const EXTRA_SHOWS: { name: string; episodeName: string }[] = [
    { name: 'The Wire', episodeName: 'The Target' },
    { name: 'Better Call Saul', episodeName: 'Uno' },
    { name: 'Chernobyl', episodeName: '1:23:45' },
    { name: 'Mr. Robot', episodeName: 'eps1.0_hellofriend.mov' },
    { name: 'Fargo', episodeName: "The Crocodile's Dilemma" },
    { name: 'Dark', episodeName: 'Secrets' },
    { name: 'The Bear', episodeName: 'System' },
    { name: 'Andor', episodeName: 'Kassa' },
    { name: 'Silo', episodeName: 'Freedom Day' },
    { name: 'Slow Horses', episodeName: "Failure's Contagious" },
    { name: 'Mad Men', episodeName: 'Smoke Gets in Your Eyes' },
    { name: 'The Sopranos', episodeName: 'Pilot' },
    { name: 'True Detective', episodeName: 'The Long Bright Dark' },
    { name: 'The Leftovers', episodeName: 'International Assassin' },
    { name: 'Station Eleven', episodeName: 'Wheel of Fire' },
    {
        name: 'The Assassination of Jesse James by the Coward Robert Ford: Limited Series',
        episodeName: 'The One Where Everybody Finds Out About Everything That Happened Last Summer',
    },
    {
        name: 'Twin Peaks',
        episodeName: 'Chapter 4: The Mysterious Stranger Who Arrived at the Red Room Before Midnight',
    },
    {
        name: 'The Extraordinary Adventures of the Midnight Observatory Chronicles: Unabridged Edition',
        episodeName: 'Episode 4',
    },
];

export const Default: Story = {
    render: () => ({
        setup() {
            const collection = useSampleCollection();

            return () => collection.value && <HomeShows />;
        },
    }),
};

export const Truncated: Story = {
    render: () => ({
        setup() {
            const ready = ref(false);

            onMounted(async () => {
                await seedSampleCollection();

                for (const [index, extra] of EXTRA_SHOWS.entries()) {
                    const show = await Show.create({ name: extra.name });

                    await show.updateWatchingStatus('watching');

                    const season = await show.relatedSeasons.create({ number: 1 });

                    await season.relatedEpisodes.create({
                        name: extra.episodeName,
                        number: 1,
                        publishedAt: new Date(NOW - (index + 1) * DAY_MILLISECONDS),
                    });
                    await show.watchProgress.updateValue({ refresh: true, loadRelations: true });
                }

                ready.value = true;
            });

            return () => ready.value && <HomeShows />;
        },
    }),
};

export default meta;
