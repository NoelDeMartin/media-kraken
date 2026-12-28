import { belongsToMany, defineSchema } from 'soukai-bis';
import { array, string, url } from 'zod';

import { getMediaRDFClasses } from '@/lib/media';

export default defineSchema({
    rdfContext: 'https://schema.org/',
    rdfClass: 'ItemList',
    atCollection: 'com.noeldemartin.mediakraken.list',
    history: true,
    fields: {
        name: string().useAsSlug(),
        description: string().optional(),
        about: array(url()).default(() => getMediaRDFClasses()),
        itemUrls: array(url()).rdfProperty('itemListElement').default([]),
        owner: url().optional(),
    },
    relations: {
        items: belongsToMany('ListItem', 'itemUrls').usingSameDocument().onDelete('cascade'),
    },
});
