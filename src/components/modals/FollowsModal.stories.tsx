import { Solid, SolidFake } from '@aerogel/plugin-solid';
import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { mocked, spyOn } from 'storybook/test';
import { computed, ref } from 'vue';

import { useFollowing } from '@/lib/composables/useFollowing';
import FollowAction from '@/models/FollowAction';
import Discovery from '@/services/Discovery';

import FollowsModal from './FollowsModal.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    state: 'default' | 'loading' | 'empty';
    friends: number;
};

const meta: Meta<StoryArgs> = {
    title: 'Modals/FollowsModal',
    component: FollowsModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    args: {
        state: 'default',
        friends: 2,
    },
    argTypes: {
        state: {
            control: 'select',
            options: ['default', 'loading', 'empty'],
        },
    },
    beforeEach: ({ args }) => {
        const alice = SolidFake.fakeProfile('Alice');
        const initialFollowees = [
            SolidFake.fakeProfile('Bob Marley'),
            SolidFake.fakeProfile('Charlie Parker'),
            SolidFake.fakeProfile('Nina Simone'),
        ];
        const diana = SolidFake.fakeProfile('Diana Ross');
        const friendNames = [
            'Ella Fitzgerald',
            'Miles Davis',
            'Billie Holiday',
            'John Coltrane',
            'Etta James',
            'Chet Baker',
            'Sarah Vaughan',
            'Louis Armstrong',
            'Aretha Franklin',
            'Ray Charles',
            'Dizzy Gillespie',
        ];
        const friends = [diana, ...friendNames.map((name) => SolidFake.fakeProfile(name))].slice(0, args.friends);
        const allProfiles = [...initialFollowees, ...new Set([...friends, diana])];
        const followees = ref<string[]>(args.state === 'empty' ? [] : initialFollowees.map((person) => person.webId));

        SolidFake.fakeState({ status: 'connected', user: alice, session: SolidFake.fakeSession(alice) });

        const discovery = Discovery.requireInstance();
        const solid = Solid.requireInstance();

        mocked(useFollowing).mockReturnValue({
            followees: computed(() => followees.value),
            loading: ref(args.state === 'loading'),
            isFollowing: (webId) => followees.value.includes(webId),
        });
        spyOn(discovery, 'fetchFollowees').mockImplementation(async (webIds) => {
            if (args.state === 'loading') {
                return new Promise(() => {});
            }

            const targetWebIds = webIds ?? followees.value;

            return allProfiles.filter((person) => targetWebIds.includes(person.webId));
        });
        spyOn(discovery, 'fetchFollowSuggestions').mockImplementation(async () =>
            friends.filter((person) => !followees.value.includes(person.webId)),
        );
        spyOn(solid, 'getUserProfile').mockImplementation(async (webId) => {
            return allProfiles.find((person) => person.webId === webId) ?? null;
        });
        spyOn(discovery, 'follow').mockImplementation(async (webId) => {
            if (!followees.value.includes(webId)) {
                followees.value = [...followees.value, webId];
            }

            return new FollowAction({ followee: webId });
        });
        spyOn(discovery, 'unfollow').mockImplementation(async (webId) => {
            followees.value = followees.value.filter((url) => url !== webId);
        });
    },
    render: () => <ModalStory component={FollowsModal} />,
};

export const Primary: Story = {};

export const Loading: Story = {
    args: { state: 'loading' },
    parameters: { loading: true },
};

export const Empty: Story = {
    args: { state: 'empty', friends: 0 },
};

export const EmptyWithFriends: Story = {
    args: { state: 'empty' },
};

export const ManySuggestions: Story = {
    args: { friends: 12 },
};

export default meta;
