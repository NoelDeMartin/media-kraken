import { onMounted, onUnmounted, ref } from 'vue';

export interface GridColumnsOptions {
    onChange?: () => void;
}

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export function useGridColumns(getElement: () => HTMLElement | null | undefined, options: GridColumnsOptions = {}) {
    const columns = ref<number | null>(null);
    const columnWidth = ref(0);
    const columnGap = ref(0);
    const rowGap = ref(0);
    const observer = new ResizeObserver(() => measure());

    function measure() {
        const element = getElement();

        if (!element) {
            return;
        }

        const computedStyle = window.getComputedStyle(element);
        const tracks = computedStyle.gridTemplateColumns.trim().split(/\s+/).filter(Boolean);
        const firstColumnWidth = parseFloat(tracks[0] ?? '');

        if (tracks.length === 0 || isNaN(firstColumnWidth)) {
            return;
        }

        if (tracks.length === columns.value && firstColumnWidth === columnWidth.value) {
            return;
        }

        options.onChange?.();

        columns.value = tracks.length;
        columnWidth.value = firstColumnWidth;
        columnGap.value = parseFloat(computedStyle.columnGap) || 0;
        rowGap.value = parseFloat(computedStyle.rowGap) || 0;
    }

    onMounted(() => {
        const element = getElement();

        if (element) {
            measure();
            observer.observe(element);
        }
    });

    onUnmounted(() => observer.disconnect());

    return {
        columns,
        columnWidth,
        columnGap,
        rowGap,
    };
}
