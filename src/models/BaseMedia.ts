import { arrayFilter, isTruthy } from '@noeldemartin/utils';
import { RelationNotLoadedError } from 'soukai-bis';

import { countryCodeFromUrl } from '@/lib/countries';
import { findExternalId } from '@/lib/domains';
import { genreKeysFromUrls, type GenreKey } from '@/lib/genres';
import { parseImdbId } from '@/lib/imdb';
import { parseWikidataId } from '@/lib/wikidata';

import Model from './BaseMedia.schema';
import { normalizeRating } from './Rating';

export default class BaseMedia extends Model {
    public get slug(): string {
        return this.requireSlug();
    }

    public get imdbId(): string | null {
        return findExternalId('https://www.imdb.com/title/', this.externalUrls, parseImdbId);
    }

    public get wikidataId(): string | null {
        return this.externalUrls.map(parseWikidataId).find(isTruthy) ?? null;
    }

    public get genreKeys(): GenreKey[] {
        return genreKeysFromUrls(this.genreUrls);
    }

    public get countryCodes(): string[] {
        return this.countryUrls.map(countryCodeFromUrl).filter(isTruthy);
    }

    public get rating(): number | null {
        return this.review?.rating?.ratingValue ?? null;
    }

    public get notes(): string | null {
        return this.note?.text ?? null;
    }

    public get identityUrls(): string[] {
        return arrayFilter([this.url, ...this.externalUrls]);
    }

    public setRating(rating: number | null): void {
        this.assertRelationLoaded('review');

        if (rating === null) {
            this.relatedReview.detach({ delete: true });

            return;
        }

        const ratingAttributes = { ratingValue: normalizeRating(rating) };
        const review = this.review ?? this.relatedReview.attach({}, { mintUrl: true });

        if (review.rating) {
            review.rating.setAttributes(ratingAttributes);
        } else {
            review.relatedRating.attach(ratingAttributes, { mintUrl: true });
        }
    }

    public setNotes(notes: string | null): void {
        this.assertRelationLoaded('note');

        const text = notes?.trim() || null;

        if (!text) {
            this.relatedNote.detach({ delete: true });

            return;
        }

        if (this.note) {
            this.note.setAttribute('text', text);
        } else {
            this.relatedNote.attach({ text }, { mintUrl: true });
        }
    }

    public async rate(rating: number): Promise<void> {
        await this.updateRating(rating);
    }

    public async updateRating(rating: number | null): Promise<void> {
        await this.loadRelationIfUnloaded('review');

        this.setRating(rating);

        await this.save();
    }

    public async updateNotes(notes: string | null): Promise<void> {
        await this.loadRelationIfUnloaded('note');

        this.setNotes(notes);

        await this.save();
    }

    protected assertRelationLoaded(relation: string): void {
        if (!this.exists() || this.isRelationLoaded(relation)) {
            return;
        }

        throw new RelationNotLoadedError(this, relation);
    }

    protected async loadAllRelationsIfUnloaded(): Promise<void> {
        await this.loadRelationIfUnloaded('review');
        await this.loadRelationIfUnloaded('note');
        await this.loadRelationIfUnloaded('cast');
    }
}
