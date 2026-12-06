import { parseDate, required } from '@noeldemartin/utils';
import { z } from 'zod';

import { parseImdbInput } from '@/lib/imdb';
import type { MediaType } from '@/lib/media';
import { parseWikidataInput } from '@/lib/wikidata';

import {
    ExternalEpisodeSchema,
    ExternalMovieSchema,
    ExternalShowSchema,
    ExternalUntypedMediaSchema,
    type ExternalMedia,
    type ExternalMediaType,
} from './MediaParser';
import MediaParser from './MediaParser';

const VALID_TYPES: ExternalMediaType[] = ['movie', 'show', 'episode'];

const MEDIA_SCHEMAS = {
    movie: ExternalMovieSchema,
    show: ExternalShowSchema,
} as const;

const TMDB_URL_REGEX = /(?:themoviedb\.org\/)(movie|tv)\/(\d+)/i;

const RowSchema = z.object({
    name: z.string().optional(),
    type: z.string().optional(),
    status: z.string().optional(),
    date: z.string().optional(),
    imdb: z.string().optional(),
    tmdb: z.string().optional(),
    wikidata: z.string().optional(),
    showName: z.string().optional(),
    showImdb: z.string().optional(),
    showTmdb: z.string().optional(),
    showWikidata: z.string().optional(),
    season: z.string().optional(),
    number: z.string().optional(),
    rating: z.string().optional(),
});

export interface CustomParserOptions {
    defaultType?: MediaType;
}

export default class CustomParser extends MediaParser {
    static parse(csvRows: object[], options: CustomParserOptions = {}): Promise<ExternalMedia[]> {
        const parser = new CustomParser(options);

        return parser.parse(csvRows);
    }

    private readonly defaultType?: MediaType;

    constructor(options: CustomParserOptions = {}) {
        super();

        this.defaultType = options.defaultType;
    }

    async parse(csvRows: object[]): Promise<ExternalMedia[]> {
        const data: ExternalMedia[] = [];
        const parsedRows = csvRows.map((row) => RowSchema.safeParse(row));

        for (const [index, parsedRow] of parsedRows.entries()) {
            if (!parsedRow.success) {
                data.push({ validationError: parsedRow.error.message, raw: required(csvRows[index]) });

                continue;
            }

            const rawType = parsedRow.data.type?.trim();
            const parsedType = this.parseType(rawType);

            if (rawType && !parsedType) {
                data.push({ validationError: 'Type must be movie, show, or episode', raw: parsedRow.data });

                continue;
            }

            const name = parsedRow.data.name?.trim() || undefined;
            const watchingStatus = parsedRow.data.status?.trim().toLowerCase() || undefined;
            const date = parsedRow.data.date?.trim();
            const watchedAt = date ? parseDate(date) : undefined;

            if (date && !watchedAt) {
                data.push({ validationError: 'Date must be a valid date', raw: parsedRow.data });

                continue;
            }

            if (parsedType === 'episode') {
                data.push(this.parseEpisodeRow(parsedRow.data, { name, watchedAt }));

                continue;
            }

            const parsedImdb = this.parseExternalId(
                parsedRow.data.imdb,
                parseImdbInput,
                'IMDb must be an IMDb ID or IMDb URL',
            );

            if (parsedImdb && 'error' in parsedImdb) {
                data.push({ validationError: parsedImdb.error, raw: parsedRow.data });

                continue;
            }

            const parsedTmdb = this.parseTmdb(parsedRow.data.tmdb);

            if (parsedTmdb && 'error' in parsedTmdb) {
                data.push({ validationError: parsedTmdb.error, raw: parsedRow.data });

                continue;
            }

            const parsedWikidata = this.parseExternalId(
                parsedRow.data.wikidata,
                parseWikidataInput,
                'Wikidata must be a Wikidata ID or Wikidata URL',
            );

            if (parsedWikidata && 'error' in parsedWikidata) {
                data.push({ validationError: parsedWikidata.error, raw: parsedRow.data });

                continue;
            }

            if (parsedType && parsedTmdb?.inferredType && parsedType !== parsedTmdb.inferredType) {
                data.push({
                    validationError: `TMDB URL is for a ${parsedTmdb.inferredType}, but Type is ${parsedType}`,
                    raw: parsedRow.data,
                });

                continue;
            }

            const imdbId = parsedImdb?.id;
            const tmdbId = parsedTmdb?.id;
            const wikidataId = parsedWikidata?.id;
            const type =
                parsedType ??
                parsedTmdb?.inferredType ??
                ((!imdbId && !wikidataId) || tmdbId !== undefined ? this.defaultType : undefined);

            if (tmdbId !== undefined && !type) {
                data.push({ validationError: 'Type is required when using a TMDB ID', raw: parsedRow.data });

                continue;
            }

            const rating = this.parseRating(parsedRow.data.rating);
            const schema = type ? MEDIA_SCHEMAS[type] : ExternalUntypedMediaSchema;

            data.push(
                this.validateSchema(
                    schema,
                    {
                        type,
                        name,
                        imdbId,
                        tmdbId,
                        wikidataId,
                        watchingStatus,
                        watchedAt,
                        rating,
                        raw: parsedRow.data,
                    },
                    parsedRow.data,
                ),
            );
        }

        return data;
    }

    private parseEpisodeRow(
        row: z.infer<typeof RowSchema>,
        common: { name?: string; watchedAt?: Date | null },
    ): ExternalMedia {
        if (row.imdb?.trim() || row.tmdb?.trim() || row.wikidata?.trim()) {
            return {
                validationError:
                    'Use Show IMDb / Show TMDB / Show Wikidata instead of IMDb / TMDB / Wikidata for episodes',
                raw: row,
            };
        }

        const showName = row.showName?.trim() || undefined;
        const parsedShowImdb = this.parseExternalId(
            row.showImdb,
            parseImdbInput,
            'Show IMDb must be an IMDb ID or IMDb URL',
        );

        if (parsedShowImdb && 'error' in parsedShowImdb) {
            return { validationError: parsedShowImdb.error, raw: row };
        }

        const parsedShowTmdb = this.parseTmdb(row.showTmdb);

        if (parsedShowTmdb && 'error' in parsedShowTmdb) {
            return { validationError: parsedShowTmdb.error, raw: row };
        }

        const parsedShowWikidata = this.parseExternalId(
            row.showWikidata,
            parseWikidataInput,
            'Show Wikidata must be a Wikidata ID or Wikidata URL',
        );

        if (parsedShowWikidata && 'error' in parsedShowWikidata) {
            return { validationError: parsedShowWikidata.error, raw: row };
        }

        if (parsedShowTmdb?.inferredType === 'movie') {
            return { validationError: 'Show TMDB URL must be for a show, not a movie', raw: row };
        }

        const seasonNumber = this.parseInteger(row.season, 0, 'Season must be a non-negative whole number');

        if (typeof seasonNumber === 'string') {
            return { validationError: seasonNumber, raw: row };
        }

        const episodeNumber = this.parseInteger(row.number, 1, 'Number must be a positive whole number');

        if (typeof episodeNumber === 'string') {
            return { validationError: episodeNumber, raw: row };
        }

        return this.validateSchema(
            ExternalEpisodeSchema,
            {
                type: 'episode',
                showName,
                showImdbId: parsedShowImdb?.id,
                showTmdbId: parsedShowTmdb?.id,
                showWikidataId: parsedShowWikidata?.id,
                seasonNumber,
                episodeNumber,
                episodeName: common.name,
                watchedAt: common.watchedAt,
                raw: row,
            },
            row,
        );
    }

    private parseType(type: string | undefined): ExternalMediaType | undefined {
        const typeText = type?.trim().toLowerCase();

        return typeText ? VALID_TYPES.find((valid) => valid === typeText) : undefined;
    }

    private parseRating(rating: string | undefined): number | undefined {
        const ratingText = rating?.trim();

        return ratingText ? Number(ratingText) : undefined;
    }

    private parseInteger(value: string | undefined, min: number, errorMessage: string): number | string | undefined {
        const text = value?.trim();

        if (!text) {
            return undefined;
        }

        if (!/^\d+$/.test(text)) {
            return errorMessage;
        }

        const parsed = Number(text);

        return parsed >= min ? parsed : errorMessage;
    }

    private parseExternalId(
        value: string | undefined,
        parser: (input: string) => string | null,
        errorMessage: string,
    ): { id: string } | { error: string } | undefined {
        const text = value?.trim();

        if (!text) {
            return undefined;
        }

        const id = parser(text);

        return id ? { id } : { error: errorMessage };
    }

    private parseTmdb(
        tmdb: string | undefined,
    ): { id: number; inferredType?: MediaType } | { error: string } | undefined {
        const tmdbText = tmdb?.trim();

        if (!tmdbText) {
            return undefined;
        }

        const urlMatch = tmdbText.match(TMDB_URL_REGEX);

        if (urlMatch) {
            return {
                id: Number(urlMatch[2]),
                inferredType: urlMatch[1]?.toLowerCase() === 'movie' ? 'movie' : 'show',
            };
        }

        if (/^\d+$/.test(tmdbText) && Number(tmdbText) > 0) {
            return { id: Number(tmdbText) };
        }

        return { error: 'TMDB must be a positive numeric ID or TMDB URL' };
    }
}
