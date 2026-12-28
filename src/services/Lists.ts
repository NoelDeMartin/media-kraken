import { AutoLinking, Errors, Events, Service, translate } from '@aerogel/core';
import type { AutoLinkingHandler } from '@aerogel/core';
import { Router } from '@aerogel/plugin-routing';
import { getTrackedModels, loadTrackedModels } from '@aerogel/reactivity';
import { facade } from '@noeldemartin/utils';
import type { ModelConstructor } from 'soukai-bis';

import { type Media } from '@/lib/media';
import { refreshPublishedLists } from '@/lib/public-lists';
import List from '@/models/List';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

export class ListsService extends Service {
    public async replaceInLists(original: Media, replacement: Media): Promise<void> {
        for (const list of await this.listsWith(original)) {
            await list.replaceMedia(original, replacement);
        }
    }

    protected override async boot(): Promise<void> {
        this.watchMediaModel(Movie);
        this.watchMediaModel(Show);
        Events.on('sync:completed', ({ succeeded }) => (succeeded ? this.refreshPublished() : undefined));
        AutoLinking.registerResolver('lists', (url) => this.captureViewerLink(url));
    }

    private async refreshPublished(): Promise<void> {
        try {
            await refreshPublishedLists();
        } catch (error) {
            await Errors.report(error, translate('lists.share.refreshError'));
        }
    }

    private watchMediaModel(mediaClass: ModelConstructor<Media>): void {
        mediaClass.on('updated', ({ model: media }) => this.updateInLists(media));
        mediaClass.on('deleted', ({ model: media }) => this.removeFromLists(media));
    }

    private captureViewerLink(url: string): AutoLinkingHandler | null {
        const route = Router.resolveAppRoute(url);

        if (route?.name !== 'lists.show') {
            return null;
        }

        return async () => {
            await Router.push({
                path: route.path,
                query: { ...route.query, sharing: Router.currentRoute.value?.query.sharing },
                hash: route.hash,
            });
        };
    }

    private async updateInLists(media: Media): Promise<void> {
        for (const list of await this.listsWith(media)) {
            await list.updateMedia(media);
        }
    }

    private async removeFromLists(media: Media): Promise<void> {
        if (!media.url) {
            return;
        }

        const url = media.url;

        for (const list of await this.listsWith(media)) {
            await list.removeItems(list.sortedItems.filter((item) => item.media?.externalUrls.includes(url)));
        }
    }

    private async listsWith(media: Media): Promise<List[]> {
        await loadTrackedModels(List);

        return getTrackedModels(List).filter((list) => list.hasMedia(media));
    }
}

export default facade(ListsService);
