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

import Discover from './Index.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    following: boolean;
};

const meta: Meta<StoryArgs> = {
    title: 'Pages/Discover',
    component: Discover,
    tags: ['!autodocs'],
    parameters: { layout: 'fullscreen' },
    args: { following: true },
    beforeEach: ({ args }) => {
        const alice = SolidFake.fakeProfile();
        const initialFollowees = [SolidFake.fakeProfile('Bob Marley'), SolidFake.fakeProfile('Charlie Parker')];
        const followSuggestions = [
            SolidFake.fakeProfile('Diana Ross'),
            SolidFake.fakeProfile('Nina Simone'),
            SolidFake.fakeProfile('Miles Davis'),
        ];
        const followees = ref<string[]>(args.following ? initialFollowees.map((person) => person.webId) : []);

        SolidFake.setState({
            session: SolidFake.fakeSession(alice),
            previousSession: { profile: alice, loginUrl: alice.webId, authenticator: 'inrupt', error: null },
        });

        const discovery = Discovery.requireInstance();

        discovery.setState({ dismissedRecommendations: [] });

        mocked(useFollowing).mockReturnValue({
            followees: computed(() => followees.value),
            loading: ref(false),
            isFollowing: (webId) => followees.value.includes(webId),
        });
        spyOn(discovery, 'fetchFollowees').mockImplementation(async (webIds) => {
            const allProfiles = [...initialFollowees, ...followSuggestions];
            const targetWebIds = webIds ?? followees.value;

            return allProfiles.filter((person) => targetWebIds.includes(person.webId));
        });
        spyOn(discovery, 'fetchFollowSuggestions').mockImplementation(async () =>
            followSuggestions.filter((person) => !followees.value.includes(person.webId)),
        );
        spyOn(discovery, 'follow').mockImplementation(async (webId) => {
            if (!followees.value.includes(webId)) {
                followees.value = [...followees.value, webId];
            }

            return new FollowAction({ followee: webId });
        });
        spyOn(discovery, 'fetchPublicLists').mockImplementation(async (owner) => {
            const ownerLists = owner === initialFollowees[0] ? lists.all.slice(0, 3) : lists.all.slice(3);

            return ownerLists as ModelWithUrl<List>[];
        });
    },
};

export const Default: Story = {
    render: () => <PageStory route={{ name: 'discover' }} />,
};

export const NoFollowing: Story = {
    args: { following: false },
    render: () => <PageStory route={{ name: 'discover' }} />,
};

export const EmptyCollection: Story = {
    beforeEach: () => {
        const discovery = Discovery.requireInstance();

        mocked(useFollowing).mockReturnValue({
            followees: computed(() => []),
            loading: ref(false),
            isFollowing: () => false,
        });
        spyOn(discovery, 'fetchFollowees').mockResolvedValue([]);
        spyOn(discovery, 'fetchFollowSuggestions').mockResolvedValue([]);
    },
    render: () => <PageStory route={{ name: 'discover' }} empty />,
};

export default meta;
