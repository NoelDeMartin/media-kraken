import { Browser, Errors, translate, UI } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';
import { routeUrl } from '@aerogel/plugin-routing';
import { after, arrayChunk } from '@noeldemartin/utils';

import type { Media } from '@/lib/media';
import Catalog from '@/services/Catalog';

import ProcessingJob from './ProcessingJob';

const CHUNK_SIZE = 10;

export interface SynchronizeMediaOptions {
    force?: boolean;
}

export default class SynchronizeMedia extends ProcessingJob<Media, void> {
    private readonly force: boolean;

    constructor(media: Media[], options: SynchronizeMediaOptions = {}) {
        super(media);

        this.force = options.force ?? false;
    }

    protected override async run(): Promise<void> {
        await Browser.withScreenLock(() =>
            Promise.all([LocalFirst.withDeferredSync(() => this.synchronizeMedia()), after({ seconds: 3 })]),
        );

        UI.toast(translate('media.synchronized'));
    }

    private async synchronizeMedia(): Promise<void> {
        const chunks = arrayChunk(this.items, CHUNK_SIZE);

        for (const [index, media] of chunks.entries()) {
            this.assertNotCancelled();

            await Promise.all(
                media.map(async (item, itemIndex) => {
                    const sync = this.force ? Catalog.sync(item) : Catalog.syncIfNeeded(item);

                    await sync.catch((error) =>
                        Errors.report(
                            new Error(`Failed to synchronize media (${routeUrl(item.route)})`, { cause: error }),
                        ),
                    );
                    await this.markItemCompleted(index * CHUNK_SIZE + itemIndex);
                }),
            );
        }
    }
}
