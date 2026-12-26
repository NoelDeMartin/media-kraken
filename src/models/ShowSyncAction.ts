import { uuid } from '@noeldemartin/utils';

import type Show from '@/models/Show';

import Model from './ShowSyncAction.schema';

export default class ShowSyncAction extends Model {
    public static remote = true;

    public static async findForShow(show: Show): Promise<ShowSyncAction | null> {
        const syncActions = await this.all({ $in: [show.requireDocumentUrl()] });

        return syncActions.find((syncAction) => syncAction.showUrl === show.url) ?? null;
    }

    public static async updateForShow(
        show: Show,
        syncedAt: Date,
        existingInstance?: ShowSyncAction | null,
    ): Promise<void> {
        existingInstance ??= await this.findForShow(show);

        if (existingInstance) {
            await existingInstance.update({ syncedAt });

            return;
        }

        const newInstance = new ShowSyncAction({ showUrl: show.requireUrl(), syncedAt });

        newInstance.mintUrl({
            documentUrl: show.requireDocumentUrl(),
            documentExists: true,
            resourceHash: uuid(),
        });

        await newInstance.save();
    }
}
