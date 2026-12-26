<template>
    <Setting
        v-if="!$solid.hasLoggedIn()"
        title-id="startup-episodes-sync-setting"
        :title="$t('shows.episodesSync.startup')"
        :description="$t('shows.episodesSync.startupDescription')"
    >
        <Checkbox v-model="$episodesSync.runOnStartup" aria-labelledby="startup-episodes-sync-setting" />
    </Setting>
</template>
