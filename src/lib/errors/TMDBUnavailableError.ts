import { JSError } from '@noeldemartin/utils';

export default class TMDBUnavailableError extends JSError {
    public constructor(reason: string, options?: ErrorOptions) {
        super(`TMDB is unavailable: ${reason}`, options);
    }
}
