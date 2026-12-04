<template>
    <Modal :title="$t('footer.aboutTitle')">
        <Markdown :text="$t('footer.aboutMessage')" />
        <div class="mt-8 flex flex-col items-center gap-3">
            <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">
                <i-app-tmdb-full class="aspect-[423.04/35.4] h-4 w-auto" />
                <span class="sr-only">The Movie Database</span>
            </a>
            <Markdown :text="$t('footer.aboutTMDB')" class="text-center italic" />
        </div>
    </Modal>
</template>
