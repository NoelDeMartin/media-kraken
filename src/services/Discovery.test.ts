import { Events } from '@aerogel/core';
import { Solid, SolidFake } from '@aerogel/plugin-solid';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { useFollowing } from '@/lib/composables/useFollowing';
import FollowAction from '@/models/FollowAction';
import Movie from '@/models/Movie';
import Show from '@/models/Show';
import Discovery from '@/services/Discovery';

describe('Discovery', () => {
    const alice = SolidFake.fakeProfile('Alice');
    const bob = SolidFake.fakeProfile('Bob');
    const charlie = SolidFake.fakeProfile('Charlie');
    const mediaAbout = [...Movie.getRDFClasses(), ...Show.getRDFClasses()];

    beforeEach(() => {
        SolidFake.setState({
            session: SolidFake.fakeSession({ ...alice, knows: [bob.webId, charlie.webId, alice.webId] }),
        });
        SolidFake.rememberProfile(bob);
        SolidFake.rememberProfile(charlie);
    });

    it('allows follow and unfollow actions when logged out', async () => {
        // Arrange
        SolidFake.setState({ session: null });

        // Act - Follow
        const followAction = await Discovery.follow(bob.webId);

        // Assert - Follow
        expect(followAction.followee).toEqual(bob.webId);
        expect(await FollowAction.all()).toHaveLength(1);

        // Act - Unfollow
        await Discovery.unfollow(bob.webId);

        // Assert - Unfollow
        expect(await FollowAction.all()).toHaveLength(0);
    });

    it('follows and unfollows users without duplicates or self-follows', async () => {
        // Act & Assert - Self-follow
        await expect(Discovery.follow(alice.webId)).rejects.toThrow();

        // Act - Follow
        const first = await Discovery.follow(bob.webId);
        const second = await Discovery.follow(bob.webId);

        // Assert - Follow
        expect(first.about).toEqual(mediaAbout);
        expect(second.url).toEqual(first.url);
        expect(await FollowAction.all()).toHaveLength(1);

        // Act - Unfollow
        await Discovery.unfollow(bob.webId);

        // Assert - Unfollow
        expect(await FollowAction.all()).toHaveLength(0);
    });

    it('dedupes followees in useFollowing() and ignores non-media follows', async () => {
        // Arrange
        await FollowAction.create({ followee: bob.webId, about: mediaAbout });
        await FollowAction.create({ followee: bob.webId, about: mediaAbout });
        await FollowAction.create({ followee: charlie.webId, about: mediaAbout });
        await FollowAction.create({ followee: 'https://other.example/profile/card#me' });
        await FollowAction.create({
            followee: 'https://recipes.example/profile/card#me',
            about: ['https://schema.org/Recipe'],
        });

        // Act
        const { followees, isFollowing } = useFollowing();

        // Assert
        await vi.waitFor(() => {
            expect(followees.value).toEqual([bob.webId, charlie.webId]);
        });
        expect(isFollowing(bob.webId)).toBe(true);
        expect(isFollowing(alice.webId)).toBe(false);
        expect(isFollowing('https://other.example/profile/card#me')).toBe(false);
        expect(isFollowing('https://recipes.example/profile/card#me')).toBe(false);
    });

    it('fetches followees, skips profiles that fail to load, and ignores non-media follows', async () => {
        // Arrange
        await FollowAction.create({ followee: bob.webId, about: mediaAbout });
        await FollowAction.create({ followee: charlie.webId });
        await FollowAction.create({ followee: 'https://missing.example/profile/card#me', about: mediaAbout });

        vi.spyOn(Solid.requireInstance(), 'getUserProfile').mockImplementation(async (webId) => {
            if (webId === bob.webId) {
                return bob;
            }

            if (webId === charlie.webId) {
                return charlie;
            }

            throw new Error(`Profile not found: ${webId}`);
        });

        // Act
        const profiles = await Discovery.fetchFollowees();

        // Assert
        expect(profiles).toEqual([bob]);
    });

    it('ignores non-media follows when checking suggestions and unfollowing', async () => {
        // Arrange
        await FollowAction.create({ followee: bob.webId });
        await FollowAction.create({ followee: charlie.webId, about: ['https://schema.org/Recipe'] });

        // Assert - Suggestions
        expect(await Discovery.fetchFollowSuggestions()).toEqual([bob, charlie]);

        // Act - Follow
        const mediaFollow = await Discovery.follow(bob.webId);

        // Assert - Follow
        expect(mediaFollow.about).toEqual(mediaAbout);
        expect(await FollowAction.all()).toHaveLength(3);

        // Act - Unfollow
        await Discovery.unfollow(bob.webId);

        // Assert - Unfollow
        expect(await FollowAction.all()).toHaveLength(2);
    });

    it('fetches suggestions excluding self and followees', async () => {
        // Arrange
        await Discovery.follow(bob.webId);

        // Act
        const suggestions = await Discovery.fetchFollowSuggestions();

        // Assert
        expect(suggestions).toEqual([charlie]);
    });

    it('returns no suggestions after global dismiss and resets on logout', async () => {
        // Arrange
        await Discovery.launch();

        // Act
        Discovery.dismissFollowSuggestions();
        Discovery.dismissFollowSuggestions();

        // Assert
        expect(Discovery.followSuggestionsDismissed).toBe(true);
        expect(await Discovery.fetchFollowSuggestions()).toEqual([]);

        // Act - Logout
        await Events.emit('auth:logout');

        // Assert - Reset
        expect(Discovery.followSuggestionsDismissed).toBe(false);
        expect(await Discovery.fetchFollowSuggestions()).toEqual([bob, charlie]);
    });

    it('returns non-excluded knows as suggestions', async () => {
        const suggestions = await Discovery.fetchFollowSuggestions();

        expect(suggestions).toEqual([bob, charlie]);
    });

    it('deduplicates dismissed recommendations and resets on logout', async () => {
        // Arrange
        await Discovery.launch();

        // Act
        Discovery.dismissRecommendation('tmdb:movie:1');
        Discovery.dismissRecommendation('tmdb:movie:1');
        Discovery.dismissRecommendation('tmdb:tv:2');

        // Assert
        expect(Discovery.dismissedRecommendations).toEqual(['tmdb:movie:1', 'tmdb:tv:2']);

        // Act - Logout
        await Events.emit('auth:logout');

        // Assert - Reset
        expect(Discovery.dismissedRecommendations).toEqual([]);
    });
});
