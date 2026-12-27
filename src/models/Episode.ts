import type { MintUrlOptions } from 'soukai-bis';

import Model from './Episode.schema';

export default class Episode extends Model {
    public async watch(date: Date = new Date()): Promise<void> {
        await this.loadRelationIfUnloaded('watched');

        if (this.watched) {
            return;
        }

        await this.relatedWatched.save(this.relatedWatched.attach({ date }));
    }

    public async unwatch(): Promise<void> {
        const watched = await this.loadRelationIfUnloaded('watched');

        if (!watched) {
            return;
        }

        await this.relatedWatched.delete();
    }

    protected newUrlDocumentUrl(options: MintUrlOptions = {}): string {
        if (!this.season?.getContainerUrl()) {
            return super.newUrlDocumentUrl(options);
        }

        return `${this.season.requireContainerUrl()}season-${this.season.number}/episode-${this.number}`;
    }
}
