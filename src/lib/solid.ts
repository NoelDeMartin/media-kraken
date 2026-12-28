import solid from '@aerogel/plugin-solid';
import { arrayUnique } from '@noeldemartin/utils';

import { atproto } from '@/lib/atproto';

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export default function () {
    return solid({
        backend: atproto ?? undefined,
        onUserProfileLoaded(profile, store) {
            profile.knows = arrayUnique(
                store
                    .statements(profile.webId, 'foaf:knows')
                    .filter((statement) => statement.object.termType === 'NamedNode')
                    .map((statement) => statement.object.value),
            );
        },
    });
}

declare module '@noeldemartin/solid-utils' {
    interface SolidUserProfileBase {
        knows?: string[];
    }
}
