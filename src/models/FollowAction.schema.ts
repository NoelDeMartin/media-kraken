import { defineSchema } from 'soukai-bis';
import { array, url } from 'zod';

export default defineSchema({
    rdfContext: 'https://schema.org/',
    rdfClass: 'FollowAction',
    immutable: true,
    fields: {
        followee: url(),
        about: array(url()).default([]),
    },
});
