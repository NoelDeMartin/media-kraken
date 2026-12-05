export {};

declare module '@aerogel/core' {
    interface EventsPayload {
        'search:open': void;
    }
}
