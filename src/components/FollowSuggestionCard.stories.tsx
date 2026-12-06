import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import FollowSuggestionCard from './FollowSuggestionCard.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    profile: boolean;
    loading: boolean;
};

const meta: Meta<StoryArgs> = {
    title: 'Molecules/FollowSuggestionCard',
    component: FollowSuggestionCard,
    args: { profile: true, loading: false },
    render: (args) => {
        const profile = SolidFake.fakeProfile('Diana Ross');

        return (
            <div class="max-w-sm">
                <FollowSuggestionCard
                    webId={profile.webId}
                    profile={args.profile ? profile : null}
                    loading={args.loading}
                />
            </div>
        );
    },
};

export const Default: Story = {};

export const Loading: Story = { args: { loading: true } };

export const MissingProfile: Story = { args: { profile: false } };

export default meta;
