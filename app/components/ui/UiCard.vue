<template>
  <section
    class="ui-card"
    :class="`ui-card--${variant}`"
    :aria-labelledby="title ? titleId : undefined"
  >
    <header v-if="title || $slots.actions" class="ui-card__header">
      <h2 v-if="title" :id="titleId" class="ui-card__title">
        <!-- For an icon that differs between layouts; otherwise use the `icon` prop. -->
        <slot name="icon">
          <Icon
            v-if="icon"
            :name="icon"
            class="ui-card__icon"
            :class="`ui-card__icon--${iconTone}`"
            aria-hidden="true"
          />
        </slot>
        {{ title }}
      </h2>

      <slot name="actions" />
    </header>

    <slot />
  </section>
</template>

<script setup lang="ts">
/** Surfaces defined in docs/design/design.md: bordered content, raised, or translucent panel. */
export type UiCardVariant = 'outlined' | 'raised' | 'glass'
export type UiCardIconTone = 'primary' | 'error' | 'error-strong' | 'tertiary'

withDefaults(
  defineProps<{
    title?: string
    /** Lucide icon name, rendered before the title. */
    icon?: string
    iconTone?: UiCardIconTone
    variant?: UiCardVariant
  }>(),
  {
    title: undefined,
    icon: undefined,
    iconTone: 'primary',
    variant: 'outlined',
  },
)

const titleId = useId()
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.ui-card {
  padding: var(--space-lg);
  background: var(--color-surface-lowest);

  &--outlined {
    border: 1px solid var(--color-outline-subtle);
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-surface);
  }

  &--raised {
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-card);
  }

  &--glass {
    border: 1px solid var(--color-outline-subtle);
    // No radius token is 16px.
    border-radius: 1rem;
    background: color-mix(in srgb, var(--color-surface-lowest) 70%, transparent);
    box-shadow: var(--shadow-chip);
    backdrop-filter: blur(5px);
  }

  &__header {
    display: flex;
    align-items: center;
    // Keeps actions on the right whether or not a title is present.
    justify-content: flex-end;
    gap: var(--space-md);
    margin-bottom: var(--space-md);
    padding-bottom: var(--space-sm);
    border-bottom: 1px solid color-mix(in srgb, var(--color-outline-variant) 30%, transparent);
  }

  &--glass &__header {
    padding-bottom: 0;
    border-bottom: none;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    margin: 0;
    margin-inline-end: auto;
    font-family: var(--font-ui);
    font-size: var(--font-size-headline-sm);
    font-weight: 600;
  }

  &__icon {
    flex-shrink: 0;

    &--primary {
      color: var(--color-primary);
    }

    &--error {
      color: var(--color-error);
    }

    &--error-strong {
      color: var(--color-error-text);
    }

    &--tertiary {
      color: var(--color-tertiary-container);
    }
  }

  // A rule of the variant: see "Glass Panels" in docs/design/design.md.
  @media (min-width: bp.$tablet) {
    &--glass &__title {
      line-height: 1.75rem;
    }
  }

  @media (max-width: bp.$mobile - 0.02px) {
    &__title {
      font-family: var(--font-content);
      font-size: var(--font-size-body-sm);
      font-weight: 700;
      line-height: 1.25rem;
    }

    &__icon {
      font-size: 0.9375rem;
    }
  }

  // Enlarged text on a phone or a tablet (`rem` is the browser's text size): beside the actions the
  // title would leave the card on the left, where it cannot be scrolled to.
  @media (max-width: 18rem), (min-width: bp.$mobile) and (max-width: 40rem) {
    &--glass &__header {
      flex-wrap: wrap;
    }
  }
}
</style>
