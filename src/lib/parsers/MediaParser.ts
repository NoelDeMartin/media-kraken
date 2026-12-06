import { required } from '@noeldemartin/utils';
import { z } from 'zod';

import { MAX_RATING, MIN_RATING } from '@/models/Rating';
import { SHOW_WATCHING_STATUSES } from '@/models/ShowWatching';
import { MOVIE_WATCHING_STATUSES } from '@/models/WatchAction';

const RATING_ERROR = `Rating must be a whole number between ${MIN_RATING} and ${MAX_RATING}`;
const SEASON_TITLE_EPISODE_REGEX = /^(.+?):\s+(?:(?:season|series)\s+(\d+)|limited\s+series):\s+(.+)$/i;
const EPISODE_NUMBER_REGEX = /^episode\s+(\d+)$/i;

const RatingSchema = z
    .number({ message: RATING_ERROR })
    .int(RATING_ERROR)
    .min(MIN_RATING, RATING_ERROR)
    .max(MAX_RATING, RATING_ERROR)
    .nullish();

const BaseMediaFields = {
    name: z.string().min(1).optional(),
    imdbId: z.string().min(1).optional(),
    tmdbId: z.number().int().positive().optional(),
    wikidataId: z.string().min(1).optional(),
    rating: RatingSchema,
    raw: z.unknown(),
};

export const MOVIE_WATCHING_STATUS_VALUES = Object.keys(MOVIE_WATCHING_STATUSES) as [
    keyof typeof MOVIE_WATCHING_STATUSES,
    ...(keyof typeof MOVIE_WATCHING_STATUSES)[],
];

export const SHOW_WATCHING_STATUS_VALUES = Object.keys(SHOW_WATCHING_STATUSES) as [
    keyof typeof SHOW_WATCHING_STATUSES,
    ...(keyof typeof SHOW_WATCHING_STATUSES)[],
];

export const ExternalMovieSchema = z
    .object({
        type: z.literal('movie'),
        watchingStatus: z
            .enum(MOVIE_WATCHING_STATUS_VALUES, {
                message: `Status for movie must be one of: ${MOVIE_WATCHING_STATUS_VALUES.join(', ')}`,
            })
            .optional(),
        watchedAt: z.date().nullish(),
        ...BaseMediaFields,
    })
    .refine((media) => !!media.name || !!media.imdbId || media.tmdbId !== undefined || !!media.wikidataId, {
        message: 'Either name, IMDb, TMDB, or Wikidata is required',
    });

export const ExternalShowSchema = z
    .object({
        type: z.literal('show'),
        watchingStatus: z
            .enum(SHOW_WATCHING_STATUS_VALUES, {
                message: `Status for show must be one of: ${SHOW_WATCHING_STATUS_VALUES.join(', ')}`,
            })
            .optional(),
        ...BaseMediaFields,
    })
    .refine((media) => !!media.name || !!media.imdbId || media.tmdbId !== undefined || !!media.wikidataId, {
        message: 'Either name, IMDb, TMDB, or Wikidata is required',
    });

export const ExternalEpisodeSchema = z
    .object({
        type: z.literal('episode'),
        showName: z.string().min(1).optional(),
        showImdbId: z.string().min(1).optional(),
        showTmdbId: z.number().int().positive().optional(),
        showWikidataId: z.string().min(1).optional(),
        seasonNumber: z.number().int().min(0).optional(),
        episodeNumber: z.number().int().min(1).optional(),
        episodeName: z.string().min(1).optional(),
        watchedAt: z.date({ message: 'Date is required for episodes' }),
        raw: z.unknown(),
    })
    .refine(
        (episode) =>
            !!episode.showName || !!episode.showImdbId || episode.showTmdbId !== undefined || !!episode.showWikidataId,
        { message: 'Either show name, IMDb, TMDB, or Wikidata is required' },
    )
    .refine(
        (episode) =>
            (episode.seasonNumber !== undefined && episode.episodeNumber !== undefined) || !!episode.episodeName,
        {
            message: 'Either season and number, or episode name is required',
        },
    );

export const ExternalUntypedMediaSchema = z
    .object({
        type: z.undefined().optional(),
        watchingStatus: z
            .enum([...MOVIE_WATCHING_STATUS_VALUES, ...SHOW_WATCHING_STATUS_VALUES], {
                message: `Status must be one of: ${[...new Set([...MOVIE_WATCHING_STATUS_VALUES, ...SHOW_WATCHING_STATUS_VALUES])].join(', ')}`,
            })
            .optional(),
        watchedAt: z.date().nullish(),
        ...BaseMediaFields,
    })
    .refine((media) => !!media.name || !!media.imdbId || !!media.wikidataId, {
        message: 'Either name, IMDb, or Wikidata is required',
    });

export type ExternalMovie = z.infer<typeof ExternalMovieSchema>;
export type ExternalShow = z.infer<typeof ExternalShowSchema>;
export type ExternalEpisode = z.infer<typeof ExternalEpisodeSchema>;
export type ExternalUntypedMedia = z.infer<typeof ExternalUntypedMediaSchema>;
export type ExternalMediaType = 'movie' | 'show' | 'episode';

export interface ExternalMediaInvalid {
    validationError: string;
    raw: unknown;
}

export interface ExternalMediaSkipped {
    skippedMessage: string;
    raw: unknown;
}

export type ExternalMedia =
    | ExternalMovie
    | ExternalShow
    | ExternalEpisode
    | ExternalUntypedMedia
    | ExternalMediaInvalid
    | ExternalMediaSkipped;

export function isInvalidExternalMedia(media: ExternalMedia): media is ExternalMediaInvalid {
    return 'validationError' in media;
}

export function isSkippedExternalMedia(media: ExternalMedia): media is ExternalMediaSkipped {
    return 'skippedMessage' in media;
}

export default abstract class MediaParser {
    abstract parse(data: unknown): Promise<ExternalMedia[]>;

    protected validateSchema(schema: z.ZodType<ExternalMedia>, input: unknown, raw: unknown): ExternalMedia {
        const result = schema.safeParse(input);

        return result.success ? result.data : { validationError: result.error.message, raw };
    }

    protected parseSeasonTitleEpisode(title: string): {
        showName: string;
        seasonNumber: number;
        episodeNumber?: number;
        episodeName: string;
    } | null {
        const match = title.match(SEASON_TITLE_EPISODE_REGEX);

        if (!match) {
            return null;
        }

        const showName = required(match[1]).trim();
        const seasonNumber = match[2] ? Number(match[2]) : 1;
        const episodeName = required(match[3]).trim();
        const episodeNumberMatch = episodeName.match(EPISODE_NUMBER_REGEX);

        return {
            showName,
            seasonNumber,
            episodeNumber: episodeNumberMatch ? Number(episodeNumberMatch[1]) : undefined,
            episodeName,
        };
    }
}
