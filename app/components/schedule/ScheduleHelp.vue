<template>
  <div
    ref="root"
    class="schedule-help"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @focusout="onFocusOut"
  >
    <button
      type="button"
      class="schedule-help__trigger"
      :aria-label="$t('schedule.help.title')"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      @click="toggle"
    >
      <Icon name="lucide:circle-question-mark" aria-hidden="true" />
    </button>

    <div v-if="isOpen" :id="panelId" class="schedule-help__panel">
      <p class="schedule-help__title">{{ $t('schedule.help.title') }}</p>
      <dl class="schedule-help__list">
        <div v-for="source in SOURCES" :key="source">
          <dt class="schedule-help__term">{{ $t(`schedule.help.${source}.label`) }}</dt>
          <dd class="schedule-help__text">{{ $t(`schedule.help.${source}.text`) }}</dd>
        </div>
      </dl>
      <p class="schedule-help__text">{{ $t('schedule.help.readOnly') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const SOURCES = ['classes', 'own', 'deadlines'] as const
/** Time to move the mouse from the icon to the text. */
const CLOSE_DELAY_MS = 200

const root = useTemplateRef('root')
const panelId = useId()

const isHovered = ref(false)
/** Opened by a click, a tap or a key: stays until it is closed the same way. */
const isPinned = ref(false)
const isOpen = computed(() => isHovered.value || isPinned.value)
let closeTimer: ReturnType<typeof setTimeout> | undefined

function close() {
  clearTimeout(closeTimer)
  isHovered.value = false
  isPinned.value = false
}

function toggle() {
  if (isPinned.value) close()
  else isPinned.value = true
}

// A tap also sends these events, and would open the panel just before its own click.
function onPointerEnter(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return

  clearTimeout(closeTimer)
  isHovered.value = true
}

function onPointerLeave() {
  clearTimeout(closeTimer)
  closeTimer = setTimeout(() => (isHovered.value = false), CLOSE_DELAY_MS)
}

function isInside(target: EventTarget | null) {
  return target instanceof Node && Boolean(root.value?.contains(target))
}

function onFocusOut(event: FocusEvent) {
  // Without a new focus (a click on the text, another window) the panel stays.
  if (event.relatedTarget && !isInside(event.relatedTarget)) close()
}

function onPointerDown(event: PointerEvent) {
  if (!isInside(event.target)) close()
}

// On the document: a panel opened by the mouse has no focus.
function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeyDown)
})
onBeforeUnmount(() => {
  clearTimeout(closeTimer)
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

// Not positioned itself: the panel lines up with the nearest positioned parent, so that it stays on
// the screen wherever the icon is.
.schedule-help {
  flex: none;

  &__trigger {
    display: flex;
    // A little above the middle of the text beside it, like a footnote mark.
    position: relative;
    top: -0.25rem;
    // A small icon with enough room for a finger, which does not make the line of text higher.
    margin-block: -0.3rem;
    padding: 0.3rem;
    border: none;
    border-radius: var(--radius-full);
    background: none;
    color: var(--color-on-surface-muted);
    font-size: 0.9375rem;
    cursor: pointer;

    // The subtitle beside it is smaller on a tablet.
    @media (min-width: bp.$mobile) and (max-width: bp.$tablet - 0.02px) {
      margin-block: -0.4rem;
      padding: 0.4rem;
      font-size: 0.75rem;
    }

    &:hover,
    &[aria-expanded='true'] {
      color: var(--color-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__panel {
    position: absolute;
    top: calc(100% + var(--space-xs));
    left: 0;
    // Above the cards, below the bars of the layout.
    z-index: 4;
    width: 24rem;
    // As wide as the content of the page at most, also with enlarged text.
    max-width: calc(100vw - var(--app-sidebar-width, 0px) - 2 * var(--space-lg));
    padding: var(--space-md);
    border: 1px solid var(--color-outline-subtle);
    border-radius: var(--radius-lg);
    background: var(--color-surface-lowest);
    box-shadow: var(--shadow-card);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;

    @media (max-width: bp.$mobile - 0.02px) {
      max-width: calc(100vw - 2 * var(--space-md));
    }
  }

  &__title {
    margin: 0 0 var(--space-sm);
    font-weight: 700;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    margin: 0 0 var(--space-sm);
  }

  &__term {
    font-weight: 600;
  }

  &__text {
    margin: 0;
    color: var(--color-on-surface-variant);
  }
}
</style>
