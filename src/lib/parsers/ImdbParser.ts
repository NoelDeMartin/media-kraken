import { parseDate } from '@noeldemartin/utils';
import { z } from 'zod';

import { parseImdbInput } from '@/lib/imdb';

import { ExternalMovieSchema, ExternalShowSchema, ExternalUntypedMediaSchema, type ExternalMedia } from './MediaParser';
import MediaParser from './MediaParser';

// IMDb exports have used both "tvSeries" and "TV Series" styles, so types are compared without spaces or case.
const MOVIE_TYPES = ['movie', 'tvmovie', 'short', 'tvshort', 'video', 'tvspecial'];
const SHOW_TYPES = ['tvseries', 'tvminiseries'];

const RowSchema = z.object({
    const: z.string(),
    title: z.string().optional(),
    titleType: z.string().optional(),
    yourRating: z.string().optional(),
    dateRated: z.string().optional(),
});

export default class ImdbParser extends MediaParser {
    static parse(csvRows: object[]): Promise<ExternalMedia[]> {
        const parser = new ImdbParser();

        return parser.parse(csvRows);
    }

    async parse(csvRows: object[]): Promise<ExternalMedia[]> {
        const data: ExternalMedia[] = [];

        for (const row of csvRows) {
            const parsedRow = RowSchema.safeParse(row);

            if (!parsedRow.success) {
                data.push({ validationError: parsedRow.error.message, raw: row });

                continue;
            }

            data.push(this.parseRow(parsedRow.data));
        }

        return data;
    }

    private parseRow(row: z.infer<typeof RowSchema>): ExternalMedia {
        const imdbId = parseImdbInput(row.const);

        if (!imdbId) {
            return { validationError: 'Const must be an IMDb ID', raw: row };
        }

        const titleType = row.titleType?.replace(/\s+/g, '').toLowerCase() ?? '';
        const type = MOVIE_TYPES.includes(titleType) ? 'movie' : SHOW_TYPES.includes(titleType) ? 'show' : undefined;

        if (!type && titleType) {
            return {
                skippedMessage: `${row.title ?? imdbId} is a ${row.titleType}, only movies and shows can be imported`,
                raw: row,
            };
        }

        const ratingText = row.yourRating?.trim();
        const rating = ratingText ? Number(ratingText) : undefined;
        const dateRated = row.dateRated?.trim();
        const ratedAt = dateRated ? parseDate(dateRated) : undefined;
        const input = { type, name: row.title?.trim() || undefined, imdbId, rating, raw: row };

        // Rating a movie on IMDb means it's been watched, but a rated show may still be in progress.
        switch (type) {
            case 'movie':
                return this.validateSchema(
                    ExternalMovieSchema,
                    { ...input, watchingStatus: rating !== undefined ? 'watched' : undefined, watchedAt: ratedAt },
                    row,
                );
            case 'show':
                return this.validateSchema(ExternalShowSchema, input, row);
            default:
                return this.validateSchema(ExternalUntypedMediaSchema, input, row);
        }
    }
}
