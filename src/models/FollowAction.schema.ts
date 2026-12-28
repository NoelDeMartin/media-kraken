import { defineSchema } from 'soukai-bis';
import { array, url } from 'zod';

export default defineSchema({
    rdfContext: 'https://schema.org/',
    rdfClass: 'FollowAction',
    atCollection: 'com.noeldemartin.mediakraken.follow',
    immutable: true,
    fields: {
        followee: url(),
        about: array(url()).default([]),
    },
});
