<template>
    <div class="relative">
        <div
            ref="$rulerRef"
            aria-hidden="true"
            class="invisible absolute inset-x-0 top-0"
            :class="MEDIA_GRID_CLASSES"
            :style="mediaGridStyle(itemWidth)"
        />
        <TransitionGroup
            ref="$gridRef"
            tag="div"
            class="relative"
            :css="false"
            :style="gridStyle"
            @enter="fadeIn"
            @leave="fadeOut"
        >
            <div v-for="entry of renderedItems" :key="entry.key" class="pointer-events-none absolute top-0 left-0">
                <div
                    data-virtual-grid-item
                    class="pointer-events-auto"
                    :class="{ 'transition-transform duration-300 ease-out': animationsEnabled }"
                    :style="getItemStyle(entry.index)"
                >
                    <slot :item="entry.item" />
                </div>
            </div>
        </TransitionGroup>
        <slot v-if="items.length === 0" name="empty" />
    </div>
</template>

<script setup lang="ts" generic="T">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch, type StyleValue } from 'vue';

import { useGridAnimations } from '@/lib/composables/useGridAnimations';
import { useGridColumns } from '@/lib/composables/useGridColumns';
import {
    fadeInGridItem,
    fadeOutGridItem,
    MEDIA_GRID_CLASSES,
    mediaGridStyle,
    moveFocusToNextGridItem,
} from '@/lib/media-grid';

const RENDERED_VIEWPORTS_BEYOND_EDGES = 1;

const {
    items,
    by,
    animate = true,
} = defineProps<{
    items: T[];
    by: keyof T | ((item: T) => string);
    itemWidth?: string;
    animate?: boolean;
}>();

const $ruler = useTemplateRef('$rulerRef');
const $grid = useTemplateRef<{ $el: HTMLElement }>('$gridRef');
const rowHeight = ref<null | number>(null);
const viewportTop = ref(0);
const viewportHeight = ref(0);
const { animationsEnabled, pauseAnimations } = useGridAnimations(() => animate);
const { columns, columnWidth, columnGap, rowGap } = useGridColumns(() => $ruler.value, {
    onChange() {
        pauseAnimations();
        updateViewport();
    },
});
const getItemKey = computed(() => (typeof by === 'function' ? by : (item: T) => String(item[by])));
const rowStride = computed(() => (rowHeight.value === null ? null : rowHeight.value + rowGap.value));
const totalRows = computed(() => (columns.value ? Math.ceil(items.length / columns.value) : 0));
const firstRenderedRow = computed(() => {
    if (rowStride.value === null) {
        return 0;
    }

    const top = viewportTop.value - viewportHeight.value * RENDERED_VIEWPORTS_BEYOND_EDGES;

    return Math.max(0, Math.floor(top / rowStride.value));
});
const lastRenderedRow = computed(() => {
    if (rowStride.value === null) {
        return 0;
    }

    const bottom = viewportTop.value + viewportHeight.value * (1 + RENDERED_VIEWPORTS_BEYOND_EDGES);

    return Math.min(totalRows.value - 1, Math.floor(bottom / rowStride.value));
});
const renderedItems = computed(() => {
    if (columns.value === null || firstRenderedRow.value > lastRenderedRow.value) {
        return [];
    }

    const start = firstRenderedRow.value * columns.value;
    const end = (lastRenderedRow.value + 1) * columns.value;

    return items.slice(start, end).map((item, offset) => ({
        item,
        key: getItemKey.value(item),
        index: start + offset,
    }));
});
const gridStyle = computed<StyleValue>(() => {
    if (rowHeight.value === null || totalRows.value === 0) {
        return {};
    }

    return { height: `${totalRows.value * rowHeight.value + (totalRows.value - 1) * rowGap.value}px` };
});

let animatesItemsChange = false;
let viewportUpdateFrame: number | null = null;
let measuredItem: Element | null = null;
const itemObserver = new ResizeObserver(([entry]) => entry && measureRowHeight(entry));

function getItemStyle(index: number): StyleValue {
    const columnsCount = columns.value ?? 1;
    const column = index % columnsCount;
    const row = Math.floor(index / columnsCount);
    const x = column * (columnWidth.value + columnGap.value);
    const y = row * (rowStride.value ?? 0);

    return {
        width: `${columnWidth.value}px`,
        transform: `translate(${x}px, ${y}px)`,
    };
}

function measureRowHeight(itemEntry: ResizeObserverEntry) {
    const height = itemEntry.borderBoxSize[0]?.blockSize ?? 0;

    if (height === 0 || height === rowHeight.value) {
        return;
    }

    pauseAnimations();

    rowHeight.value = height;
}

function observeFirstRenderedItem() {
    const firstItem = $grid.value?.$el.querySelector(':not([inert]) > [data-virtual-grid-item]') ?? null;

    if (firstItem === measuredItem) {
        return;
    }

    if (measuredItem) {
        itemObserver.unobserve(measuredItem);
    }

    measuredItem = firstItem;

    if (firstItem) {
        itemObserver.observe(firstItem);
    }
}

function updateViewport() {
    const gridElement = $grid.value?.$el;

    if (!gridElement) {
        return;
    }

    viewportTop.value = -gridElement.getBoundingClientRect().top;
    viewportHeight.value = window.innerHeight;
}

function scheduleViewportUpdate() {
    if (viewportUpdateFrame !== null) {
        return;
    }

    viewportUpdateFrame = requestAnimationFrame(() => {
        viewportUpdateFrame = null;

        updateViewport();
    });
}

function fadeIn(element: Element, done: () => void) {
    if (!animatesItemsChange || !animate) {
        done();

        return;
    }

    fadeInGridItem(element, done);
}

function fadeOut(element: Element, done: () => void) {
    if (animatesItemsChange) {
        moveFocusToNextGridItem(element);
    }

    if (!animatesItemsChange || !animate) {
        done();

        return;
    }

    fadeOutGridItem(element, done);
}

watch(
    () => items,
    async () => {
        animatesItemsChange = true;

        await nextTick();

        animatesItemsChange = false;

        updateViewport();
    },
);

watch(() => renderedItems.value[0]?.key, observeFirstRenderedItem, { flush: 'post' });

onMounted(() => {
    window.addEventListener('scroll', scheduleViewportUpdate, { passive: true });
    window.addEventListener('resize', scheduleViewportUpdate, { passive: true });
});

onUnmounted(() => {
    itemObserver.disconnect();

    window.removeEventListener('scroll', scheduleViewportUpdate);
    window.removeEventListener('resize', scheduleViewportUpdate);

    if (viewportUpdateFrame !== null) {
        cancelAnimationFrame(viewportUpdateFrame);
    }
});

defineExpose({ columns });
</script>
