import { translate } from '@aerogel/core';
import routing, { defineRouteBindings, defineRoutes } from '@aerogel/plugin-routing';
import type { RouteLocationNormalizedLoaded } from 'vue-router';

import List from '@/models/List';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

import Discover from './Discover.vue';
import Home from './Home.vue';
import ListsIndex from './lists/Index.vue';
import ListsNotFound from './lists/NotFound.vue';
import ListsShow from './lists/Show.vue';
import MoviesIndex from './movies/Index.vue';
import MoviesShow from './movies/Show.vue';
import ShowsIndex from './shows/Index.vue';
import ShowsShow from './shows/Show.vue';
import StatsIndex from './stats/Index.vue';

const bindings = defineRouteBindings({
    list: List,
    movie: Movie,
    show: Show,
});

const routes = defineRoutes([
    { name: 'home', path: '/', component: Home },
    {
        name: 'movies.index',
        path: '/movies',
        component: MoviesIndex,
        title: () => translate('movies.title'),
    },
    {
        name: 'movies.show',
        path: '/movies/:movie',
        component: MoviesShow,
        title: ({ movie }) => (movie as Movie).title,
    },
    {
        name: 'shows.index',
        path: '/shows',
        component: ShowsIndex,
        title: () => translate('shows.title'),
    },
    {
        name: 'shows.show',
        path: '/shows/:show',
        component: ShowsShow,
        title: ({ show }) => (show as Show).name,
    },
    {
        name: 'lists.index',
        path: '/lists',
        component: ListsIndex,
        title: () => translate('lists.title'),
    },
    {
        name: 'lists.show',
        path: '/lists/:list',
        component: ListsShow,
        notFound: ListsNotFound,
        title: ({ list }) => (list as List).name,
        meta: {
            showHeader: (route) => route.query.sharing !== 'true',
        },
    },
    {
        name: 'stats.index',
        path: '/stats',
        component: StatsIndex,
        title: () => translate('stats.title'),
    },
    {
        name: 'discover',
        path: '/discover',
        component: Discover,
        title: () => translate('discover.title'),
    },
]);

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export default function () {
    return routing({ routes, bindings });
}

declare module 'vue-router' {
    interface RouteMeta {
        showHeader?: (route: RouteLocationNormalizedLoaded) => boolean;
    }
}
