<template>
  <dialog
    ref="dialog"
    class="leave-dialog"
    role="alertdialog"
    :aria-labelledby="titleId"
    :aria-describedby="textId"
    @close="onClose"
  >
    <h2 :id="titleId" class="leave-dialog__title">{{ $t('courses.leave.title') }}</h2>
    <p :id="textId" class="leave-dialog__text">{{ $t('courses.leave.text') }}</p>
    <div class="leave-dialog__actions">
      <UiButton variant="outline" @click="emit('answer', true)">
        {{ $t('courses.leave.leave') }}
      </UiButton>
      <UiButton autofocus @click="emit('answer', false)">{{ $t('courses.leave.stay') }}</UiButton>
    </div>
  </dialog>
</template>

<script setup lang="ts">
const props = defineProps<{ open: boolean }>()
/** `true`: leave without saving. */
const emit = defineEmits<{ answer: [leave: boolean] }>()

// Native modal <dialog>: Esc, inert page and focus return come for free.
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const titleId = useId()
const textId = useId()

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) dialog.value?.showModal()
    else dialog.value?.close()
  },
)

/** Esc closes the dialog without a button: the student stays. */
function onClose() {
  if (props.open && !dialog.value?.open) emit('answer', false)
}
</script>

<style scoped lang="scss">
.leave-dialog {
  width: 26rem;
  max-width: calc(100vw - 2 * var(--space-md));
  max-height: calc(100dvh - 2 * var(--space-md));
  margin: auto;
  padding: var(--space-lg);
  overflow: auto;
  border: 1px solid var(--color-outline-subtle);
  border-radius: var(--radius-xl);
  background: var(--color-surface-lowest);
  color: var(--color-on-surface);
  box-shadow: var(--shadow-card);

  &::backdrop {
    background: color-mix(in srgb, var(--color-on-surface) 40%, transparent);
  }

  &__title {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-headline-sm);
    font-weight: 700;
    line-height: 1.75rem;
  }

  &__text {
    margin: var(--space-sm) 0 var(--space-lg);
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-sm);
  }
}

:global(html:has(.leave-dialog[open])) {
  overflow: hidden;
}
</style>
