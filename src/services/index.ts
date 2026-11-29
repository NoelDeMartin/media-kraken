import Catalog from './Catalog';
import Lists from './Lists';
import TMDB from './TMDB';

export const services = {
    $catalog: Catalog,
    $lists: Lists,
    $tmdb: TMDB,
};

export type AppServices = typeof services;

declare module '@aerogel/core' {
    interface Services extends AppServices {}
}
