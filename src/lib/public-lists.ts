import type { AtprotoAccounts, PublicRecord } from '@aerogel/plugin-atproto';
import { LocalFirst } from '@aerogel/plugin-local-first';
import { Solid } from '@aerogel/plugin-solid';
import { getTrackedModels, loadTrackedModels } from '@aerogel/reactivity';
import { fail, isInstanceOf } from '@noeldemartin/utils';
import { isXRPCError } from 'soukai-bis';
import type { ModelWithUrl } from 'soukai-bis';

import { PUBLIC_LISTS_COLLECTION, PublicListSchema, atproto, getListRecordKey, getPublicListUrl } from '@/lib/atproto';
import type { PublicList } from '@/lib/atproto';
import { externalSite } from '@/lib/domains';
import List from '@/models/List';
import Movie from '@/models/Movie';

function requireAccounts(): AtprotoAccounts {
    return atproto?.accounts ?? fail('Public lists are only available using atproto accounts');
}

function requireRecordKey(list: ModelWithUrl<List>): string {
    return getListRecordKey(list.url, Solid.requireUser().webId) ?? fail(`'${list.url}' can't be published`);
}

/** External urls also include the url of movies and shows in the private space, so only known sites are published. */
function serializeList(list: List): PublicList {
    return {
        name: list.name,
        description: list.description || undefined,
        items: list.sortedItems.flatMap(({ media }, index) => {
            if (!media) {
                return [];
            }

            const attributes = {
                posterUrl: media.posterUrl?.startsWith('https://') ? media.posterUrl : undefined,
                externalUrls: media.externalUrls.filter((url) => externalSite(url) !== null).sort(),
            };

            return isInstanceOf(media, Movie)
                ? {
                      position: index + 1,
                      movie: { ...attributes, title: media.title, releaseDate: media.releaseDate?.toISOString() },
                  }
                : {
                      position: index + 1,
                      show: { ...attributes, name: media.name, startDate: media.startDate?.toISOString() },
                  };
        }),
    };
}

async function putList(list: List, rkey: string, published: PublicRecord | null): Promise<void> {
    await requireAccounts().putPublicRecord(
        PUBLIC_LISTS_COLLECTION,
        rkey,
        { ...serializeList(list), updatedAt: new Date().toISOString() },
        published?.cid ?? null,
    );
}

function getPublishedList(list: ModelWithUrl<List>): Promise<PublicRecord | null> {
    return requireAccounts().getPublicRecord({
        did: Solid.requireUser().webId,
        collection: PUBLIC_LISTS_COLLECTION,
        rkey: requireRecordKey(list),
    });
}

export async function isListPublished(list: ModelWithUrl<List>): Promise<boolean> {
    return !!(await getPublishedList(list));
}

export async function publishListSnapshot(list: ModelWithUrl<List>): Promise<void> {
    await putList(list, requireRecordKey(list), await getPublishedList(list));
}

export async function deleteListSnapshot(list: ModelWithUrl<List>): Promise<void> {
    await requireAccounts().deletePublicRecord(PUBLIC_LISTS_COLLECTION, requireRecordKey(list));
}

export async function fetchPublicListUrls(did: string): Promise<string[]> {
    const records = await requireAccounts().listPublicRecords(did, PUBLIC_LISTS_COLLECTION);

    return records.map(({ uri }) => getPublicListUrl(uri.split('/').at(-1) as string, did));
}

/**
 * Update the snapshots of lists that are already public, and withdraw the ones from lists that no longer exist. This
 * never publishes anything else, even if a list is made private in another device at the same time.
 */
export async function refreshPublishedLists(): Promise<void> {
    if (!atproto || !Solid.isLoggedIn()) {
        return;
    }

    const did = Solid.user.webId;
    const published = await atproto.accounts.listPublicRecords(did, PUBLIC_LISTS_COLLECTION);

    if (published.length === 0) {
        return;
    }

    await loadTrackedModels(List);

    const lists = new Map(getTrackedModels(List).map((list) => [list.url && getListRecordKey(list.url, did), list]));

    for (const record of published) {
        const rkey = record.uri.split('/').at(-1) as string;
        const list = lists.get(rkey);

        if (!list) {
            // Lists could also be missing because they couldn't be downloaded.
            if (Object.keys(LocalFirst.failedDocuments).length === 0) {
                await atproto.accounts.deletePublicRecord(PUBLIC_LISTS_COLLECTION, rkey);
            }

            continue;
        }

        const { data: current } = PublicListSchema.safeParse(record.value);

        if (JSON.stringify(current) === JSON.stringify(PublicListSchema.parse(serializeList(list)))) {
            continue;
        }

        try {
            await putList(list, rkey, record);
        } catch (error) {
            // Something else changed the snapshot, so it'll be checked again in the next sync.
            if (!isXRPCError(error, 'InvalidSwap')) {
                throw error;
            }
        }
    }
}
