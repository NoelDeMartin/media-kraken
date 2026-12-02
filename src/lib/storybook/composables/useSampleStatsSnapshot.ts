import { onMounted, shallowRef, type Ref } from 'vue';

import type { StatsSnapshot } from '@/lib/snapshot';
import { sampleStatsSnapshot, seedSampleCollection } from '@/lib/storybook/collection';

export function useSampleStatsSnapshot(): Readonly<Ref<StatsSnapshot | null>> {
    const snapshot = shallowRef<StatsSnapshot | null>(null);

    onMounted(async () => (snapshot.value = await sampleStatsSnapshot(await seedSampleCollection())));

    return snapshot;
}
