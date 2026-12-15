import { Service } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';
import {
    arrayChunk,
    arrayFrom,
    arrayUnique,
    arrayWithout,
    facade,
    isInstanceOf,
    isNullable,
    isTruthy,
    parseDate,
    stringToSlug,
    uuid,
} from '@noeldemartin/utils';
import type { Nullable } from '@noeldemartin/utils';
import { ComputedAttribute } from 'soukai-bis';
import type { BelongsToManyRelation, GetModelInput, ModelWithUrl } from 'soukai-bis';

import { countryUrlFromCode } from '@/lib/countries';
import { mergeExternalUrls } from '@/lib/domains';
import { minutesToISODuration } from '@/lib/durations';
import MediaNotFoundError from '@/lib/errors/MediaNotFoundError';
import { keywordGenreUrls } from '@/lib/genres';
import { imdbUrl } from '@/lib/imdb';
import type { Media } from '@/lib/media';
import type { ExternalMovie, ExternalShow, ExternalUntypedMedia } from '@/lib/parsers/MediaParser';
import { tmdbBackdropUrl, tmdbGenreUrl, tmdbMovieUrl, tmdbPosterUrl, tmdbProfileUrl, tmdbShowUrl } from '@/lib/tmdb';
import { wikidataUrl } from '@/lib/wikidata';
import type Episode from '@/models/Episode';
import Movie from '@/models/Movie';
import PerformanceRole from '@/models/PerformanceRole';
import Person from '@/models/Person';
import type Season from '@/models/Season';
import Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import type { MovieWatchingStatus } from '@/models/WatchAction';
import TMDB, {
    type TMDBCastCredit,
    type TMDBEpisode,
    type TMDBMediaWithStaff,
    type TMDBMovie,
    type TMDBMovieWithStaff,
    type TMDBPerson,
    type TMDBSeason,
    type TMDBShow,
    type TMDBExternalIds,
    type TMDBFindResult,
    type TMDBShowWithStaff,
} from '@/services/TMDB';

const WATCHING_STATUSES_WITHOUT_SEASONS = ['dropped', 'pending'] satisfies ShowWatchingStatus[];

type MovieImportOptions = {
    watchingStatus?: Nullable<MovieWatchingStatus>;
    watchedAt?: Nullable<Date>;
    rating?: Nullable<number>;
    notes?: Nullable<string>;
};

type ShowImportOptions = {
    watchingStatus?: Nullable<ShowWatchingStatus>;
    rating?: Nullable<number>;
    notes?: Nullable<string>;
};

export type ResolvedExternalMedia = { type: 'movie'; tmdb: TMDBMovie } | { type: 'show'; tmdb: TMDBShow };

export class CatalogService extends Service {
    public ignoresSeasons(watchingStatus: ShowWatchingStatus): boolean {
        return WATCHING_STATUSES_WITHOUT_SEASONS.includes(watchingStatus);
    }

    public async needsSync(media: Media): Promise<boolean> {
        if (media instanceof Movie) {
            return !(
                media.releaseDate &&
                typeof media.duration === 'string' &&
                media.actorUrls.length > 0 &&
                media.directorUrls.length > 0 &&
                media.genreUrls.length > 0 &&
                media.countryUrls.length > 0 &&
                media.languages.length > 0 &&
                media.externalUrls.length >= 2
            );
        }

        if (!isInstanceOf(media, Show)) {
            return false;
        }

        const hasMetadata =
            media.startDate &&
            typeof media._numberOfSeasons === 'number' &&
            typeof media._numberOfEpisodes === 'number' &&
            media.actorUrls.length > 0 &&
            media.genreUrls.length > 0 &&
            media.countryUrls.length > 0 &&
            media.languages.length > 0 &&
            media.externalUrls.length >= 2;

        if (!hasMetadata) {
            return true;
        }

        if (WATCHING_STATUSES_WITHOUT_SEASONS.includes(media.watchingStatus)) {
            return false;
        }

        await media.loadRelationIfUnloaded('seasons');

        return !media.seasons || media.seasons.length === 0;
    }

    public async syncIfNeeded(media: Media | Media[]): Promise<void> {
        await LocalFirst.withDeferredSync(async () => {
            const items = arrayFrom(media);
            const chunks = arrayChunk(items, 10);

            for (const chunk of chunks) {
                await Promise.all(
                    chunk.map(async (item) => {
                        const needsSync = await this.needsSync(item);

                        if (!needsSync) {
                            return;
                        }

                        await this.sync(item);
                    }),
                );
            }
        });
    }

    public async sync(media: Media | Media[]): Promise<void> {
        await LocalFirst.withDeferredSync(async () => {
            const items = arrayFrom(media);
            const chunks = arrayChunk(items, 10);

            for (const chunk of chunks) {
                await Promise.all(
                    chunk.map(async (item) => {
                        if (item instanceof Show) {
                            await this.syncShow(item);

                            return;
                        }

                        if (item instanceof Movie) {
                            await this.syncMovie(item);
                        }
                    }),
                );
            }
        });
    }

    public identify(model: Movie, tmdb: TMDBMovie): Promise<void>;
    public identify(model: Show, tmdb: TMDBShow): Promise<void>;
    public async identify(model: Media, tmdb: TMDBMovie | TMDBShow): Promise<void> {
        model.setAttributes({ externalUrls: ['title' in tmdb ? tmdbMovieUrl(tmdb.id) : tmdbShowUrl(tmdb.id)] });

        await this.sync(model);
    }

    public async resolveFromExternal(
        media: ExternalMovie | ExternalShow | ExternalUntypedMedia,
    ): Promise<ResolvedExternalMedia> {
        let lastError: unknown;

        if (media.tmdbId !== undefined && media.type) {
            try {
                return await this.resolveFromTmdb(media.tmdbId, media.type);
            } catch (error) {
                lastError = error;
            }
        }

        if (media.imdbId) {
            try {
                return await this.resolveFromImdb(media.imdbId, media.type);
            } catch (error) {
                lastError = error;
            }
        }

        if (media.wikidataId) {
            try {
                return await this.resolveFromWikidata(media.wikidataId, media.type);
            } catch (error) {
                lastError = error;
            }
        }

        if (media.name) {
            return this.resolveFromName(media.name, {
                type: media.type,
                watchedAt: 'watchedAt' in media ? media.watchedAt : undefined,
            });
        }

        throw lastError ?? new MediaNotFoundError();
    }

    public async newMovieFromImdb(imdbId: string, options: MovieImportOptions = {}): Promise<Movie> {
        const { movie } = await TMDB.findByImdbId(imdbId);

        if (!movie) {
            throw new MediaNotFoundError();
        }

        return this.newMovieFromTMDB(movie.id, options);
    }

    public async importShowFromImdb(imdbId: string, options: ShowImportOptions = {}): Promise<ModelWithUrl<Show>> {
        const { show } = await TMDB.findByImdbId(imdbId);

        if (!show) {
            throw new MediaNotFoundError();
        }

        return this.importShowFromTMDB(show.id, options);
    }

    public async importMovieFromTMDB(
        tmdbMovieId: number,
        options: MovieImportOptions = {},
    ): Promise<ModelWithUrl<Movie>> {
        const movie = await this.newMovieFromTMDB(tmdbMovieId, options);

        return movie.save();
    }

    public async importShowFromTMDB(tmdbShowId: number, options: ShowImportOptions = {}): Promise<ModelWithUrl<Show>> {
        const { details, externalIds, seasons } = await TMDB.getShow(tmdbShowId, {
            includeSeasons: !!options.watchingStatus && !this.ignoresSeasons(options.watchingStatus),
            includeCredits: true,
            includeKeywords: true,
        });

        return LocalFirst.withDeferredSync(async () => {
            const showAttributes = this.getShowAttributes(details, externalIds);
            const newShow = new Show(showAttributes);

            newShow.mintUrl();

            this.attachStaff(newShow, details);

            if (options.watchingStatus) {
                newShow.setWatchingStatus(options.watchingStatus);
            }

            if (!isNullable(options.rating)) {
                newShow.setRating(options.rating);
            }

            if (options.notes) {
                newShow.setNotes(options.notes);
            }

            const show = await newShow.save();

            ComputedAttribute.disableRefreshes();
            ComputedAttribute.disableLoadingRelations();

            try {
                for (const tmdbSeason of seasons) {
                    const season = await show.relatedSeasons.create(this.getSeasonAttributes(tmdbSeason.season));

                    for (const tmdbEpisode of tmdbSeason.details.episodes) {
                        const episode = season.relatedEpisodes.attach(this.getEpisodeAttributes(tmdbEpisode), {
                            mintUrl: true,
                        });

                        if (options.watchingStatus === 'completed') {
                            episode.relatedWatched.attach({ date: new Date() });
                        }
                    }

                    await Promise.all(season.relatedEpisodes.getLoadedModels().map((episode) => episode.save()));
                }

                await show.save();
            } finally {
                ComputedAttribute.enableRefreshes();
                ComputedAttribute.enableLoadingRelations();
            }

            await show.watchProgress.updateValue({ refresh: true, loadRelations: true });

            return show;
        });
    }

    private getMovieAttributes(details: TMDBMovieWithStaff): GetModelInput<typeof Movie> {
        const externalUrls = [tmdbMovieUrl(details.id)];

        if (details.imdb_id) {
            externalUrls.push(imdbUrl(details.imdb_id));
        }

        if (details.external_ids?.wikidata_id) {
            externalUrls.push(wikidataUrl(details.external_ids.wikidata_id));
        }

        const duration = details.runtime && details.runtime > 0 ? minutesToISODuration(details.runtime) : undefined;

        return {
            title: details.title,
            description: details.overview,
            posterUrl: tmdbPosterUrl(details.poster_path),
            releaseDate: parseDate(details.release_date) ?? undefined,
            externalUrls,
            duration,
            ...this.getMediaAttributes(details),
        };
    }

    private getShowAttributes(details: TMDBShowWithStaff, externalIds: TMDBExternalIds): GetModelInput<typeof Show> {
        const externalUrls = [tmdbShowUrl(details.id)];

        if (externalIds.imdb_id) {
            externalUrls.push(imdbUrl(externalIds.imdb_id));
        }

        if (externalIds.wikidata_id) {
            externalUrls.push(wikidataUrl(externalIds.wikidata_id));
        }

        return {
            name: details.name,
            description: details.overview,
            posterUrl: tmdbPosterUrl(details.poster_path),
            backdropUrl: tmdbBackdropUrl(details.backdrop_path),
            startDate: parseDate(details.first_air_date) ?? undefined,
            externalUrls,
            _numberOfSeasons: details.number_of_seasons ?? undefined,
            _numberOfEpisodes: details.number_of_episodes ?? undefined,
            ...this.getMediaAttributes(details),
        };
    }

    private getMediaAttributes(details: TMDBMediaWithStaff): {
        countryUrls: string[];
        genreUrls: string[];
        languages: string[];
    } {
        const countryCodes =
            details.origin_country.length > 0
                ? details.origin_country
                : details.production_countries.map((country) => country.iso_3166_1);

        return {
            countryUrls: arrayUnique(countryCodes.map(countryUrlFromCode).filter(isTruthy)),
            genreUrls: [
                ...details.genres.map((genre) => tmdbGenreUrl(genre.id)),
                ...keywordGenreUrls(details.keywords ?? []),
            ],
            languages: arrayUnique(details.spoken_languages.map((language) => language.iso_639_1)),
        };
    }

    private getSeasonAttributes(season: TMDBSeason): GetModelInput<typeof Season> {
        return {
            number: season.season_number,
        };
    }

    private getEpisodeAttributes(episode: TMDBEpisode): GetModelInput<typeof Episode> {
        return {
            name: episode.name,
            number: episode.episode_number,
            publishedAt: episode.air_date ? new Date(episode.air_date) : undefined,
        };
    }

    private async syncShow(show: Show): Promise<void> {
        if (!show.tmdbId) {
            return;
        }

        await show.loadAllRelationsIfUnloaded();

        const { details, externalIds, seasons } = await TMDB.getShow(show.tmdbId, {
            includeSeasons: !WATCHING_STATUSES_WITHOUT_SEASONS.includes(show.watchingStatus),
            includeCredits: true,
            includeKeywords: true,
        });

        const attributes = this.getShowAttributes(details, externalIds);

        show.setAttributes({
            ...attributes,
            externalUrls: mergeExternalUrls(show.externalUrls, attributes.externalUrls ?? []),
        });

        details.cast && this.reconcileCast(show, details.cast);
        details.creators && this.reconcilePersons(show.relatedCreators, details.creators);

        ComputedAttribute.disableRefreshes();
        ComputedAttribute.disableLoadingRelations();

        try {
            for (const tmdbSeason of seasons) {
                const seasonAttributes = this.getSeasonAttributes(tmdbSeason.season);
                const season =
                    show.seasons?.find((season) => season.number === tmdbSeason.season.season_number) ??
                    show.relatedSeasons.attach(seasonAttributes, { mintUrl: true });

                season.setAttributes(seasonAttributes);

                for (const tmdbEpisode of tmdbSeason.details.episodes) {
                    const episodeAttributes = this.getEpisodeAttributes(tmdbEpisode);
                    const episode = season.episodes?.find((episode) => episode.number === tmdbEpisode.episode_number);

                    if (episode) {
                        episode.setAttributes(episodeAttributes);
                    } else {
                        season.relatedEpisodes.attach(episodeAttributes);
                    }
                }

                await Promise.all(season.relatedEpisodes.getLoadedModels().map((episode) => episode.save()));
                await season.save();
            }

            await show.save();
        } finally {
            ComputedAttribute.enableRefreshes();
            ComputedAttribute.enableLoadingRelations();
        }

        await show.watchProgress.updateValue({ refresh: true, loadRelations: true });
    }

    private async syncMovie(movie: Movie): Promise<void> {
        if (!movie.tmdbId) {
            return;
        }

        const details = await TMDB.getMovie(movie.tmdbId, { includeCredits: true, includeKeywords: true });
        const attributes = this.getMovieAttributes(details);

        movie.setAttributes({
            ...attributes,
            externalUrls: mergeExternalUrls(movie.externalUrls, attributes.externalUrls ?? []),
        });

        await movie.loadAllRelationsIfUnloaded();

        details.cast && this.reconcileCast(movie, details.cast);
        details.directors && this.reconcilePersons(movie.relatedDirectors, details.directors);

        await movie.save();
    }

    private attachStaff(movie: Movie, details: TMDBMovieWithStaff): void;
    private attachStaff(show: Show, details: TMDBShowWithStaff): void;
    private attachStaff(media: Media, details: TMDBMovieWithStaff | TMDBShowWithStaff): void {
        for (const credit of details.cast ?? []) {
            this.attachCastMember(media, credit);
        }

        if (media instanceof Movie) {
            for (const director of ('directors' in details && details.directors) || []) {
                media.relatedDirectors.attach(Person.fromTMDB(director), { mintUrl: true });
            }

            return;
        }

        if (media instanceof Show) {
            for (const creator of ('creators' in details && details.creators) || []) {
                media.relatedCreators.attach(Person.fromTMDB(creator), { mintUrl: true });
            }
        }
    }

    private attachCastMember(media: Media, credit: TMDBCastCredit): void {
        const person = Person.fromTMDB(credit);

        const personUrl = person.mintUrl({ documentUrl: media.getDocumentUrl(), resourceHash: uuid() });

        const role = media.relatedCast.attach(
            new PerformanceRole({
                actorUrl: personUrl,
                characterNames: credit.characters,
            }),
            { mintUrl: true },
        );

        role.relatedActor.attach(person);
    }

    private reconcileCast(media: Media, credits: TMDBCastCredit[]): void {
        const existingRoles = media.relatedCast.related ?? [];
        const staleRoles = existingRoles.filter((role) => !credits.some((credit) => credit.id === role.actor?.tmdbId));

        for (const credit of credits) {
            const existingRole = existingRoles.find((role) => role.actor?.tmdbId === credit.id);

            if (!existingRole?.actor) {
                this.attachCastMember(media, credit);

                continue;
            }

            existingRole.setAttribute('characterNames', credit.characters);
            existingRole.actor.setAttributes({
                name: credit.name,
                imageUrl: tmdbProfileUrl(credit.profile_path),
            });
        }

        media.relatedCast.detach(staleRoles, { delete: true });

        for (const role of staleRoles) {
            role.relatedActor.detach({ delete: !this.isStaffMember(media, role.actor) });
        }
    }

    private reconcilePersons<T extends Media>(
        relation: BelongsToManyRelation<T, Person, typeof Person>,
        newPersons: TMDBPerson[],
    ): void {
        const existingPersons = relation.related ?? [];
        const stalePersons = existingPersons.filter(
            (person) => !newPersons.some((newPerson) => newPerson.id === person.tmdbId),
        );

        for (const newPerson of newPersons) {
            const existingPerson = existingPersons.find((person) => person.tmdbId === newPerson.id);

            if (!existingPerson) {
                relation.attach(Person.fromTMDB(newPerson), { mintUrl: true });

                continue;
            }

            existingPerson.setAttributes({
                name: newPerson.name,
                imageUrl: tmdbProfileUrl(newPerson.profile_path),
            });
        }

        const staleActors = stalePersons.filter((person) => this.isCastMember(relation.parent, person));

        relation.detach(staleActors);
        relation.detach(arrayWithout(stalePersons, staleActors), { delete: true });
    }

    private isStaffMember(media: Media, person: Nullable<Person>): boolean {
        return this.isCastMember(media, person) || this.isCrewMember(media, person);
    }

    private isCastMember(media: Media, person: Nullable<Person>): boolean {
        return !!person && !!media.cast?.some((role) => role.actorUrl === person.url);
    }

    private isCrewMember(media: Media, person: Nullable<Person>): boolean {
        const crew = media instanceof Movie ? media.directors : media.creators;

        return !!person && !!crew?.some((crewMember) => crewMember.url === person.url);
    }

    private async resolveFromTmdb(tmdbId: number, type: 'movie' | 'show'): Promise<ResolvedExternalMedia> {
        if (type === 'movie') {
            const movie = await TMDB.getMovie(tmdbId, { includeCredits: false, includeKeywords: false });

            return { type: 'movie', tmdb: movie };
        }

        const { details } = await TMDB.getShow(tmdbId, {
            includeSeasons: false,
            includeCredits: false,
            includeKeywords: false,
        });

        return { type: 'show', tmdb: details };
    }

    private async resolveFromImdb(imdbId: string, type?: 'movie' | 'show'): Promise<ResolvedExternalMedia> {
        return this.resolveFromFindResult(await TMDB.findByImdbId(imdbId), type);
    }

    private async resolveFromWikidata(wikidataId: string, type?: 'movie' | 'show'): Promise<ResolvedExternalMedia> {
        return this.resolveFromFindResult(await TMDB.findByWikidataId(wikidataId), type);
    }

    private resolveFromFindResult({ movie, show }: TMDBFindResult, type?: 'movie' | 'show'): ResolvedExternalMedia {
        if (movie && type !== 'show') {
            return { type: 'movie', tmdb: movie };
        }

        if (show && type !== 'movie') {
            return { type: 'show', tmdb: show };
        }

        throw new MediaNotFoundError();
    }

    private async resolveFromName(
        name: string,
        options: { type?: 'movie' | 'show'; watchedAt?: Nullable<Date> } = {},
    ): Promise<ResolvedExternalMedia> {
        const slug = stringToSlug(name);
        const types = options.type === 'movie' ? 'movie' : options.type === 'show' ? 'tv' : undefined;
        const results = await TMDB.search(name, { types });
        const match = results.find((result) => {
            const title = result.media_type === 'movie' ? result.title : result.name;
            const releaseDate = result.media_type === 'movie' ? result.release_date : result.first_air_date;

            return (
                !!releaseDate &&
                (!options.watchedAt || new Date(releaseDate) <= options.watchedAt) &&
                stringToSlug(title) === slug
            );
        });

        if (!match) {
            throw new MediaNotFoundError();
        }

        return match.media_type === 'movie' ? { type: 'movie', tmdb: match } : { type: 'show', tmdb: match };
    }

    private async newMovieFromTMDB(tmdbId: number, options: MovieImportOptions = {}): Promise<Movie> {
        const details = await TMDB.getMovie(tmdbId, { includeCredits: true, includeKeywords: true });
        const movie = new Movie(this.getMovieAttributes(details));

        movie.mintUrl();

        this.attachStaff(movie, details);

        if (options.watchingStatus) {
            movie.setWatchingStatus(options.watchingStatus, options.watchedAt ?? undefined);
        } else if (options.watchedAt) {
            movie.setWatchingStatus('watched', options.watchedAt);
        }

        if (!isNullable(options.rating)) {
            movie.setRating(options.rating);
        }

        if (options.notes) {
            movie.setNotes(options.notes);
        }

        return movie;
    }
}

export default facade(CatalogService);
