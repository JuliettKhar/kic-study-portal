<template>
  <UiCard class="month-calendar" variant="glass" :aria-labelledby="titleId">
    <div class="month-calendar__header">
      <h2 :id="titleId" class="month-calendar__title" aria-live="polite">{{ monthLabel }}</h2>

      <div class="month-calendar__controls">
        <button
          type="button"
          class="month-calendar__arrow"
          :aria-label="$t('schedule.calendar.previousMonth')"
          @click="shiftMonth(-1)"
        >
          <Icon name="lucide:chevron-left" aria-hidden="true" />
        </button>
        <button type="button" class="month-calendar__today" @click="goToToday">
          {{ $t('schedule.calendar.today') }}
        </button>
        <button
          type="button"
          class="month-calendar__arrow"
          :aria-label="$t('schedule.calendar.nextMonth')"
          @click="shiftMonth(1)"
        >
          <Icon name="lucide:chevron-right" aria-hidden="true" />
        </button>

        <UiButton
          v-if="calendarUrl"
          class="month-calendar__google"
          :href="calendarUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          <template #icon>
            <Icon name="lucide:calendar-days" aria-hidden="true" />
          </template>
          {{ $t('schedule.calendar.addToGoogle') }}
        </UiButton>
      </div>
    </div>

    <table
      ref="grid"
      class="month-calendar__grid"
      role="grid"
      :aria-labelledby="titleId"
      :aria-busy="status === 'loading'"
      @keydown="onKeydown"
    >
      <thead>
        <tr>
          <th
            v-for="weekday in weekdays"
            :key="weekday.long"
            scope="col"
            class="month-calendar__weekday"
            :abbr="weekday.long"
          >
            {{ weekday.short }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="week in weeks" :key="week[0]?.date">
          <td v-for="day in week" :key="day.date" class="month-calendar__cell">
            <button
              v-if="day.inMonth"
              type="button"
              class="month-calendar__day"
              :class="{
                'month-calendar__day--weekend': day.isWeekend,
                'month-calendar__day--labelled': day.summary?.labels.length,
                'month-calendar__day--today': day.date === today,
                'month-calendar__day--selected': day.date === selected,
              }"
              :data-date="day.date"
              :tabindex="day.date === tabStop ? 0 : -1"
              :aria-label="dayLabel(day.date, status, day.summary)"
              :aria-pressed="day.date === selected"
              :aria-current="day.date === today ? 'date' : undefined"
              @click="selectDay(day.date)"
            >
              <span class="month-calendar__number">{{ day.number }}</span>
              <UiSkeleton
                v-if="status === 'loading' && !day.marks.length"
                width="60%"
                height="0.375rem"
              />
              <ScheduleCalendarMarks
                v-if="day.marks.length"
                :marks="day.marks"
                :inverted="day.date === selected"
              />
              <span v-if="day.summary?.labels.length" class="month-calendar__label">
                {{ day.summary.labels.join(', ') }}
              </span>
            </button>
            <!-- Days of the adjacent months only fill the week. -->
            <span v-else class="month-calendar__outside" aria-hidden="true">{{ day.number }}</span>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- The cells cut long names off, and several events share one line there. -->
    <p v-if="selectedLabels" class="month-calendar__labels">{{ selectedLabels }}</p>
    <p
      v-if="status === 'error'"
      class="month-calendar__message month-calendar__message--error"
      role="alert"
    >
      {{ errorText }}
    </p>
    <p v-else-if="status === 'loading'" class="month-calendar__sr-only" role="status">
      {{ $t('schedule.loading') }}
    </p>
    <div v-if="$slots.notice" class="month-calendar__message">
      <slot name="notice" />
    </div>

    <ScheduleCalendarLegend class="month-calendar__legend" />
  </UiCard>
</template>

<script setup lang="ts">
interface CalendarDay {
  date: string
  number: number
  inMonth: boolean
  isWeekend: boolean
  summary?: CalendarDaySummary
  marks: CalendarMark[]
}

const props = defineProps<{
  /** Current JST day, `YYYY-MM-DD`. */
  today: string
  days: Map<string, CalendarDaySummary>
  status: ScheduleStatus
  /** Shown when `status` is `error`. */
  errorText: string
  /** Public view of the KIC calendar; the button is hidden without it. */
  calendarUrl?: string
}>()

/** Visible month, `YYYY-MM`. */
const month = defineModel<string>('month', { required: true })
/** Selected day, `YYYY-MM-DD`. */
const selected = defineModel<string>('selected', { required: true })

const { localeProperties } = useI18n()
const language = computed(() => localeProperties.value.language ?? 'ja-JP')
const dayLabel = useDayLabel()

const titleId = useId()
const grid = useTemplateRef<HTMLTableElement>('grid')

const monthLabel = computed(() =>
  formatJstDate(`${month.value}-01`, language.value, { year: 'numeric', month: 'long' }),
)

const weeks = computed(() =>
  getMonthWeeks(month.value).map((week) =>
    week.map((date): CalendarDay => {
      const summary = getTrustedSummary(props.days.get(date), props.status)
      const weekday = getWeekday(date)

      return {
        date,
        number: Number(date.slice(8)),
        inMonth: toMonth(date) === month.value,
        isWeekend: weekday === 0 || weekday === 6,
        summary,
        marks: getMarks(summary),
      }
    }),
  ),
)

const weekdays = computed(() =>
  (weeks.value[0] ?? []).map(({ date }) => ({
    short: formatJstDate(date, language.value, { weekday: 'short' }),
    long: formatJstDate(date, language.value, { weekday: 'long' }),
  })),
)

/** Only while the selected day is in the visible month. */
const selectedLabels = computed(() =>
  weeks.value
    .flat()
    .find(({ date, inMonth }) => inMonth && date === selected.value)
    ?.summary?.labels.join(', '),
)

/** The single day reachable with Tab; arrow keys move between the others. */
const focused = ref(selected.value)
watch(selected, (date) => (focused.value = date))

const tabStop = computed(
  () =>
    [focused.value, selected.value, props.today].find((date) => toMonth(date) === month.value) ??
    `${month.value}-01`,
)

function shiftMonth(amount: number) {
  month.value = toMonth(addMonths(`${month.value}-01`, amount))
}

function goToToday() {
  month.value = toMonth(props.today)
  selectDay(props.today)
}

function selectDay(date: string) {
  focused.value = date
  selected.value = date
}

function getKeyTarget(key: string, date: string): string | null {
  switch (key) {
    case 'ArrowLeft':
      return addDays(date, -1)
    case 'ArrowRight':
      return addDays(date, 1)
    case 'ArrowUp':
      return addDays(date, -7)
    case 'ArrowDown':
      return addDays(date, 7)
    case 'Home':
      return addDays(date, -getWeekday(date))
    case 'End':
      return addDays(date, 6 - getWeekday(date))
    case 'PageUp':
      return addMonths(date, -1)
    case 'PageDown':
      return addMonths(date, 1)
    default:
      return null
  }
}

async function onKeydown(event: KeyboardEvent) {
  // Leave browser shortcuts such as Alt+Left alone.
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return

  const target = getKeyTarget(event.key, tabStop.value)
  if (!target) return

  event.preventDefault()
  focused.value = target
  month.value = toMonth(target)

  await nextTick()
  grid.value?.querySelector<HTMLElement>(`[data-date="${target}"]`)?.focus()
}
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.month-calendar {
  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
  }

  &__title {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-headline-sm);
    font-weight: 600;
    line-height: 1.75rem;
  }

  &__controls {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }

  &__arrow {
    display: inline-flex;
    padding: var(--space-xs);
    border: none;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-on-surface);
    font-size: 1.25rem;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-low);
    }
  }

  // `& &__x` outranks UiButton's own rules regardless of stylesheet order.
  & &__google {
    margin-left: var(--space-xs);
    padding: 0.625rem var(--space-md);
    gap: var(--space-xs);
    background: var(--color-surface-low);
    color: var(--color-on-surface);
    font-size: var(--font-size-label-caps);
    font-weight: 700;
    line-height: 1rem;
    letter-spacing: 0.05em;

    &:hover {
      background: var(--color-surface-container);
    }
  }

  &__grid {
    margin-top: var(--space-md);
    // Figma's 4px gaps between cells, without an outer gap.
    border-collapse: separate;
    border-spacing: var(--space-xs);
    margin-inline: calc(-1 * var(--space-xs));
    width: calc(100% + 2 * var(--space-xs));
    table-layout: fixed;
  }

  &__weekday {
    padding: var(--space-xs) 0;
    color: var(--color-on-surface-variant);
    font-family: var(--font-ui);
    font-size: var(--font-size-label-caps);
    font-weight: 700;
    line-height: 1rem;
    letter-spacing: 0.05em;
  }

  &__cell {
    // Lets the day button fill the cell height.
    height: 1px;
    padding: 0;
    vertical-align: top;
  }

  &__day,
  &__outside {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    height: 100%;
    min-height: 2.9375rem;
    padding: var(--space-sm) var(--space-xs);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    font-weight: 500;
    line-height: 1.25rem;
  }

  &__outside {
    color: var(--color-outline-variant);
  }

  &__day {
    gap: 0.25rem;
    border: none;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-on-surface);
    cursor: pointer;

    &:hover {
      background: var(--color-surface-low);
    }

    &--weekend,
    &--labelled {
      color: var(--color-error-text);
    }

    &--labelled {
      background: color-mix(in srgb, var(--color-error-text) 5%, transparent);
    }

    &--today {
      box-shadow: inset 0 0 0 1px var(--color-primary);
      font-weight: 700;
    }

    &--selected,
    &--selected:hover {
      background: var(--color-primary-container);
      box-shadow:
        0 0 0 2px var(--color-surface),
        0 0 0 4px var(--color-primary-container);
      color: var(--color-on-primary);
      font-weight: 700;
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
    outline-offset: 4px;
  }

  &__label {
    max-width: 100%;
    overflow: hidden;
    // Figma size; the full text is in the button's accessible name.
    font-size: 0.5rem;
    line-height: 0.625rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__labels {
    margin: var(--space-sm) 0 0;
    color: var(--color-error-text);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;
    overflow-wrap: anywhere;
  }

  &__message {
    margin: var(--space-sm) 0 0;
    color: var(--color-on-surface-muted);
    font-size: var(--font-size-body-sm);

    &--error {
      color: var(--color-error-text);
    }
  }

  // The skeleton in the cells is silent, so the state is still announced.
  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  // Doubled to outrank the legend's own rules regardless of stylesheet order.
  & &__legend {
    margin-top: var(--space-md);
    padding-top: var(--space-md);
    border-top: 1px solid var(--color-surface-highest);
  }

  // In the tablet and mobile header of the page instead (#54).
  & &__google {
    @media (max-width: bp.$tablet - 0.02px) {
      display: none;
    }
  }

  &__today {
    display: none;
  }

  // Tablet mockup: the legend and the navigation share the header row, and the rows are lower.
  // Mobile shows the week strip instead, so this must not touch `display` there.
  @media (min-width: bp.$mobile) and (max-width: bp.$tablet - 0.02px) {
    &.month-calendar {
      display: grid;
      grid-template-columns: 1fr auto auto;
      align-items: center;
      column-gap: var(--space-md);

      > * {
        grid-column: 1 / -1;
      }
    }

    &__header {
      display: contents;
    }

    &__title,
    &__controls,
    &.month-calendar > &__legend {
      grid-row: 1;
    }

    &__title {
      grid-column: 1;
    }

    &.month-calendar > &__legend {
      grid-column: 2;
      margin: 0;
      padding: 0;
      border: none;
      font-size: var(--font-size-body-xs);
    }

    &__controls {
      grid-column: 3;
      border-radius: var(--radius-lg);
      background: var(--color-surface-low);
    }

    &__today {
      display: block;
      padding: var(--space-xs) var(--space-sm);
      border: none;
      border-radius: var(--radius-md);
      background: none;
      color: var(--color-on-surface-strong);
      font-family: var(--font-ui);
      font-size: var(--font-size-body-xs);
      font-weight: 600;
      cursor: pointer;

      &:hover {
        background: var(--color-surface-container);
      }

      &:focus-visible {
        outline: 2px solid var(--color-primary);
        outline-offset: 2px;
      }
    }

    &__day,
    &__outside {
      min-height: 2.5rem;
      padding-block: var(--space-xs);
    }
  }
}
</style>
