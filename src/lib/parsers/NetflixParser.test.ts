import { describe, expect, it } from 'vite-plus/test';

import NetflixParser from './NetflixParser';

describe('NetflixParser', () => {
    it('parses movies and emits shows followed by individual episodes', async () => {
        const media = await NetflixParser.parse([
            { title: 'How to Fix a Drug Scandal: Limited Series: Episode 4', date: '4/3/20' },
            { title: 'How to Fix a Drug Scandal: Limited Series: Episode 1', date: '4/2/20' },
            { title: 'Jaws', date: '3/15/24' },
            { title: 'Breaking Bad: Season 1: Pilot', date: '3/16/24' },
            { title: "Breaking Bad: Season 1: Cat's in the Bag...", date: '3/17/24' },
            {
                title: 'Self Made: Inspired by the Life of Madam C.J. Walker: Limited Series: A Credit to the Race',
                date: '3/28/20',
            },
        ]);

        expect(media).toHaveLength(9);

        expect(media[0]).toMatchObject({
            name: 'How to Fix a Drug Scandal',
            type: 'show',
            watchingStatus: 'watching',
        });
        expect(media[1]).toMatchObject({
            type: 'episode',
            showName: 'How to Fix a Drug Scandal',
            seasonNumber: 1,
            episodeNumber: 4,
            episodeName: 'Episode 4',
        });
        expect(media[2]).toMatchObject({
            type: 'episode',
            showName: 'How to Fix a Drug Scandal',
            seasonNumber: 1,
            episodeNumber: 1,
            episodeName: 'Episode 1',
        });

        expect(media[3]).toMatchObject({
            name: 'Jaws',
            type: 'movie',
        });

        expect(media[4]).toMatchObject({
            name: 'Breaking Bad',
            type: 'show',
            watchingStatus: 'watching',
        });
        expect(media[5]).toMatchObject({
            type: 'episode',
            showName: 'Breaking Bad',
            seasonNumber: 1,
            episodeNumber: undefined,
            episodeName: 'Pilot',
        });
        expect(media[6]).toMatchObject({
            type: 'episode',
            showName: 'Breaking Bad',
            seasonNumber: 1,
            episodeNumber: undefined,
            episodeName: "Cat's in the Bag...",
        });

        expect(media[7]).toMatchObject({
            name: 'Self Made: Inspired by the Life of Madam C.J. Walker',
            type: 'show',
            watchingStatus: 'watching',
        });
        expect(media[8]).toMatchObject({
            type: 'episode',
            showName: 'Self Made: Inspired by the Life of Madam C.J. Walker',
            seasonNumber: 1,
            episodeNumber: undefined,
            episodeName: 'A Credit to the Race',
        });
    });
});
