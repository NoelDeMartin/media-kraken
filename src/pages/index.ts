import { translate } from '@aerogel/core';
import routing, { Router, defineRouteBindings, defineRoutes } from '@aerogel/plugin-routing';
import { Solid, userDisplayName } from '@aerogel/plugin-solid';
import type { RouteLocationNormalizedLoaded } from 'vue-router';

import List from '@/models/List';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

import DiscoverIndex from './discover/Index.vue';
import HomeIndex from './home/Index.vue';
import ListsIndex from './lists/Index.vue';
import ListsNotFound from './lists/NotFound.vue';
import ListsShow from './lists/Show.vue';
import MoviesIndex from './movies/Index.vue';
import MoviesShow from './movies/Show.vue';
import Profile from './Profile.vue';
import ShowsIndex from './shows/Index.vue';
import ShowsShow from './shows/Show.vue';
import StatsIndex from './stats/Index.vue';

const bindings = defineRouteBindings({
    list: List,
    movie: Movie,
    show: Show,
});

const routes = defineRoutes([
    { name: 'home', path: '/', component: HomeIndex },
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
        component: DiscoverIndex,
        title: () => translate('discover.title'),
    },
    {
        name: 'profile',
        path: '/profile',
        component: Profile,
        title: () => {
            const queryWebId = Router.currentRoute.value?.query.webId;
            const webId = (typeof queryWebId === 'string' && queryWebId) || Solid.user?.webId;

            if (!webId) {
                return translate('profile.title');
            }

            const profile = webId === Solid.user?.webId ? Solid.user : Solid.profiles[webId];

            return profile ? userDisplayName(profile) : translate('profile.title');
        },
        meta: {
            showHeader: (route) => route.query.sharing !== 'true',
        },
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
