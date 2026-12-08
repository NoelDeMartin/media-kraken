<template>
    <Modal :title="$app.versionName" persistent>
        <Markdown lang-key="beta.message" />
        <Button @click="($mediaKraken.acknowledgeBeta(), $emit('close'))" class="mt-4">
            {{ $t('beta.acknowledge') }}
        </Button>
    </Modal>
</template>
