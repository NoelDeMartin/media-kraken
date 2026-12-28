import { Cache } from '@aerogel/core';
import { Solid } from '@aerogel/plugin-solid';
import {
    type SolidUserProfile,
    RDFNamedNode,
    RDFQuad,
    SolidDocumentPermissions,
    SparqlUpdate,
    expandIRI,
    fetchSolidDocument,
    updateSolidDocument,
} from '@noeldemartin/solid-utils';
import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import { isLocalUrl } from 'soukai-bis';
import type { ModelWithUrl, TypeIndex, TypeRegistration } from 'soukai-bis';
import type { RouteLocationRaw } from 'vue-router';

import { atproto, getListRecordKey, getPublicListUrl } from '@/lib/atproto';
import { deleteListSnapshot, isListPublished, publishListSnapshot } from '@/lib/public-lists';
import List from '@/models/List';

const ABOUT_PREDICATE = new RDFNamedNode(expandIRI('schema:about'));

function isListRegistration(registration: TypeRegistration, list: ModelWithUrl<List>): boolean {
    return registration.instance === list.url && registration.registers(List);
}

async function isListed(list: ModelWithUrl<List>): Promise<boolean> {
    const typeIndexes = await Solid.findPublicTypeIndexes();

    return typeIndexes.some((typeIndex) =>
        typeIndex.registrations?.some((registration) => isListRegistration(registration, list)),
    );
}

async function publishList(list: ModelWithUrl<List>): Promise<void> {
    if (atproto) {
        await publishListSnapshot(list);

        return;
    }

    if (await isListed(list)) {
        return;
    }

    const typeIndex = await Solid.findOrCreatePublicTypeIndex();

    await typeIndex.relatedRegistrations.create({
        forClass: List.getRDFClasses(),
        instance: list.url,
    });

    await updateSolidDocument(typeIndex.requireDocumentUrl(), new SparqlUpdate().insert(listAboutQuads(list)), {
        fetch: Solid.fetch,
    });
}

function listAboutQuads(list: ModelWithUrl<List>): RDFQuad[] {
    const listNode = new RDFNamedNode(list.url);

    return list.about.map((rdfClass) => new RDFQuad(listNode, ABOUT_PREDICATE, new RDFNamedNode(rdfClass)));
}

async function removeListAbout(typeIndex: TypeIndex, list: ModelWithUrl<List>): Promise<void> {
    const url = typeIndex.requireDocumentUrl();
    const document = await fetchSolidDocument(url, { fetch: Solid.fetch });
    const update = new SparqlUpdate(document).delete(new RDFNamedNode(list.url), ABOUT_PREDICATE);

    await updateSolidDocument(url, update, { fetch: Solid.fetch });
}

function urlWithTrailingSlash(url: string): string {
    return url.endsWith('/') ? url : `${url}/`;
}

async function resolveStorageUrls(user: SolidUserProfile): Promise<string[]> {
    if (user.storageUrls.length > 0) {
        return user.storageUrls;
    }

    const fullProfile = await Solid.requireUserProfile(user.webId);

    return fullProfile.storageUrls;
}

async function isOwnerOfList(owner: SolidUserProfile, listUrl: string): Promise<boolean> {
    return isInStorage(listUrl, await fetchStorageUrls(owner));
}

async function resolveListVisibility(list: ModelWithUrl<List>): Promise<ListVisibility> {
    if (atproto) {
        return (await isListPublished(list)) ? 'public' : 'private';
    }

    await list.fetchPermissions();

    if (list.isPrivate()) {
        return 'private';
    }

    return (await isListed(list)) ? 'public' : 'unlisted';
}

export type ListVisibility = 'public' | 'unlisted' | 'private';

// Anyone can discover what's in a public atproto repository, so there isn't such a thing as unlisted.
export const LIST_VISIBILITIES: ListVisibility[] = atproto ? ['public', 'private'] : ['public', 'unlisted', 'private'];

export async function unpublishList(list: ModelWithUrl<List>): Promise<void> {
    if (atproto) {
        await deleteListSnapshot(list);

        return;
    }

    const publicTypeIndexes = await Solid.findPublicTypeIndexes();

    for (const typeIndex of publicTypeIndexes) {
        const registrations =
            typeIndex.registrations?.filter((registration) => isListRegistration(registration, list)) ?? [];

        if (registrations.length === 0) {
            continue;
        }

        typeIndex.relatedRegistrations.detach(registrations, { delete: true });

        await typeIndex.save();
        await removeListAbout(typeIndex, list);
    }
}

export function getListShareRoute(list: List): RouteLocationRaw {
    const rkey = atproto && list.url && list.owner && getListRecordKey(list.url, list.owner);

    return {
        name: 'lists.show',
        params: { list: list.slug },
        query: { url: rkey && list.owner ? getPublicListUrl(rkey, list.owner) : list.url, sharing: 'true' },
    };
}

export function canShareList(list: List): list is ModelWithUrl<List> {
    return Solid.isLoggedIn() && !!list.url && !isLocalUrl(list.url);
}

export const LIST_VISIBILITY_MAX_AGE = DAY_MILLISECONDS;

export function listVisibilityCacheKey(list: ModelWithUrl<List>): string {
    return `list-visibility:${list.url}`;
}

export async function fetchListVisibility(list: ModelWithUrl<List>): Promise<ListVisibility> {
    const visibility = await resolveListVisibility(list);

    await Cache.set(listVisibilityCacheKey(list), visibility, { maxAge: LIST_VISIBILITY_MAX_AGE });

    return visibility;
}

export async function forgetListVisibility(list: List): Promise<void> {
    if (!list.hasUrl()) {
        return;
    }

    await Cache.delete(listVisibilityCacheKey(list));
}

export async function fetchStorageUrls(user: SolidUserProfile): Promise<string[]> {
    const storageUrls = await resolveStorageUrls(user);

    return storageUrls.map(urlWithTrailingSlash);
}

export function isInStorage(url: string, storageUrls: string[]): boolean {
    return storageUrls.some((storageUrl) => url.startsWith(storageUrl));
}

export async function fetchListOwner(list: List): Promise<SolidUserProfile | null> {
    if (!list.owner || !list.url) {
        return null;
    }

    try {
        const listUrl = list.url;
        const owner = await Solid.requireUserProfile(list.owner, { shallow: true });

        return (await isOwnerOfList(owner, listUrl)) ? owner : null;
    } catch {
        return null;
    }
}

export async function updateListVisibility(list: ModelWithUrl<List>, visibility: ListVisibility): Promise<void> {
    if (!atproto) {
        await list.updatePublicPermissions(visibility === 'private' ? [] : [SolidDocumentPermissions.Read]);
    }

    if (visibility === 'public') {
        await publishList(list);
    } else {
        await unpublishList(list);
    }

    await Cache.set(listVisibilityCacheKey(list), visibility, { maxAge: LIST_VISIBILITY_MAX_AGE });
}
