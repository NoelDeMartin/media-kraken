<template>
    <Tooltip :text="progress.details">
        <li
            class="rounded-card flex items-start gap-3 p-4"
            :tabindex="progress.details ? 0 : undefined"
            :class="[
                progress.unlocked ? 'bg-surface shadow-sm' : 'bg-surface-muted',
                {
                    'focus-visible:ring-focus focus-visible:ring-2 focus-visible:outline-hidden': progress.details,
                    'cursor-pointer': progress.details && !Browser.supportsHover,
                },
            ]"
        >
            <span
                class="flex size-10 shrink-0 items-center justify-center rounded-full"
                :class="
                    progress.unlocked
                        ? 'bg-primary-100 text-primary-700'
                        : 'text-muted-text bg-gray-300 dark:bg-white/10'
                "
            >
                <component :is="progress.revealed ? progress.achievement.icon : IconSecret" class="size-5" />
            </span>
            <div v-if="progress.revealed" class="min-w-0 flex-1">
                <p class="font-semibold" :class="progress.unlocked ? 'text-primary-text' : 'text-secondary-text'">
                    {{ $t(`stats.achievements.${progress.achievement.id}.title`) }}
                    <span v-if="!progress.unlocked" class="sr-only">({{ $t('stats.achievements.locked') }})</span>
                </p>
                <p class="text-muted-text text-sm">
                    {{
                        $t(
                            `stats.achievements.${progress.achievement.id}.${progress.unlocked ? 'completedDescription' : 'description'}`,
                            {
                                target: formatNumber(progress.achievement.target),
                            },
                        )
                    }}
                </p>
                <div v-if="!progress.unlocked && progress.achievement.target > 1" class="mt-2 flex items-center gap-2">
                    <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-300 dark:bg-white/10">
                        <div
                            class="bg-muted-text h-full rounded-full"
                            :style="{ width: `${(progress.value / progress.achievement.target) * 100}%` }"
                        />
                    </div>
                    <span class="text-muted-text text-xs tabular-nums">
                        {{ formatNumber(progress.value) }} / {{ formatNumber(progress.achievement.target) }}
                    </span>
                </div>
            </div>
            <div v-else class="min-w-0 flex-1">
                <p class="text-secondary-text font-semibold">
                    {{ $t('stats.achievements.secret.title', { number: progress.secretNumber }) }}
                    <span class="sr-only">({{ $t('stats.achievements.locked') }})</span>
                </p>
                <p class="text-muted-text text-sm italic">
                    {{ $t(`stats.achievements.${progress.achievement.id}.hint`) }}
                </p>
            </div>
        </li>
    </Tooltip>
</template>

<script setup lang="ts">
import { Browser } from '@aerogel/core';
import IconSecret from '~icons/ph/seal-question-fill';

import { formatNumber } from '@/lib/formatting';
import type { AchievementProgress } from '@/pages/stats/utils/achievements';

defineProps<{ progress: AchievementProgress }>();
</script>
