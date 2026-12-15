import { Browser } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';
import { isDevelopment } from '@noeldemartin/utils';
import type { GetModelInput } from 'soukai-bis';

import Movie from '@/models/Movie';
import Show from '@/models/Show';
import Catalog from '@/services/Catalog';

import ProcessingJob from './ProcessingJob';

export type SeedCollectionItem =
    | { type: 'movie'; attributes: GetModelInput<typeof Movie> }
    | { type: 'show'; attributes: GetModelInput<typeof Show> };

export default class SeedCollection extends ProcessingJob<SeedCollectionItem, void> {
    constructor(items: SeedCollectionItem[]) {
        super(items);
    }

    protected override async run(): Promise<void> {
        await Browser.withScreenLock(() =>
            LocalFirst.withDeferredSync(async () => {
                for (const [index, item] of this.items.entries()) {
                    this.assertNotCancelled();

                    if (item.type === 'movie') {
                        await this.seedMovie(item.attributes);
                    } else {
                        await this.seedShow(item.attributes);
                    }

                    await this.markItemCompleted(index);
                }
            }),
        );
    }

    private async seedMovie(attributes: GetModelInput<typeof Movie>): Promise<void> {
        const movie = new Movie(attributes);
        const imported = await this.importMovie(movie);

        if (!imported) {
            await movie.save();
        }
    }

    private async seedShow(attributes: GetModelInput<typeof Show>): Promise<void> {
        const show = new Show(attributes);
        const imported = await this.importShow(show);

        if (!imported) {
            await show.save();
        }
    }

    private async importMovie(movie: Movie): Promise<Movie | null> {
        try {
            if (!movie.imdbId) {
                throw new Error('Movie has no IMDB ID');
            }

            const imported = await Catalog.newMovieFromImdb(movie.imdbId);

            await imported.save();

            return imported;
        } catch (error) {
            if (isDevelopment()) {
                // oxlint-disable-next-line no-console
                console.warn(`Failed to import movie ${movie.imdbId}:`, error);
            }

            return null;
        }
    }

    private async importShow(show: Show): Promise<Show | null> {
        try {
            if (!show.imdbId) {
                throw new Error('Show has no IMDB ID');
            }

            return await Catalog.importShowFromImdb(show.imdbId);
        } catch (error) {
            if (isDevelopment()) {
                // oxlint-disable-next-line no-console
                console.warn(`Failed to import show ${show.imdbId}:`, error);
            }

            return null;
        }
    }
}
