<template>
  <section class="calendar-info" :aria-labelledby="titleId">
    <h2 :id="titleId" class="calendar-info__title">
      <Icon name="lucide:info" class="calendar-info__icon" aria-hidden="true" />
      {{ $t('courses.calendarInfo.title') }}
    </h2>
    <ul class="calendar-info__list">
      <li>{{ $t('courses.calendarInfo.selected') }}</li>
      <li>{{ $t('courses.calendarInfo.others') }}</li>
      <li>{{ $t('courses.calendarInfo.stored') }}</li>
      <li>{{ $t('courses.calendarInfo.untouched') }}</li>
    </ul>
  </section>
</template>

<script setup lang="ts">
const titleId = useId()
</script>

<style scoped lang="scss">
.calendar-info {
  padding: 1.25rem;
  border: 1px solid var(--color-outline-subtle);
  border-radius: var(--radius-lg);
  background: var(--color-surface-low);

  &__title {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    margin: 0;
    color: var(--color-primary);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    font-weight: 600;
    line-height: 1.25rem;
  }

  &__icon {
    flex-shrink: 0;
    font-size: 1.25rem;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    margin: 0.625rem 0 0;
    padding-left: 1.25rem;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-xs);
    line-height: 1.125rem;

    ::marker {
      color: var(--color-primary);
    }
  }
}
</style>
