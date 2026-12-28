import { translate } from '@aerogel/core';
import localFirst from '@aerogel/plugin-local-first';
import type { ConflictHandlerResult, CustomSyncStatus, ResourceConflictPrompt } from '@aerogel/plugin-local-first';
import type { SolidDocument } from '@noeldemartin/solid-utils';
import { isFileConflict } from 'soukai-bis';
import type { ResourceConflict, SyncConflict } from 'soukai-bis';
import { computed } from 'vue';

import { atproto } from '@/lib/atproto';
import { getMediaType, mediaDisplayName } from '@/lib/media';
import type { Media } from '@/lib/media';
import List from '@/models/List';
import ListItem from '@/models/ListItem';
import Movie from '@/models/Movie';
import Show from '@/models/Show';
import EpisodesSync from '@/services/EpisodesSync';

function getConflictDocument(conflict: ResourceConflict): SolidDocument {
    return conflict.type === 'resource-deleted-remotely' ? conflict.localDocument : conflict.remoteDocument;
}

function getConflictTranslationKey(conflict: ResourceConflict): string {
    return conflict.type === 'resource-deleted-remotely' ? 'deletedRemotely' : 'deletedLocally';
}

async function findDocumentMedia(document: SolidDocument, url?: string): Promise<Media | null> {
    const [movie] = await Movie.fromDocument(document).all({ includeSoftDeleted: true });
    const [show] = await Show.fromDocument(document).all({ includeSoftDeleted: true });
    const media = [movie, show].filter((documentMedia) => !!documentMedia);

    return (url ? media.find((documentMedia) => documentMedia.url === url) : media[0]) ?? null;
}

async function getListItemPrompt(
    conflict: ResourceConflict,
    item: ListItem,
): Promise<ResourceConflictPrompt | undefined> {
    const document = getConflictDocument(conflict);
    const [list] = await List.fromDocument(document).all({ includeSoftDeleted: true });
    const media = item.media ?? (await findDocumentMedia(document, item.mediaUrl));

    if (!list || !media) {
        return undefined;
    }

    return {
        message: translate(`localFirst.conflicts.listItem.${getConflictTranslationKey(conflict)}`, {
            name: mediaDisplayName(media),
            list: list.name,
        }),
        deleteText: translate('localFirst.conflicts.listItem.remove'),
        restoreText: translate('localFirst.conflicts.listItem.keep'),
    };
}

async function handleConflict(conflict: SyncConflict): Promise<ConflictHandlerResult> {
    if (isFileConflict(conflict)) {
        return;
    }

    const conflictType = getConflictTranslationKey(conflict);

    if (conflict.model instanceof Movie || conflict.model instanceof Show) {
        return {
            message: translate(`localFirst.conflicts.${getMediaType(conflict.model)}.${conflictType}`, {
                name: mediaDisplayName(conflict.model),
            }),
        };
    }

    if (conflict.model instanceof List) {
        return { message: translate(`localFirst.conflicts.list.${conflictType}`, { name: conflict.model.name }) };
    }

    if (conflict.model instanceof ListItem) {
        return getListItemPrompt(conflict, conflict.model);
    }

    const media = conflict.model && (await findDocumentMedia(getConflictDocument(conflict)));

    if (!media) {
        return undefined;
    }

    return {
        message: translate(`localFirst.conflicts.${getMediaType(media)}.details.${conflictType}`, {
            name: mediaDisplayName(media),
        }),
    };
}

function getEpisodesSyncStatus(): CustomSyncStatus | null {
    if (EpisodesSync.progress?.status !== 'running' && EpisodesSync.progress?.status !== 'paused') {
        return null;
    }

    const { status, completed, total } = EpisodesSync.progress;

    return {
        label: translate(`shows.episodesSync.${status}`),
        details: total > 0 ? translate('shows.episodesSync.progress', { completed, total }) : undefined,
        progress: completed / Math.max(total, 1),
        paused: status === 'paused',
    };
}

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export default function () {
    return localFirst({
        handleConflict,
        syncWorker: !atproto, // The worker only knows how to communicate with Solid PODs.
        syncs: [
            {
                status: computed(getEpisodesSyncStatus),
                pause: () => EpisodesSync.pause(),
                resume: () => EpisodesSync.resume(),
                stop: () => EpisodesSync.stop(),
                advancedOption: {
                    langKey: 'shows.episodesSync.startup',
                    enabled: computed({
                        get: () => EpisodesSync.runOnStartup,
                        set: (enabled) => (EpisodesSync.runOnStartup = enabled),
                    }),
                },
            },
        ],
    });
}
