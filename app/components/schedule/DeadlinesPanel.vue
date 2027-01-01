<template>
  <SchedulePanel
    :title="$t('schedule.deadlines.title')"
    icon="lucide:clipboard-clock"
    icon-tone="tertiary"
    :status="status"
    :empty="deadlines.length === 0"
    :empty-text="$t('schedule.deadlines.empty')"
    :error-text="$t('schedule.deadlines.error')"
  >
    <ul class="schedule-deadlines">
      <li v-for="item in deadlines" :key="item.id" class="schedule-deadlines__item">
        <UiBadge
          class="schedule-deadlines__date"
          :variant="item.date === today ? 'warning' : 'neutral'"
          shape="tag"
          size="sm"
        >
          {{ item.date === today ? $t('schedule.deadlines.today') : formatDay(item.date) }}
        </UiBadge>
        <div class="schedule-deadlines__text">
          <h3 class="schedule-deadlines__title">{{ item.title }}</h3>
          <p class="schedule-deadlines__course">{{ item.course }}</p>
        </div>
      </li>
    </ul>
  </SchedulePanel>
</template>

<script setup lang="ts">
defineProps<{
  deadlines: ScheduleDeadline[]
  /** Current JST day, `YYYY-MM-DD`. */
  today: string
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
.schedule-deadlines {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-ui);
  font-size: var(--font-size-body-sm);
  line-height: 1.25rem;

  &__item {
    display: flex;
    align-items: flex-start;
    gap: var(--space-md);

    &:not(:last-child) {
      padding-bottom: var(--space-md);
      border-bottom: 1px solid var(--color-surface-highest);
    }
  }

  &__date {
    flex-shrink: 0;
    margin-top: var(--space-xs);
  }

  &__text {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  &__title {
    margin: 0;
    font-size: inherit;
    font-weight: 500;
  }

  &__course {
    margin: 0;
    color: var(--color-on-surface-variant);
  }
}
</style>
