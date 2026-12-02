import { onMounted, shallowRef, type Ref } from 'vue';

import { seedSampleCollection, type SampleCollection } from '@/lib/storybook/collection';

export function useSampleCollection(): Readonly<Ref<SampleCollection | null>> {
    const collection = shallowRef<SampleCollection | null>(null);

    onMounted(async () => (collection.value = await seedSampleCollection()));

    return collection;
}
