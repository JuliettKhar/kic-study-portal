<template>
  <UiCard class="week-strip" variant="glass" :aria-labelledby="titleId">
    <div class="week-strip__header">
      <div class="week-strip__nav">
        <button
          type="button"
          class="week-strip__arrow"
          :aria-label="$t('schedule.calendar.previousWeek')"
          @click="selected = addDays(selected, -7)"
        >
          <Icon name="lucide:chevron-left" aria-hidden="true" />
        </button>
        <h2 :id="titleId" class="week-strip__title" aria-live="polite">{{ weekLabel }}</h2>
        <button
          type="button"
          class="week-strip__arrow"
          :aria-label="$t('schedule.calendar.nextWeek')"
          @click="selected = addDays(selected, 7)"
        >
          <Icon name="lucide:chevron-right" aria-hidden="true" />
        </button>
      </div>

      <ScheduleCalendarLegend class="week-strip__legend" />
    </div>

    <ul class="week-strip__days" :aria-busy="status === 'loading'">
      <li v-for="day in week" :key="day.date" class="week-strip__cell">
        <button
          type="button"
          class="week-strip__day"
          :class="{
            'week-strip__day--weekend': day.isWeekend,
            'week-strip__day--today': day.date === today,
            'week-strip__day--selected': day.date === selected,
          }"
          :aria-label="dayLabel(day.date, status, day.summary)"
          :aria-pressed="day.date === selected"
          :aria-current="day.date === today ? 'date' : undefined"
          @click="selected = day.date"
        >
          <span class="week-strip__weekday">{{ day.weekday }}</span>
          <span class="week-strip__number">{{ Number(day.date.slice(8)) }}</span>
          <UiSkeleton v-if="status === 'loading'" width="60%" height="0.375rem" />
          <ScheduleCalendarMarks
            v-else
            class="week-strip__marks"
            :marks="day.marks"
            :inverted="day.date === selected"
          />
        </button>
      </li>
    </ul>

    <!-- The month grid names the events inside the cells; here there is no room for them. -->
    <p v-if="selectedLabels" class="week-strip__labels">{{ selectedLabels }}</p>
    <p
      v-if="status === 'error'"
      class="week-strip__message week-strip__message--error"
      role="alert"
    >
      {{ errorText }}
    </p>
    <p v-else-if="status === 'loading'" class="week-strip__sr-only" role="status">
      {{ $t('schedule.loading') }}
    </p>
    <div v-if="$slots.notice" class="week-strip__message">
      <slot name="notice" />
    </div>
  </UiCard>
</template>

<script setup lang="ts">
const props = defineProps<{
  /** Current JST day, `YYYY-MM-DD`. */
  today: string
  /** Covers at least the week of the selected day. */
  days: Map<string, CalendarDaySummary>
  status: ScheduleStatus
  /** Shown when `status` is `error`. */
  errorText: string
}>()

/** Selected day, `YYYY-MM-DD`; the strip always shows its week. */
const selected = defineModel<string>('selected', { required: true })

const { localeProperties } = useI18n()
const language = computed(() => localeProperties.value.language ?? 'ja-JP')
const dayLabel = useDayLabel()
const titleId = useId()

const dates = computed(() => getWeekDays(selected.value))

const week = computed(() =>
  dates.value
    .map((date) => {
      // Marks are not trusted while the source is loading or failed.
      const summary = props.status === 'ready' ? props.days.get(date) : undefined
      const weekday = getWeekday(date)
      return {
        date,
        summary,
        marks: getMarks(summary),
        weekday: formatJstDate(date, language.value, { weekday: 'short' }),
        isSunday: weekday === 0,
        isWeekend: weekday === 0 || weekday === 6,
      }
    })
    // Sunday has no classes, so it is there only when there is something to see.
    .filter(
      ({ date, summary, isSunday }) =>
        !isSunday || summary || date === selected.value || date === props.today,
    ),
)

// Not `formatRange()`: Node and the browser put different spaces into it, which breaks hydration.
const weekLabel = computed(() =>
  [dates.value[0]!, dates.value[6]!]
    .map((date) => formatJstDate(date, language.value, { month: 'short', day: 'numeric' }))
    .join(' – '),
)

const selectedLabels = computed(() =>
  week.value.find(({ date }) => date === selected.value)?.summary?.labels.join(', '),
)
</script>

<style scoped lang="scss">
.week-strip {
  // `&.week-strip` outranks UiCard's own padding.
  &.week-strip {
    padding: 0.8125rem;
  }

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs);
  }

  // Keeps the arrows on both sides of the week when enlarged text wraps.
  &__nav {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    min-width: 0;
  }

  &__title {
    margin: 0;
    color: var(--color-on-surface-strong);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-xs);
    font-weight: 700;
    line-height: 1rem;
  }

  &__arrow {
    display: inline-flex;
    flex: none;
    // 32px, so it can be hit with a finger.
    padding: 0.4375rem;
    border: none;
    border-radius: var(--radius-lg);
    background: none;
    color: var(--color-on-surface-variant);
    font-size: 1.125rem;
    cursor: pointer;
  }

  // Doubled to outrank the legend's own rules regardless of stylesheet order.
  & &__legend {
    gap: var(--space-xs) var(--space-sm);
    margin-left: auto;
    color: var(--color-on-surface-muted);
    font-size: 0.625rem;
    line-height: 1rem;
  }

  & &__legend :deep(.calendar-marks__dot) {
    width: 0.375rem;
    height: 0.375rem;
  }

  &__days {
    display: flex;
    gap: var(--space-xs);
    margin: var(--space-sm) 0 0;
    padding: 0;
    list-style: none;
  }

  &__cell {
    flex: 1 1 0;
    min-width: 0;
  }

  &__day {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-height: 3.5rem;
    padding: var(--space-xs) 0;
    border: none;
    border-radius: var(--radius-xl);
    background: none;
    color: var(--color-on-surface-strong);
    font-family: var(--font-ui);
    cursor: pointer;

    &--weekend {
      color: var(--color-error-text);
    }

    &--today {
      box-shadow: inset 0 0 0 1px var(--color-primary);
    }

    &--selected {
      background: var(--color-primary-container);
      box-shadow:
        0 0 0 1px var(--color-surface),
        0 0 0 2px var(--color-primary-container);
      color: var(--color-on-primary);
    }
  }

  &__day:focus-visible,
  &__arrow:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  // Outside the selection ring, so focus stays visible on the selected day.
  &__day--selected:focus-visible {
    outline-color: var(--color-on-surface);
    outline-offset: 3px;
  }

  &__weekday {
    font-size: var(--font-size-badge);
    line-height: 1rem;
  }

  &__number {
    font-size: var(--font-size-body-sm);
    font-weight: 600;
    line-height: 1.25rem;
  }

  &__marks {
    margin-top: var(--space-xs);
  }

  &__labels,
  &__message {
    margin: var(--space-sm) 0 0;
    color: var(--color-on-surface-muted);
    font-size: var(--font-size-body-sm);

    &--error {
      color: var(--color-error-text);
    }
  }

  &__labels {
    color: var(--color-error-text);
    font-size: var(--font-size-body-xs);
  }

  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
