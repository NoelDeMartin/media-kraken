import type { JsonLDGraph } from '@noeldemartin/solid-utils';

import movies from '@/lib/fixtures/solid/movies.jsonld';
import shows from '@/lib/fixtures/solid/shows.jsonld';
import type { Media } from '@/lib/media';
import List from '@/models/List';
import type ListItem from '@/models/ListItem';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

export interface StubList {
    name: string;
    mediaUrls: string[];
}

export const documents = [...(movies as JsonLDGraph[]), ...(shows as JsonLDGraph[])];

export function attachStubItem(list: List, mediaUrl: string, media?: Media | null): ListItem {
    if (media) {
        return list.attachMedia(media);
    }

    const lastPosition = list.sortedItems.at(-1)?.position ?? 0;

    return list.relatedItems.attach({ mediaUrl, position: lastPosition + 1 }, { mintUrl: true });
}

export async function seedLists(lists: StubList[]): Promise<void> {
    for (const { name, mediaUrls } of lists) {
        const list = await List.create({ name });

        for (const mediaUrl of mediaUrls) {
            attachStubItem(list, mediaUrl, (await Movie.find(mediaUrl)) ?? (await Show.find(mediaUrl)));
        }

        await list.save();
    }
}
