import { defineMigration } from '@aerogel/core';
import { migrateSolidPersistedState } from '@aerogel/plugin-solid';

export default defineMigration({ phase: 'pre-install' }, async () => {
    migrateSolidPersistedState();
});
