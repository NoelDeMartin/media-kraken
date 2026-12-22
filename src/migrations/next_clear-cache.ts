import { Cache, defineMigration } from '@aerogel/core';

export default defineMigration(() => Cache.clear());
