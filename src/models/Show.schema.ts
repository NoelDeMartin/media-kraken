import { isTruthy, required } from '@noeldemartin/utils';
import { belongsToMany, defineSchema, hasOne, InvalidationStrategies, loaded } from 'soukai-bis';
import { array, date, number, string, url } from 'zod';

import { isEarlierEpisode } from '@/lib/episodes';
import { NOW } from '@/lib/time';
import BaseMedia from '@/models/BaseMedia';

import type { PendingEpisode, ShowCredits, WatchProgress } from './Show';

function latestDate(current: Date | null, date: Date): Date {
    return !current || date.getTime() > current.getTime() ? date : current;
}

export default defineSchema(BaseMedia, {
    rdfClass: 'TVSeries',
    atCollection: 'com.noeldemartin.mediakraken.show',
    fields: {
        name: string().useAsContainerSlug(),
        startDate: date().rdfProperty('startDate').optional(),
        endDate: date().rdfProperty('endDate').optional(),
        backdropUrl: url().rdfProperty('thumbnailUrl').optional(),
        creatorUrls: array(url()).rdfProperty('creator').default([]),
        seasonUrls: array(url()).rdfProperty('containsSeason').default([]),
        _numberOfSeasons: number().rdfProperty('numberOfSeasons').atProperty('numberOfSeasons').optional(),
        _numberOfEpisodes: number().rdfProperty('numberOfEpisodes').atProperty('numberOfEpisodes').optional(),
    },
    relations: {
        creators: belongsToMany('Person', 'creatorUrls').usingSameDocument().autoload(false).onDelete('cascade'),
        seasons: belongsToMany('Season', 'seasonUrls').usingSameDocument().onDelete('cascade'),
        watching: hasOne('ShowWatching', 'showUrl').usingSameDocument().onDelete('cascade'),
    },
    computed: {
        watchProgress: {
            invalidationStrategy: InvalidationStrategies.Container,
            compute(show): WatchProgress {
                let releasedPendingCount = 0;
                let nextReleasedEpisode: PendingEpisode | null = null;
                const unreleasedEpisodes: PendingEpisode[] = [];
                let watchedEpisodes = 0;
                let watchedSeasons = 0;
                let lastWatchedAt: Date | null = null;
                let lastReleasedAt: Date | null = null;

                for (const season of loaded(show, 'seasons')) {
                    const seasonEpisodes = loaded(season, 'episodes');
                    let seasonWatchedEpisodes = 0;

                    for (const episode of seasonEpisodes) {
                        const watched = loaded(episode, 'watched');

                        if (watched) {
                            seasonWatchedEpisodes++;

                            if (watched.date) {
                                lastWatchedAt = latestDate(lastWatchedAt, watched.date);
                            }

                            if (season.number !== 0 && episode.publishedAt) {
                                lastReleasedAt = latestDate(lastReleasedAt, episode.publishedAt);
                            }
                        } else if (season.number !== 0 && episode.url && episode.publishedAt) {
                            const pendingEpisode: PendingEpisode = {
                                url: required(episode.url),
                                seasonNumber: season.number,
                                episodeNumber: episode.number,
                                name: episode.name,
                                publishedAt: required(episode.publishedAt),
                            };

                            if (pendingEpisode.publishedAt.getTime() < NOW) {
                                releasedPendingCount++;
                                lastReleasedAt = latestDate(lastReleasedAt, pendingEpisode.publishedAt);

                                if (!nextReleasedEpisode || isEarlierEpisode(pendingEpisode, nextReleasedEpisode)) {
                                    nextReleasedEpisode = pendingEpisode;
                                }
                            } else {
                                unreleasedEpisodes.push(pendingEpisode);
                            }
                        }
                    }

                    watchedEpisodes += seasonWatchedEpisodes;

                    if (
                        season.number !== 0 &&
                        seasonEpisodes.length > 0 &&
                        seasonWatchedEpisodes === seasonEpisodes.length
                    ) {
                        watchedSeasons++;
                    }
                }

                return {
                    releasedPendingCount,
                    nextReleasedEpisode,
                    unreleasedEpisodes,
                    watchedEpisodes,
                    watchedSeasons,
                    lastWatchedAt,
                    lastReleasedAt,
                };
            },
        },
        credits: {
            invalidationStrategy: InvalidationStrategies.Document,
            compute(show): ShowCredits {
                return {
                    creators: loaded(show, 'creators').map((creator) => creator.credit),
                    cast: loaded(show, 'cast')
                        .map((role) => loaded(role, 'actor'))
                        .filter(isTruthy)
                        .map((actor) => actor.credit),
                };
            },
        },
    },
});
