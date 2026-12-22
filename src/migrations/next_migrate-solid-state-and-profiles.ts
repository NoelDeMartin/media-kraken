import { defineMigration } from '@aerogel/core';
import { migrateSolidPersistedState, migrateSolidProfilesStorage } from '@aerogel/plugin-solid';

export default defineMigration({ phase: 'pre-install' }, async () => {
    migrateSolidPersistedState();
    migrateSolidProfilesStorage();
});
