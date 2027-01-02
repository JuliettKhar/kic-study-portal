<template>
  <SchedulePanel
    class="schedule-exams"
    :title="$t('schedule.exams.title')"
    icon="lucide:file-pen-line"
    icon-tone="error-strong"
    :status="status"
    :empty="exams.length === 0"
    :empty-text="$t('schedule.exams.empty')"
    :error-text="$t('schedule.exams.error')"
  >
    <ul class="schedule-exams__list">
      <li v-for="item in exams" :key="item.id" class="schedule-exams__item">
        <div class="schedule-exams__head">
          <UiBadge class="schedule-exams__date" variant="danger" shape="tag" size="sm">
            {{ formatDay(item.date) }}
          </UiBadge>
          <UiBadge variant="outline" shape="tag" size="sm">
            {{ $t('schedule.exams.planned') }}
          </UiBadge>
          <span class="schedule-exams__time">{{ item.startTime }} - {{ item.endTime }}</span>
        </div>
        <h3 class="schedule-exams__title">{{ item.title }} ({{ item.course }})</h3>
        <p v-if="item.room" class="schedule-exams__meta">
          <Icon name="lucide:map-pin" class="schedule-exams__icon" aria-hidden="true" />
          {{ item.room }}
        </p>
        <p v-if="item.format" class="schedule-exams__meta">
          {{ $t('schedule.exams.format', { format: item.format }) }}
        </p>
      </li>
    </ul>
  </SchedulePanel>
</template>

<script setup lang="ts">
defineProps<{
  exams: ScheduleExam[]
  status: ScheduleStatus
}>()

const { localeProperties } = useI18n()

const formatDay = (date: string) =>
  formatJstDate(date, localeProperties.value.language ?? 'ja-JP', {
    month: 'short',
    day: 'numeric',
  })
</script>

<style scoped lang="scss">
.schedule-exams {
  // Outranks the card's own border regardless of stylesheet order.
  &.ui-card {
    border-left: 4px solid var(--color-error-text);
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    display: flex;
    flex-direction: column;
    gap: 0.21875rem;
    padding: var(--space-md);
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--color-error-container) 30%, transparent);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;
  }

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs);
  }

  // The badge's default red is too light for small text on this tint (#68).
  &__head &__date {
    color: var(--color-error-text);
  }

  &__time {
    margin-left: auto;
    color: var(--color-on-surface-variant);
  }

  &__title {
    margin: 0;
    font-size: inherit;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    margin: 0;
    color: var(--color-on-surface-variant);
  }

  &__icon {
    flex-shrink: 0;
    font-size: var(--font-size-body-xs);
  }
}
</style>
