<template>
  <section class="save-bar" :aria-label="$t('courses.save.label')">
    <div class="save-bar__text">
      <p class="save-bar__status" :class="`save-bar__status--${status}`" role="status">
        <span v-if="status === 'changed'" class="save-bar__dot" aria-hidden="true" />
        <Icon v-else-if="status === 'saved'" name="lucide:check" aria-hidden="true" />
        {{ $t(`courses.save.status.${status}`) }}
      </p>
      <!-- On a phone the list with the details can be off the screen. It is announced there. -->
      <p v-if="overlapCount" class="save-bar__overlaps">
        <Icon name="lucide:triangle-alert" aria-hidden="true" />
        {{ $t('courses.overlaps.count', overlapCount) }}
      </p>
      <p class="save-bar__note">{{ $t('courses.save.note') }}</p>
    </div>

    <!-- `aria-disabled` instead of `disabled`: the pressed button keeps the focus. -->
    <div class="save-bar__actions">
      <UiButton variant="outline" :aria-disabled="!canSave" @click="canSave && emit('reset')">
        {{ $t('courses.save.reset') }}
      </UiButton>
      <UiButton class="save-bar__submit" :aria-disabled="!canSave" @click="canSave && emit('save')">
        <template #icon>
          <Icon name="lucide:check" aria-hidden="true" />
        </template>
        {{ $t('courses.save.submit') }}
      </UiButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { CourseSelectionStatus } from '~/composables/useCourseSelection'

const props = defineProps<{ status: CourseSelectionStatus; overlapCount: number }>()

const emit = defineEmits<{ save: []; reset: [] }>()

const canSave = computed(() => ['changed', 'error', 'rejected'].includes(props.status))
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.save-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  padding: var(--space-md);
  border: 1px solid var(--color-outline-subtle);
  border-radius: var(--radius-lg);
  background: var(--color-surface-lowest);
  box-shadow: var(--shadow-surface);

  &__text {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) 0.75rem;
    min-width: 0;
  }

  &__status {
    display: inline-flex;
    align-items: center;
    gap: var(--space-sm);
    margin: 0;
    color: var(--color-on-surface-variant);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-xs);
    font-weight: 600;
    line-height: 1rem;

    &--changed {
      padding: var(--space-xs) 0.75rem;
      border-radius: var(--radius-full);
      background: var(--color-tertiary-fixed);
      color: var(--color-on-surface);
    }

    &--error,
    &--rejected,
    &--otherAccount,
    &--unavailable {
      color: var(--color-error-text);
    }
  }

  &__dot {
    flex-shrink: 0;
    width: var(--space-sm);
    height: var(--space-sm);
    border-radius: var(--radius-full);
    background: var(--color-tertiary-container);
  }

  &__overlaps {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    margin: 0;
    color: var(--color-on-warning-container);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-xs);
    font-weight: 600;
    line-height: 1rem;
  }

  &__note {
    margin: 0;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;
  }

  &__actions {
    display: flex;
    flex: none;
    gap: var(--space-sm);
  }

  @media (max-width: bp.$mobile - 0.02px) {
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-sm);
    padding: 0.75rem;
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-card);

    &__note {
      font-size: var(--font-size-body-xs);
      line-height: 1rem;
    }

    // Enlarged text wraps the buttons instead of breaking their labels.
    &__actions {
      flex-wrap: wrap;
    }

    &__submit {
      flex: 1 0 auto;
    }
  }
}
</style>
