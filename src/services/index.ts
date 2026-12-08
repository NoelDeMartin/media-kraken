import Catalog from './Catalog';
import Discovery from './Discovery';
import Lists from './Lists';
import MediaKraken from './MediaKraken';
import TMDB from './TMDB';

export const services = {
    $catalog: Catalog,
    $discovery: Discovery,
    $lists: Lists,
    $tmdb: TMDB,
    $mediaKraken: MediaKraken,
};

export type AppServices = typeof services;

declare module '@aerogel/core' {
    interface Services extends AppServices {}
}
