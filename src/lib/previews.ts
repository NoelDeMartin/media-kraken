export interface MediaPreview {
    kind: 'preview';
    tmdbId: number;
    title: string;
    posterUrl?: string;
    releaseYear: number | null;
    overview?: string;
}

export function isMediaPreview(media: object): media is MediaPreview {
    return (media as Partial<MediaPreview>).kind === 'preview';
}
