import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import type { ModelWithUrl } from 'soukai-bis';
import { mocked, spyOn } from 'storybook/test';
import { computed, ref } from 'vue';

import { useFollowing } from '@/lib/composition/following';
import PageStory from '@/lib/storybook/PageStory.vue';
import lists from '@/lib/stubs/solid-lists';
import FollowAction from '@/models/FollowAction';
import type List from '@/models/List';
import Discovery from '@/services/Discovery';

import Discover from './Index.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    state: 'lists' | 'loading' | 'noLists' | 'noFollowing' | 'guest' | 'disconnected';
};

const meta: Meta<StoryArgs> = {
    title: 'Pages/Discover',
    component: Discover,
    tags: ['!autodocs'],
    parameters: { layout: 'fullscreen' },
    args: {
        state: 'lists',
    },
    argTypes: {
        state: {
            control: 'select',
            options: ['lists', 'loading', 'noLists', 'noFollowing', 'guest', 'disconnected'],
        },
    },
    beforeEach: ({ args }) => {
        const alice = SolidFake.fakeProfile();
        const initialFollowees = [SolidFake.fakeProfile('Bob Marley'), SolidFake.fakeProfile('Charlie Parker')];
        const diana = SolidFake.fakeProfile('Diana Ross');
        const nina = SolidFake.fakeProfile('Nina Simone');
        const miles = SolidFake.fakeProfile('Miles Davis');
        const allSuggestions = [diana, nina, miles];
        const followees = ref<string[]>(
            args.state === 'noFollowing' ? [] : initialFollowees.map((person) => person.webId),
        );
        const dismissed = ref(false);

        SolidFake.setState({
            session: ['guest', 'disconnected'].includes(args.state) ? null : SolidFake.fakeSession(alice),
            previousSession:
                args.state === 'guest'
                    ? null
                    : { profile: alice, loginUrl: alice.webId, authenticator: 'inrupt', error: null },
        });

        const discovery = Discovery.requireInstance();

        mocked(useFollowing).mockReturnValue({
            followees: computed(() => followees.value),
            loading: ref(false),
            isFollowing: (webId) => followees.value.includes(webId),
        });
        spyOn(discovery, 'fetchFollowees').mockImplementation(async (webIds) => {
            if (args.state === 'loading') {
                return new Promise(() => {});
            }

            const allProfiles = [...initialFollowees, ...allSuggestions];
            const targetWebIds = webIds ?? followees.value;

            return allProfiles.filter((person) => targetWebIds.includes(person.webId));
        });
        spyOn(discovery, 'fetchSuggestions').mockImplementation(async () => {
            if (
                dismissed.value ||
                args.state === 'loading' ||
                args.state === 'guest' ||
                args.state === 'disconnected'
            ) {
                return [];
            }

            return allSuggestions.filter((person) => !followees.value.includes(person.webId));
        });
        spyOn(discovery, 'follow').mockImplementation(async (webId) => {
            if (!followees.value.includes(webId)) {
                followees.value = [...followees.value, webId];
            }

            return new FollowAction({ followee: webId });
        });
        spyOn(discovery, 'dismissSuggestions').mockImplementation(() => {
            dismissed.value = true;
        });
        spyOn(discovery, 'fetchPublicLists').mockImplementation(async (owner) => {
            if (args.state === 'noLists') {
                return [];
            }

            const ownerLists = owner === initialFollowees[0] ? lists.all.slice(0, 3) : lists.all.slice(3);

            return ownerLists as ModelWithUrl<List>[];
        });
    },
    render: () => <PageStory route={{ name: 'discover' }} empty />,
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

export const Guest: Story = {
    args: { state: 'guest' },
};

export const Disconnected: Story = {
    args: { state: 'disconnected' },
};

export default meta;
