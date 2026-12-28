import { belongsToOne, defineSchema } from 'soukai-bis';
import { date, url } from 'zod';

export default defineSchema({
    rdfContext: 'https://schema.org/',
    rdfClass: 'WatchAction',
    immutable: true,
    fields: {
        episodeUrl: url().rdfProperty('object'),
        date: date().rdfProperty('endTime').atProperty('watchedAt').optional(),
    },
    relations: {
        episode: belongsToOne('Episode', 'episodeUrl'),
    },
});
