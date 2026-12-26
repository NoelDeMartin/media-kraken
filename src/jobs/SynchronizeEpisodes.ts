import { Browser } from '@aerogel/core';
import { after, arrayChunk, isTesting } from '@noeldemartin/utils';

import type Show from '@/models/Show';

import ProcessingJob from './ProcessingJob';

const CHUNK_SIZE = 5;
const MIN_DURATION = 1000;

export type SynchronizeShowResult = 'updated' | 'unchanged' | 'failed' | 'unavailable';

export default class SynchronizeEpisodes extends ProcessingJob<Show, void> {
    constructor(
        shows: Show[],
        private readonly syncShow: (show: Show) => Promise<SynchronizeShowResult>,
    ) {
        super(shows);
    }

    protected override async run(): Promise<void> {
        await Promise.all([this.synchronizeShows(), after(isTesting('unit') ? 0 : MIN_DURATION)]);
    }

    private async synchronizeShows(): Promise<void> {
        const chunks = arrayChunk(this.items, CHUNK_SIZE);

        for (const [index, shows] of chunks.entries()) {
            this.assertNotCancelled();

            if (!Browser.online) {
                return;
            }

            const results = await Promise.all(
                shows.map((show, showIndex) => this.synchronizeShow(show, index * CHUNK_SIZE + showIndex)),
            );

            if (results.includes('unavailable')) {
                return;
            }
        }
    }

    private async synchronizeShow(show: Show, index: number): Promise<SynchronizeShowResult> {
        const result = await this.syncShow(show);

        await this.markItemCompleted(index);

        return result;
    }
}
