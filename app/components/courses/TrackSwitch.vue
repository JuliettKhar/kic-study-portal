<template>
  <fieldset class="track-switch">
    <legend class="track-switch__sr-only">{{ label }}</legend>
    <label v-for="track in TRACKS" :key="track" class="track-switch__option">
      <input
        v-model="selected"
        type="radio"
        class="track-switch__input"
        :name="name"
        :value="track"
      />
      <span class="track-switch__label">{{ $t(`courses.track.${track}`) }}</span>
    </label>
  </fieldset>
</template>

<script setup lang="ts">
defineProps<{
  /** Names the group for screen readers, with the course it belongs to. */
  label: string
}>()

/** `undefined` until the student chooses. */
const selected = defineModel<CourseTrack | undefined>({ required: true })

const TRACKS: CourseTrack[] = ['day', 'night']

const name = useId()
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.track-switch {
  display: inline-flex;
  flex: none;
  min-width: 0;
  margin: 0;
  padding: 2px;
  border: none;
  border-radius: var(--radius-md);
  background: var(--color-surface-highest);

  &__option {
    position: relative;
    cursor: pointer;
  }

  // Covers the option, so it keeps its native keyboard behaviour and its place on the screen.
  &__input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  &__label {
    display: block;
    padding: var(--space-xs) 0.625rem;
    border-radius: var(--radius-sm);
    color: var(--color-on-surface-variant);
    font-family: var(--font-ui);
    font-size: var(--font-size-badge);
    font-weight: 500;
    line-height: 1rem;
    white-space: nowrap;
  }

  &__input:checked + &__label {
    background: var(--color-surface-lowest);
    box-shadow: var(--shadow-chip);
    color: var(--color-primary);
    font-weight: 600;
  }

  &__input:focus-visible + &__label {
    outline: 2px solid var(--color-primary);
    outline-offset: 1px;
  }

  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  // Larger touch targets.
  @media (max-width: bp.$tablet - 0.02px) {
    &__label {
      padding: var(--space-sm) var(--space-md);
      font-size: var(--font-size-body-xs);
    }
  }
}
</style>
