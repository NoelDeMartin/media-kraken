import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref, watch } from 'vue';

import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';

import MoviesTable from './MoviesTable.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    loading: boolean;
    empty: boolean;
    selectable: boolean;
};

const meta: Meta<StoryArgs> = {
    title: 'Organisms/MoviesTable',
    component: MoviesTable,
    args: { loading: false, empty: false, selectable: false },
    render: (args) => ({
        setup() {
            const collection = useSampleCollection();
            const page = ref(1);
            const selected = ref<string[]>([]);

            watch(
                collection,
                (value) => {
                    if (args.selectable && value) {
                        selected.value = value.movies.slice(0, 2).map((movie) => movie.url);
                    }
                },
                { immediate: true },
            );

            return () =>
                collection.value && (
                    <MoviesTable
                        movies={args.empty ? [] : collection.value.movies}
                        loading={args.loading}
                        selectable={args.selectable}
                        page={page.value}
                        selected={selected.value}
                        onUpdate:page={(value: number) => (page.value = value)}
                        onUpdate:selected={(value: string[]) => (selected.value = value)}
                    >
                        {{ empty: () => <p class="text-muted-text py-8 text-center">No results</p> }}
                    </MoviesTable>
                );
        },
    }),
};

export const Default: Story = {};

export const Selectable: Story = { args: { selectable: true } };

export const Loading: Story = { args: { loading: true } };

export const Empty: Story = { args: { empty: true } };

export default meta;
