import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import type { ModelWithUrl } from 'soukai-bis';
import { mocked, spyOn } from 'storybook/test';
import { computed, ref } from 'vue';

import { useFollowing } from '@/lib/composables/useFollowing';
import PageStory from '@/lib/storybook/PageStory.vue';
import lists from '@/lib/stubs/solid-lists';
import FollowAction from '@/models/FollowAction';
import type List from '@/models/List';
import Discovery from '@/services/Discovery';

import Profile from './Profile.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    state: 'other' | 'self' | 'guest';
    empty: boolean;
};

const alice = SolidFake.fakeProfile('Alice');
const bob = SolidFake.fakeProfile('Bob Marley');

const meta: Meta<StoryArgs> = {
    title: 'Pages/Profile',
    component: Profile,
    tags: ['!autodocs'],
    parameters: { layout: 'fullscreen' },
    args: {
        state: 'other',
        empty: false,
    },
    argTypes: {
        state: {
            control: 'select',
            options: ['other', 'self', 'guest'],
        },
    },
    beforeEach: ({ args }) => {
        const followees = ref<string[]>([]);

        if (args.state === 'guest') {
            SolidFake.fakeState({ status: 'loggedOut', error: null });
        } else {
            SolidFake.fakeState({ status: 'connected', user: alice, session: SolidFake.fakeSession(alice) });
        }
        SolidFake.rememberProfile(bob);

        const discovery = Discovery.requireInstance();

        mocked(useFollowing).mockReturnValue({
            followees: computed(() => followees.value),
            loading: ref(false),
            isFollowing: (webId) => followees.value.includes(webId),
        });
        spyOn(discovery, 'follow').mockImplementation(async (webId) => {
            if (!followees.value.includes(webId)) {
                followees.value = [...followees.value, webId];
            }

            return new FollowAction({ followee: webId });
        });
        spyOn(discovery, 'unfollow').mockImplementation(async (webId) => {
            followees.value = followees.value.filter((item) => item !== webId);
        });
        spyOn(discovery, 'fetchPublicLists').mockImplementation(async () =>
            args.empty ? [] : (lists.all.slice(0, 3) as ModelWithUrl<List>[]),
        );
    },
    render: (args) => (
        <PageStory route={{ name: 'profile', query: args.state === 'self' ? undefined : { webId: bob.webId } }} empty />
    ),
};

export const Default: Story = {};

export const Guest: Story = {
    args: { state: 'guest' },
};

export const NoLists: Story = {
    args: { empty: true },
};

export const Self: Story = {
    args: { state: 'self' },
};

export const SelfNoLists: Story = {
    name: 'Self (No Lists)',
    args: { state: 'self', empty: true },
};

export default meta;
