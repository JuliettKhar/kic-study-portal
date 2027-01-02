<template>
  <ul class="calendar-legend">
    <li v-for="item in LEGEND" :key="item.mark" class="calendar-legend__item">
      <ScheduleCalendarMarks
        class="calendar-legend__mark"
        :marks="[item.mark]"
        aria-hidden="true"
      />
      {{ $t(item.labelKey) }}
    </li>
  </ul>
</template>

<script setup lang="ts">
const LEGEND = [
  { mark: 'class', labelKey: 'schedule.calendar.legend.class' },
  { mark: 'deadline', labelKey: 'schedule.calendar.legend.deadline' },
  { mark: 'exam', labelKey: 'schedule.calendar.legend.exam' },
] as const
</script>

<style scoped lang="scss">
.calendar-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs) var(--space-md);
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-ui);
  font-size: var(--font-size-body-sm);
  line-height: 1.25rem;

  &__item {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }

  // The legend shows the dots larger than the calendar.
  &__mark :deep(.calendar-marks__dot) {
    width: var(--space-sm);
    height: var(--space-sm);
  }
}
</style>
