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
              :aria-label="dayLabel(day)"
              :aria-pressed="day.date === selected"
              :aria-current="day.date === today ? 'date' : undefined"
              @click="selectDay(day.date)"
            >
              <span class="month-calendar__number">{{ day.number }}</span>
              <UiSkeleton v-if="status === 'loading'" width="60%" height="0.375rem" />
              <span v-if="day.dots.length" class="month-calendar__dots">
                <span
                  v-for="dot in day.dots"
                  :key="dot"
                  class="month-calendar__dot"
                  :class="`month-calendar__dot--${dot}`"
                />
              </span>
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

    <ul class="month-calendar__legend">
      <li v-for="item in LEGEND" :key="item.kind" class="month-calendar__legend-item">
        <span
          class="month-calendar__legend-dot"
          :class="`month-calendar__dot--${item.kind}`"
          aria-hidden="true"
        />
        {{ $t(item.labelKey) }}
      </li>
    </ul>
  </UiCard>
</template>

<script setup lang="ts">
type DotKind = 'class' | 'deadline' | 'exam'

interface CalendarDay {
  date: string
  number: number
  inMonth: boolean
  isWeekend: boolean
  summary?: CalendarDaySummary
  dots: DotKind[]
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

const LEGEND = [
  { kind: 'class', labelKey: 'schedule.calendar.legend.class' },
  { kind: 'deadline', labelKey: 'schedule.calendar.legend.deadline' },
  { kind: 'exam', labelKey: 'schedule.calendar.legend.exam' },
] as const

const { t, localeProperties } = useI18n()
const language = computed(() => localeProperties.value.language ?? 'ja-JP')

const titleId = useId()
const grid = useTemplateRef<HTMLTableElement>('grid')

const monthLabel = computed(() =>
  formatJstDate(`${month.value}-01`, language.value, { year: 'numeric', month: 'long' }),
)

const weeks = computed(() =>
  getMonthWeeks(month.value).map((week) =>
    week.map((date): CalendarDay => {
      // Marks are not trusted while the source is loading or failed.
      const summary = props.status === 'ready' ? props.days.get(date) : undefined
      const weekday = getWeekday(date)

      return {
        date,
        number: Number(date.slice(8)),
        inMonth: toMonth(date) === month.value,
        isWeekend: weekday === 0 || weekday === 6,
        summary,
        dots: getDots(summary),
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

/** The single day reachable with Tab; arrow keys move between the others. */
const focused = ref(selected.value)
watch(selected, (date) => (focused.value = date))

const tabStop = computed(
  () =>
    [focused.value, selected.value, props.today].find((date) => toMonth(date) === month.value) ??
    `${month.value}-01`,
)

function getDots(summary?: CalendarDaySummary): DotKind[] {
  const dots: DotKind[] = []
  if (summary?.classes) dots.push('class')
  if (summary?.deadlines) dots.push('deadline')
  if (summary?.exams) dots.push('exam')
  return dots
}

function dayLabel({ date, summary }: CalendarDay): string {
  const day = formatJstDate(date, language.value, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  const labels = summary?.labels ?? []
  const count = summary
    ? summary.classes + summary.deadlines + summary.exams + summary.labels.length
    : 0

  // Without data the count would be wrong, not zero.
  const parts = props.status === 'ready' ? [day, t('schedule.calendar.events', count)] : [day]
  return [...parts, ...labels].join(', ')
}

function shiftMonth(amount: number) {
  month.value = toMonth(addMonths(`${month.value}-01`, amount))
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

  &__dots {
    display: flex;
    gap: 2px;
  }

  &__dot {
    width: 0.375rem;
    height: 0.375rem;
    border-radius: var(--radius-full);
  }

  &__dot--class {
    background: var(--color-primary);
  }

  &__dot--deadline {
    background: var(--color-warning);
  }

  &__dot--exam {
    background: var(--color-error-text);
  }

  &__day--selected &__dot--class {
    background: var(--color-on-primary);
  }

  &__day--selected &__dot--deadline {
    background: var(--color-tertiary-fixed);
  }

  // A ring tells the exam from the similar light assignment dot on the blue background.
  &__day--selected &__dot--exam {
    box-shadow: 0 0 0 1px var(--color-on-primary);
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

  &__legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-md);
    margin: var(--space-md) 0 0;
    padding: var(--space-md) 0 0;
    border-top: 1px solid var(--color-surface-highest);
    list-style: none;
  }

  &__legend-item {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;
  }

  &__legend-dot {
    width: var(--space-sm);
    height: var(--space-sm);
    border-radius: var(--radius-full);
  }
}
</style>
