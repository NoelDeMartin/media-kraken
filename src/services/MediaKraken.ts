import { Events, UI } from '@aerogel/core';
import { facade, isTesting } from '@noeldemartin/utils';

import BetaMessageModal from '@/components/modals/BetaMessageModal.vue';

import Service from './MediaKraken.state';

export class MediaKrakenService extends Service {
    public acknowledgeBeta(): void {
        this.acknowledgedBeta = true;
    }

    protected async boot(): Promise<void> {
        Events.on('application-mounted', () => {
            if (isTesting('e2e') || this.acknowledgedBeta) {
                return;
            }

            void UI.modal(BetaMessageModal);
        });
    }
}

export default facade(MediaKrakenService);
