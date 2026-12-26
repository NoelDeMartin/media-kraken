import { defineSchema } from 'soukai-bis';
import { date, url } from 'zod';

export default defineSchema({
    rdfContext: 'https://schema.org/',
    rdfClass: 'UpdateAction',
    rdfDocumentLinks: false,
    timestamps: false,
    fields: {
        showUrl: url().rdfProperty('object'),
        syncedAt: date().rdfProperty('endTime'),
    },
});
