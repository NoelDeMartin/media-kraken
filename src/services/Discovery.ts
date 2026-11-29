import { Events } from '@aerogel/core';
import { Solid } from '@aerogel/plugin-solid';
import { fetchSolidDocument } from '@noeldemartin/solid-utils';
import type { SolidDocument, SolidUserProfile } from '@noeldemartin/solid-utils';
import { arrayFilter, arrayUnique, facade } from '@noeldemartin/utils';
import { TypeIndex, remote } from 'soukai-bis';
import type { ModelWithUrl } from 'soukai-bis';

import FollowAction from '@/models/FollowAction';
import List from '@/models/List';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

import Service from './Discovery.state';

export class DiscoveryService extends Service {
    public canFollow(): boolean {
        return Solid.isLoggedIn();
    }

    public isMediaFollow(action: FollowAction): boolean {
        const mediaClasses = this.getMediaClasses();

        return action.about.some((aboutUrl) => mediaClasses.includes(aboutUrl));
    }

    public async follow(webId: string): Promise<FollowAction> {
        if (!this.canFollow()) {
            throw new Error('You must be logged in to follow users.');
        }

        if (webId === Solid.user?.webId) {
            throw new Error('You cannot follow yourself.');
        }

        const existing = (await this.fetchMediaFollows()).find((action) => action.followee === webId);

        if (existing) {
            return existing;
        }

        return FollowAction.create({ followee: webId, about: this.getMediaClasses() });
    }

    public async unfollow(webId: string): Promise<void> {
        if (!this.canFollow()) {
            throw new Error('You must be logged in to unfollow users.');
        }

        const actions = (await this.fetchMediaFollows()).filter((action) => action.followee === webId);

        await Promise.all(actions.map((action) => action.delete()));
    }

    public async fetchFollowees(webIds?: string[]): Promise<SolidUserProfile[]> {
        const followeeUrls = webIds
            ? arrayUnique(webIds)
            : arrayUnique((await this.fetchMediaFollows()).map((action) => action.followee));

        return this.fetchShallowProfiles(followeeUrls);
    }

    public async fetchSuggestions(): Promise<SolidUserProfile[]> {
        if (this.suggestionsDismissed) {
            return [];
        }

        await this.ensureKnowsLoaded();

        const actions = await this.fetchMediaFollows();
        const excluded = new Set([
            ...(Solid.user?.webId ? [Solid.user.webId] : []),
            ...actions.map((action) => action.followee),
        ]);
        const suggestionUrls = (Solid.user?.knows ?? []).filter((webId) => !excluded.has(webId));

        return this.fetchShallowProfiles(suggestionUrls);
    }

    public dismissSuggestions(): void {
        this.suggestionsDismissed = true;
    }

    public async fetchPublicLists(user: SolidUserProfile): Promise<ModelWithUrl<List>[]> {
        const listUrls = await Promise.all(user.publicTypeIndexUrls.map((url) => this.findPublicListUrls(url)));
        const lists = await Promise.all(arrayUnique(listUrls.flat()).map((url) => this.fetchReadableList(url)));

        return arrayFilter(lists);
    }

    protected override async boot(): Promise<void> {
        await super.boot();

        Events.on('auth:logout', () => this.setState({ suggestionsDismissed: false }));
    }

    private getMediaClasses(): string[] {
        return arrayUnique([...Movie.getRDFClasses(), ...Show.getRDFClasses()]);
    }

    private isMediaList(document: SolidDocument, listUrl: string): boolean {
        const mediaClasses = this.getMediaClasses();

        return document
            .statements(listUrl, 'schema:about')
            .some((statement) => mediaClasses.includes(statement.object.value));
    }

    private async ensureKnowsLoaded(): Promise<void> {
        if (!Solid.isLoggedIn() || Solid.user.knows) {
            return;
        }

        await Solid.refreshUserProfile();
    }

    private async fetchMediaFollows(): Promise<FollowAction[]> {
        const actions = await FollowAction.all();

        return actions.filter((action) => this.isMediaFollow(action));
    }

    private async fetchShallowProfiles(webIds: string[]): Promise<SolidUserProfile[]> {
        const profiles = await Promise.all(webIds.map((webId) => this.fetchShallowProfile(webId)));

        return arrayFilter(profiles);
    }

    private async fetchShallowProfile(webId: string): Promise<SolidUserProfile | null> {
        return Solid.getUserProfile(webId, { shallow: true }).catch(() => null);
    }

    private async findPublicListUrls(typeIndexUrl: string): Promise<string[]> {
        const document = await fetchSolidDocument(typeIndexUrl, { fetch: Solid.fetch });
        const typeIndex = await TypeIndex.fromDocument(document).find(typeIndexUrl);

        return (typeIndex?.registrations ?? [])
            .flatMap((registration) =>
                registration.registersInstance() && registration.registers(List) ? [registration.instance] : [],
            )
            .filter((listUrl) => this.isMediaList(document, listUrl));
    }

    private async fetchReadableList(listUrl: string): Promise<ModelWithUrl<List> | null> {
        return remote(List)
            .find(listUrl)
            .catch(() => null);
    }
}

export default facade(DiscoveryService);
