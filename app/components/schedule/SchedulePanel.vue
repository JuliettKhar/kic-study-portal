<template>
  <UiCard
    variant="glass"
    :title="title"
    :icon="icon"
    :icon-tone="iconTone"
    :aria-busy="status === 'loading'"
  >
    <template v-if="$slots.icon" #icon>
      <slot name="icon" />
    </template>
    <template v-if="$slots.actions" #actions>
      <slot name="actions" />
    </template>

    <div v-if="status === 'loading'" class="schedule-panel__loading" role="status">
      <span class="schedule-panel__sr-only">{{ $t('schedule.loading') }}</span>
      <UiSkeleton width="40%" />
      <UiSkeleton width="85%" height="1rem" />
      <UiSkeleton width="60%" />
    </div>
    <div v-else-if="status === 'error'" class="schedule-panel__error">
      <p class="schedule-panel__message schedule-panel__message--error" role="alert">
        {{ errorText }}
      </p>
      <slot name="errorAction" />
    </div>
    <p v-else-if="status === 'planned'" class="schedule-panel__message">
      {{ $t('common.comingSoon') }}
    </p>
    <p v-else-if="empty" class="schedule-panel__message">{{ emptyText }}</p>
    <slot v-else />

    <div v-if="$slots.footer" class="schedule-panel__footer">
      <slot name="footer" />
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import type { UiCardIconTone } from '~/components/ui/UiCard.vue'

withDefaults(
  defineProps<{
    title: string
    icon?: string
    iconTone?: UiCardIconTone
    status: ScheduleStatus
    empty: boolean
    emptyText: string
    errorText: string
  }>(),
  {
    icon: undefined,
    iconTone: 'primary',
  },
)
</script>

<style scoped lang="scss">
.schedule-panel {
  &__loading {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  &__error {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-md);
  }

  &__footer {
    margin-top: var(--space-md);
    padding-top: var(--space-md);
    border-top: 1px solid var(--color-surface-highest);
  }

  &__message {
    margin: 0;
    color: var(--color-on-surface-muted);
    font-size: var(--font-size-body-sm);

    &--error {
      color: var(--color-error-text);
    }
  }

  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
