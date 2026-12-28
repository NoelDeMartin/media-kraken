import { atproto as atprotoBackend } from '@aerogel/plugin-atproto';
import type { AtprotoBackend } from '@aerogel/plugin-atproto';
import { arrayUnique } from '@noeldemartin/utils';
import { getModelCollection, parseSpacePath, publicRecordUrl, spaceStorageUrl } from 'soukai-bis';
import type { SpaceConfig } from 'soukai-bis';
import { z } from 'zod';

import { getMediaRDFClasses } from '@/lib/media';
import Episode from '@/models/Episode';
import FollowAction from '@/models/FollowAction';
import List from '@/models/List';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

const NAMESPACE = 'com.noeldemartin.mediakraken';
const SPACE: SpaceConfig = {
    type: `${NAMESPACE}.collection`,
    key: 'self',
    documents: {
        'movies/*': Movie,
        'shows/*/index': Show,
        'shows/*/*/*': Episode,
        'lists/*': List,
        'following/*': FollowAction,
    },
};

const PublicMediaSchema = z.object({
    posterUrl: z.url({ protocol: /^https$/ }).optional(),
    externalUrls: z.array(z.url({ protocol: /^https?$/ })),
});

/**
 * Snapshot of a list that anyone can read. This is the only data that leaves the private space, so everything here
 * has to be something that users expect to share.
 */
export const PublicListSchema = z.object({
    name: z.string(),
    description: z.string().optional(),
    items: z.array(
        z.object({
            position: z.int(),
            movie: PublicMediaSchema.extend({ title: z.string(), releaseDate: z.iso.datetime().optional() }).optional(),
            show: PublicMediaSchema.extend({ name: z.string(), startDate: z.iso.datetime().optional() }).optional(),
        }),
    ),
});

export type PublicList = z.infer<typeof PublicListSchema>;

export const PUBLIC_LISTS_COLLECTION = `${NAMESPACE}.publicList`;

/** Backend used for atproto accounts, or null when the app is using Solid. */
export const atproto: AtprotoBackend | null =
    import.meta.env.VITE_ATPROTO === 'true'
        ? atprotoBackend({
              scope: [
                  'atproto',
                  `space:${SPACE.type}?${arrayUnique(Object.values(SPACE.documents).map(getModelCollection))
                      .map((collection) => `collection=${collection}`)
                      .join('&')}&manage=create`,
                  `repo:${PUBLIC_LISTS_COLLECTION}`,
              ].join(' '),
              space: SPACE,
              handleResolver: import.meta.env.VITE_ATPROTO_HANDLE_RESOLVER ?? 'https://bsky.social',
              plcDirectoryUrl: import.meta.env.VITE_ATPROTO_PLC_URL,
              allowHttp: import.meta.env.DEV,
              publicRecords: {
                  [PUBLIC_LISTS_COLLECTION]: {
                      model: List,
                      parse(record, { did }) {
                          const { data: list } = PublicListSchema.safeParse(record);

                          return list ? { ...list, owner: did, about: getMediaRDFClasses() } : null;
                      },
                  },
              },
          })
        : null;

/** Get the key shared by a private list and its public snapshot. */
export function getListRecordKey(url: string, did: string): string | null {
    const storageUrl = spaceStorageUrl(did, SPACE);
    const [path = ''] = url.startsWith(storageUrl) ? url.slice(storageUrl.length).split('#') : [];
    const location = parseSpacePath(path, SPACE);

    return location?.model === List ? location.rkey : null;
}

export function getPublicListUrl(rkey: string, did: string): string {
    return `${publicRecordUrl({ did, collection: PUBLIC_LISTS_COLLECTION, rkey })}#it`;
}
