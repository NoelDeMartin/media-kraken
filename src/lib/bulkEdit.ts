import { translate, UI } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';

export interface BulkOperationOptions<T> {
    items: T[];
    operation: (item: T) => Promise<unknown>;
    successMessage: (count: number) => string;
    onComplete?: () => void;
}

export async function runBulkOperation<T>({
    items,
    operation,
    successMessage,
    onComplete,
}: BulkOperationOptions<T>): Promise<void> {
    if (items.length === 0) {
        return;
    }

    await UI.loading(translate('media.bulkEdit.updating'), () =>
        LocalFirst.withDeferredSync(async () => {
            for (const item of items) {
                await operation(item);
            }
        }),
    );

    onComplete?.();
    UI.toast(successMessage(items.length));
}
