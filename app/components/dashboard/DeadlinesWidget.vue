<template>
  <UiCard
    class="deadlines"
    :title="$t('dashboard.deadlines.title')"
    icon="lucide:triangle-alert"
    icon-tone="error"
  >
    <span class="deadlines__decoration" aria-hidden="true" />

    <article v-if="deadline" class="deadlines__item">
      <div class="deadlines__head">
        <UiBadge v-if="priority" :variant="priority.variant" shape="tag">
          {{ $t(priority.labelKey) }}
        </UiBadge>
        <span class="deadlines__due">
          {{ $t('dashboard.deadlines.due', { time: deadline.dueTime }) }}
        </span>
      </div>

      <h3 class="deadlines__title">{{ deadline.title }}</h3>
      <p class="deadlines__course">
        {{
          $t('dashboard.deadlines.courseSession', {
            course: deadline.course,
            session: deadline.session,
          })
        }}
      </p>

      <UiButton
        v-if="deadline.submitUrl"
        class="deadlines__submit"
        variant="danger-outline"
        block
        :href="deadline.submitUrl"
      >
        {{ $t('dashboard.deadlines.submit') }}
      </UiButton>
    </article>
    <p v-else class="deadlines__empty">{{ $t('dashboard.deadlines.empty') }}</p>
  </UiCard>
</template>

<script setup lang="ts">
/** Provisional levels; the final scale is decided in #18. */
export type DeadlinePriority = 'high' | 'medium' | 'low'

export interface UpcomingDeadline {
  title: string
  /** Course name, e.g. `ソフトウェア工学`. */
  course: string
  /** Session label, e.g. `第5回課題`. */
  session: string
  /** Due time, e.g. `23:59`. */
  dueTime: string
  priority: DeadlinePriority
  /** Real submission links arrive with the deadline data in #18. */
  submitUrl?: string
}

const props = defineProps<{ deadline: UpcomingDeadline | null }>()

const PRIORITY = {
  high: { labelKey: 'dashboard.deadlines.priority.high', variant: 'danger' },
  medium: { labelKey: 'dashboard.deadlines.priority.medium', variant: 'warning' },
  low: { labelKey: 'dashboard.deadlines.priority.low', variant: 'neutral' },
} as const

const priority = computed(() => (props.deadline ? PRIORITY[props.deadline.priority] : null))
</script>

<style scoped lang="scss">
.deadlines {
  position: relative;
  // Own stacking context, so the decoration's negative z-index stays above the card background.
  isolation: isolate;
  overflow: hidden;

  // Figma overlay 90:156: a 64px square offset 16px past the top-right corner, clipped by the card.
  // Painted behind the header and content (z-index -1).
  &__decoration {
    position: absolute;
    z-index: -1;
    top: -1rem;
    right: -1rem;
    width: 4rem;
    height: 4rem;
    border-radius: var(--radius-xl);
    background: color-mix(in srgb, var(--color-error) 5%, transparent);
    pointer-events: none;
  }

  &__item {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    // With the 1px border this gives Figma's 17px inset.
    padding: var(--space-md);
    border: 1px solid color-mix(in srgb, var(--color-error) 20%, transparent);
    // No radius token is 16px.
    border-radius: 1rem;
    background: color-mix(in srgb, var(--color-error) 5%, transparent);
  }

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
  }

  &__due {
    color: var(--color-error-text);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    font-weight: 500;
  }

  &__title {
    margin: 0;
    color: var(--color-on-surface);
    font-family: var(--font-content);
    font-size: var(--font-size-headline-sm);
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  &__course {
    margin: 0;
    color: var(--color-on-surface-variant);
    font-family: var(--font-content);
    font-size: var(--font-size-body-sm);
  }

  &__submit {
    // Plus the 4px gap, Figma's 12px above the button; it disappears with the button.
    margin-top: var(--space-sm);
  }

  &__empty {
    margin: 0;
    color: var(--color-on-surface-muted);
    font-family: var(--font-content);
    font-size: var(--font-size-body-sm);
  }
}
</style>
