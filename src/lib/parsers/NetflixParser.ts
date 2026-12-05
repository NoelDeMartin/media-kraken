import { parseDate, required, stringToSlug } from '@noeldemartin/utils';
import { z } from 'zod';

import { ExternalEpisodeSchema, ExternalMovieSchema, ExternalShowSchema, type ExternalMedia } from './MediaParser';
import MediaParser from './MediaParser';
import NetflixDateParser from './NetflixDateParser';

const RowSchema = z.object({
    title: z.string(),
    date: z.string(),
});

export default class NetflixParser extends MediaParser {
    static parse(csvRows: object[]): Promise<ExternalMedia[]> {
        const parser = new NetflixParser();

        return parser.parse(csvRows);
    }

    async parse(csvRows: object[]): Promise<ExternalMedia[]> {
        const data: ExternalMedia[] = [];
        const seenShows = new Set<string>();
        const parsedRows = csvRows.map((row) => RowSchema.safeParse(row));
        const dateParser = NetflixDateParser.fromDates(parsedRows.map((row) => row.data?.date).filter(Boolean));

        for (const [index, parsedRow] of parsedRows.entries()) {
            if (!parsedRow.success) {
                data.push({ validationError: parsedRow.error.message, raw: required(csvRows[index]) });

                continue;
            }

            const watchedAt = dateParser?.parseDate(parsedRow.data.date) ?? parseDate(parsedRow.data.date);
            const episode = this.parseSeasonTitleEpisode(parsedRow.data.title);

            if (episode) {
                const slug = stringToSlug(episode.showName);

                if (!seenShows.has(slug)) {
                    seenShows.add(slug);

                    data.push(
                        this.validateSchema(
                            ExternalShowSchema,
                            {
                                type: 'show',
                                name: episode.showName,
                                watchingStatus: 'watching',
                                raw: parsedRow.data,
                            },
                            parsedRow.data,
                        ),
                    );
                }

                data.push(
                    this.validateSchema(
                        ExternalEpisodeSchema,
                        {
                            type: 'episode',
                            ...episode,
                            watchedAt,
                            raw: parsedRow.data,
                        },
                        parsedRow.data,
                    ),
                );

                continue;
            }

            data.push(
                this.validateSchema(
                    ExternalMovieSchema,
                    {
                        type: 'movie',
                        name: parsedRow.data.title,
                        watchedAt,
                        raw: parsedRow.data,
                    },
                    parsedRow.data,
                ),
            );
        }

        return data;
    }
}
