import { translate } from '@aerogel/core';
import type { Component } from 'vue';
import IconCalendar from '~icons/ph/calendar-star-fill';
import IconEye from '~icons/ph/eye-fill';
import IconGhost from '~icons/ph/ghost-fill';
import IconGlobe from '~icons/ph/globe-hemisphere-west-fill';
import IconHeart from '~icons/ph/heart-fill';
import IconHourglass from '~icons/ph/hourglass-medium-fill';
import IconMask from '~icons/ph/mask-happy-fill';
import IconPopcorn from '~icons/ph/popcorn-fill';
import IconTelevision from '~icons/ph/television-simple-fill';
import IconTicket from '~icons/ph/ticket-fill';
import IconTranslate from '~icons/ph/translate-fill';
import IconTree from '~icons/ph/tree-evergreen-fill';

import { MAX_DETAILS_TITLES, type AchievementsStats } from '@/lib/achievements';
import { formatDuration, formatList, formatNumber } from '@/lib/formatting';
import type { StatsSnapshot } from '@/lib/snapshot';

const ACHIEVEMENTS: Achievement[] = [
    { id: 'globetrotter', icon: IconGlobe, target: 25, value: (stats) => stats.countries },
    { id: 'polyglot', icon: IconTranslate, target: 10, value: (stats) => stats.languages },
    { id: 'eclectic', icon: IconMask, target: 15, value: (stats) => stats.genres },
    { id: 'timeTraveler', icon: IconHourglass, target: 10, value: (stats) => stats.decades },
    { id: 'seasoned', icon: IconTelevision, target: 1000, value: (stats) => stats.watchedEpisodes },
    { id: 'anniversary', icon: IconCalendar, target: 365, value: (stats) => stats.watchedMovies },
    {
        id: 'attentionSpan',
        icon: IconEye,
        target: 1,
        secret: true,
        value: (stats) => (stats.longestMovieMinutes >= 180 ? 1 : 0),
        details: (stats) =>
            stats.longestMovieTitle &&
            translate('stats.achievements.attentionSpan.details', {
                title: stats.longestMovieTitle,
                duration: formatDuration({ minutes: stats.longestMovieMinutes }),
            }),
    },
    {
        id: 'committedFan',
        icon: IconHeart,
        target: 1,
        secret: true,
        value: (stats) => (stats.mostSeasonsWatched > 10 ? 1 : 0),
        details: (stats) =>
            stats.mostSeasonsWatchedShowName &&
            translate('stats.achievements.committedFan.details', {
                title: stats.mostSeasonsWatchedShowName,
                seasons: formatNumber(stats.mostSeasonsWatched),
            }),
    },
    {
        id: 'marathon',
        icon: IconPopcorn,
        target: 1,
        secret: true,
        value: (stats) => (stats.mostSameDirectorMoviesInADay >= 3 ? 1 : 0),
        details: (stats) =>
            stats.marathonMovieTitles.length > 0
                ? translate('stats.achievements.marathon.details', {
                      titles: formatTitles(stats.marathonMovieTitles, stats.mostSameDirectorMoviesInADay),
                  })
                : null,
    },
    {
        id: 'premiere',
        icon: IconTicket,
        target: 1,
        secret: true,
        value: (stats) => (stats.premieredMovieTitle ? 1 : 0),
        details: (stats) =>
            stats.premieredMovieTitle &&
            translate('stats.achievements.premiere.details', { title: stats.premieredMovieTitle }),
    },
    {
        id: 'spookySeason',
        icon: IconGhost,
        target: 25,
        secret: true,
        value: (stats) => stats.spookySeasonCount,
        details: (stats) =>
            stats.spookySeasonMovieTitles.length > 0
                ? translate('stats.achievements.spookySeason.details', {
                      titles: formatTitles(stats.spookySeasonMovieTitles, stats.spookySeasonCount),
                  })
                : null,
    },
    {
        id: 'jingleBells',
        icon: IconTree,
        target: 25,
        secret: true,
        value: (stats) => stats.jingleBellsCount,
        details: (stats) =>
            stats.jingleBellsMovieTitles.length > 0
                ? translate('stats.achievements.jingleBells.details', {
                      titles: formatTitles(stats.jingleBellsMovieTitles, stats.jingleBellsCount),
                  })
                : null,
    },
];

export interface Achievement {
    id: string;
    icon: Component;
    target: number;
    secret?: boolean;
    value: (stats: AchievementsStats) => number;
    details?: (stats: AchievementsStats) => string | null;
}

export interface AchievementProgress {
    achievement: Achievement;
    value: number;
    unlocked: boolean;
    revealed: boolean;
    secretNumber: number | null;
    details: string | null;
}

function formatTitles(titles: string[], count: number): string {
    if (count <= MAX_DETAILS_TITLES) {
        return formatList(titles, 'conjunction');
    }

    return formatList(
        [
            ...titles.slice(0, MAX_DETAILS_TITLES),
            translate('stats.achievements.moreTitles', { count: count - MAX_DETAILS_TITLES }),
        ],
        'conjunction',
    );
}

export function getAchievementsProgress(snapshot: StatsSnapshot): AchievementProgress[] {
    const stats = snapshot.achievements;
    let secrets = 0;

    return ACHIEVEMENTS.map((achievement) => {
        const value = achievement.value(stats);
        const unlocked = value >= achievement.target;

        return {
            achievement,
            value: Math.min(value, achievement.target),
            unlocked,
            revealed: unlocked || !achievement.secret,
            secretNumber: achievement.secret ? ++secrets : null,
            details: (unlocked && achievement.details?.(stats)) || null,
        };
    });
}
