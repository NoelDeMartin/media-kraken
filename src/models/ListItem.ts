import { hasMatchingExternalUrl } from '@/lib/domains';
import { type Media } from '@/lib/media';

import Model from './ListItem.schema';

export default class ListItem extends Model {
    public get media(): Media | undefined {
        return this.movie ?? this.show;
    }

    public matches(media: Media): boolean {
        return !!this.media && hasMatchingExternalUrl(this.media.externalUrls, media.identityUrls);
    }
}
