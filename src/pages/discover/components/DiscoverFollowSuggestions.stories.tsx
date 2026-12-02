import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { mocked, spyOn } from 'storybook/test';
import { computed, ref } from 'vue';

import { useFollowing } from '@/lib/composables/useFollowing';
import FollowAction from '@/models/FollowAction';
import Discovery from '@/services/Discovery';

import DiscoverFollowSuggestions from './DiscoverFollowSuggestions.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Organisms/DiscoverFollowSuggestions',
    component: DiscoverFollowSuggestions,
    beforeEach: () => {
        const alice = SolidFake.fakeProfile();
        const followSuggestions = [
            SolidFake.fakeProfile('Diana Ross'),
            SolidFake.fakeProfile('Nina Simone'),
            SolidFake.fakeProfile('Miles Davis'),
        ];
        const followees = ref<string[]>([]);
        const dismissed = ref(false);
        const discovery = Discovery.requireInstance();

        SolidFake.setState({
            session: SolidFake.fakeSession(alice),
            previousSession: { profile: alice, loginUrl: alice.webId, authenticator: 'inrupt', error: null },
        });

        mocked(useFollowing).mockReturnValue({
            followees: computed(() => followees.value),
            loading: ref(false),
            isFollowing: (webId) => followees.value.includes(webId),
        });
        spyOn(discovery, 'fetchFollowSuggestions').mockImplementation(async () => {
            if (dismissed.value) {
                return [];
            }

            return followSuggestions.filter((person) => !followees.value.includes(person.webId));
        });
        spyOn(discovery, 'follow').mockImplementation(async (webId) => {
            if (!followees.value.includes(webId)) {
                followees.value = [...followees.value, webId];
            }

            return new FollowAction({ followee: webId });
        });
        spyOn(discovery, 'dismissFollowSuggestions').mockImplementation(() => {
            dismissed.value = true;
        });
    },
    render: () => (
        <div class="max-w-5xl">
            <DiscoverFollowSuggestions />
        </div>
    ),
};

export const Default: Story = {};

export const Empty: Story = {
    beforeEach: () => {
        spyOn(Discovery.requireInstance(), 'fetchFollowSuggestions').mockResolvedValue([]);
    },
};

export default meta;
