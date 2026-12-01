<template>
    <Page>
        <PageTitle>{{ $t('discover.title') }}</PageTitle>
        <div class="mt-6 flex flex-col gap-10">
            <DiscoverSuggestions />
            <DiscoverFollowingLists />
        </div>
    </Page>
</template>
