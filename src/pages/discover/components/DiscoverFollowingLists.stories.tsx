import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import type { ModelWithUrl } from 'soukai-bis';
import { mocked, spyOn } from 'storybook/test';
import { computed, ref } from 'vue';

import { useFollowing } from '@/lib/composables/useFollowing';
import lists from '@/lib/stubs/solid-lists';
import type List from '@/models/List';
import { provideFollowingLists } from '@/pages/discover/composables/useFollowingLists';
import Discovery from '@/services/Discovery';

import DiscoverFollowingLists from './DiscoverFollowingLists.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    state: 'lists' | 'loading' | 'noLists' | 'noFollowing';
};

const meta: Meta<StoryArgs> = {
    title: 'Organisms/DiscoverFollowingLists',
    component: DiscoverFollowingLists,
    args: {
        state: 'lists',
    },
    beforeEach: ({ args }) => {
        const alice = SolidFake.fakeProfile();
        const followees = [SolidFake.fakeProfile('Bob Marley'), SolidFake.fakeProfile('Charlie Parker')];
        const followeeWebIds = args.state === 'noFollowing' ? [] : followees.map((person) => person.webId);
        const discovery = Discovery.requireInstance();

        SolidFake.setState({
            session: SolidFake.fakeSession(alice),
            previousSession: { profile: alice, loginUrl: alice.webId, authenticator: 'inrupt', error: null },
        });

        mocked(useFollowing).mockReturnValue({
            followees: computed(() => followeeWebIds),
            loading: ref(false),
            isFollowing: (webId) => followeeWebIds.includes(webId),
        });
        spyOn(discovery, 'fetchFollowees').mockImplementation(async (webIds) => {
            if (args.state === 'loading') {
                return new Promise(() => {});
            }

            const targetWebIds = webIds ?? followeeWebIds;

            return followees.filter((person) => targetWebIds.includes(person.webId));
        });
        spyOn(discovery, 'fetchPublicLists').mockImplementation(async (owner) => {
            if (args.state === 'noLists') {
                return [];
            }

            const ownerLists = owner === followees[0] ? lists.all.slice(0, 3) : lists.all.slice(3);

            return ownerLists as ModelWithUrl<List>[];
        });
    },
    render: () => ({
        setup() {
            provideFollowingLists();

            return () => (
                <div class="max-w-5xl">
                    <DiscoverFollowingLists />
                </div>
            );
        },
    }),
};

export const Default: Story = {};

export const Loading: Story = {
    args: { state: 'loading' },
};

export const NoLists: Story = {
    args: { state: 'noLists' },
};

export const NoFollowing: Story = {
    args: { state: 'noFollowing' },
};

export default meta;
