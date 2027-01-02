<template>
  <div class="schedule">
    <header class="schedule__header">
      <div class="schedule__titles">
        <p class="schedule__month">{{ monthLabel }}</p>
        <h1 class="schedule__heading">
          {{ $t('schedule.title') }}
          <span v-if="locale === 'ja'" class="schedule__heading-en" lang="en">
            {{ $t('schedule.title', {}, { locale: 'en' }) }}
          </span>
        </h1>
        <div class="schedule__about">
          <p class="schedule__subtitle">{{ $t('schedule.subtitle', { month: monthLabel }) }}</p>
          <ScheduleHelp />
        </div>
      </div>
      <div class="schedule__actions">
        <!-- On desktop the button is in the calendar. -->
        <UiButton
          v-if="calendarUrl"
          class="schedule__google"
          :href="calendarUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          <template #icon>
            <Icon name="lucide:plus" aria-hidden="true" />
          </template>
          {{ $t('schedule.calendar.addToGoogle') }}
        </UiButton>
        <NuxtLink
          class="schedule__settings"
          to="/settings/courses"
          :aria-label="$t('common.myCourses')"
          :title="$t('common.myCourses')"
        >
          <Icon name="lucide:settings" aria-hidden="true" />
        </NuxtLink>
      </div>
    </header>

    <div class="schedule__grid">
      <!-- Both are rendered and CSS shows one, so the server needs no screen width. -->
      <ScheduleWeekStrip
        class="schedule__week"
        :selected="selected"
        :today="today"
        :days="weekDays"
        :status="weekStatus"
        :error-text="getErrorText(weekErrorCode)"
        @update:selected="selectWeekDay"
      >
        <template v-if="notice" #notice>
          <ScheduleNotice :notice="notice" />
        </template>
      </ScheduleWeekStrip>
      <ScheduleMonthCalendar
        v-model:month="month"
        v-model:selected="selected"
        class="schedule__calendar"
        :today="today"
        :days="days"
        :status="visible.status.value"
        :error-text="getErrorText(visible.errorCode.value)"
        :calendar-url="calendarUrl"
      >
        <template v-if="notice" #notice>
          <ScheduleNotice :notice="notice" />
        </template>
      </ScheduleMonthCalendar>
      <!-- Below the calendar on desktop, the last card on narrower screens. Like the calendars,
           both are rendered and CSS shows one. -->
      <ScheduleExport
        class="schedule__export schedule__export--desktop"
        :status="exportStatus"
        @download="downloadSchedule"
      />

      <div class="schedule__panels">
        <ScheduleDayClassesPanel
          :date="selected"
          :is-today="selected === today"
          :classes="selectedClasses"
          :term="selectedTerm"
          :status="chosen.status.value"
          :error-text="getErrorText(chosen.errorCode.value)"
        />
        <ScheduleDeadlinesPanel
          :deadlines="deadlines"
          :today="today"
          :status="deadlinesStatus"
          :error-code="deadlinesErrorCode"
          :incomplete="deadlinesIncomplete"
          @retry="retryDeadlines"
        />
        <!-- Exams arrive with the course catalog (#58). -->
        <ScheduleExamsPanel :exams="[]" status="planned" />
        <ScheduleExport
          class="schedule__export schedule__export--narrow"
          :status="exportStatus"
          @download="downloadSchedule"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth',
})

const { t, locale, localeProperties } = useI18n()
useAccountCheck()

// Public view of the shared KIC calendar, where the student copies their classes from.
const { classCalendarId } = useRuntimeConfig().public
const calendarUrl = classCalendarId
  ? `https://calendar.google.com/calendar/u/0/embed?src=${encodeURIComponent(classCalendarId)}&ctz=Asia/Tokyo`
  : undefined

// Shared with the client, so hydration around midnight does not see another day.
const today = useState('schedule-today', () => getJstToday())
onUnmounted(() => clearNuxtState('schedule-today'))

const selected = ref(today.value)
const month = ref(toMonth(today.value))

const cache = createScheduleCache()
const visible = useSchedule(month, cache)
// The selected day keeps its classes while the calendar shows another month.
const chosen = useSchedule(() => toMonth(selected.value), cache)

// A source of its own: a failing calendar does not hide the deadlines, and the other way round.
const {
  deadlines,
  today: liveToday,
  status: deadlinesStatus,
  errorCode: deadlinesErrorCode,
  incomplete: deadlinesIncomplete,
  retry: retryDeadlines,
} = useDeadlines()
// Midnight in an open tab moves the whole page, so the panel and the calendar name the same day.
watch(liveToday, (date) => (today.value = date))

const days = computed(() =>
  summarizeDays({
    classes: visible.classes.value,
    dayEvents: visible.dayEvents.value,
    deadlines: deadlines.value,
    exams: [],
  }),
)

// The mobile week can reach into another month. Wider screens do not show it, so they do not load it.
const isMobile = ref(false)
onMounted(() => {
  // `$mobile` in tokens/_breakpoints.scss.
  const query = window.matchMedia('(max-width: 767.98px)')
  const update = () => (isMobile.value = query.matches)
  update()
  query.addEventListener('change', update)
  onBeforeUnmount(() => query.removeEventListener('change', update))
})
// The strip has no month of its own, so the month line must not stay on another one.
watch(isMobile, (mobile) => {
  if (mobile) month.value = toMonth(selected.value)
})
const weekEdgeMonth = computed(() =>
  isMobile.value ? getOtherWeekMonth(selected.value) : toMonth(selected.value),
)
const weekEdge = useSchedule(weekEdgeMonth, cache)

const weekDays = computed(
  () =>
    new Map(
      [
        { source: chosen, sourceMonth: toMonth(selected.value) },
        { source: weekEdge, sourceMonth: weekEdgeMonth.value },
      ].flatMap(({ source, sourceMonth }) => [
        ...summarizeDays({
          classes: source.classes.value,
          dayEvents: source.dayEvents.value,
          // Only its own month, or these days would replace the ones of the other month.
          deadlines: deadlines.value.filter(({ date }) => toMonth(date) === sourceMonth),
          exams: [],
        }),
      ]),
    ),
)
const weekStatus = computed((): ScheduleStatus => {
  const statuses = [chosen.status.value, weekEdge.status.value]
  return (
    statuses.find((status) => status === 'error') ??
    statuses.find((status) => status === 'loading') ??
    'ready'
  )
})
const weekErrorCode = computed(() => chosen.errorCode.value ?? weekEdge.errorCode.value)

/** The strip has no month of its own: the heading and the notice follow the selected day. */
function selectWeekDay(date: string) {
  selected.value = date
  month.value = toMonth(date)
}

const selectedClasses = computed(() =>
  chosen.classes.value.filter((item) => item.date === selected.value),
)

/** Not known between two terms, or when the shared calendar could not be read. */
const selectedTerm = computed(() => findTerm(chosen.terms.value, selected.value))

const { status: downloadStatus, download: downloadSchedule } = useScheduleExport()
/** Without selected courses a download cannot work, so the hint is there before the first click. */
const exportStatus = computed(() =>
  visible.hasSelectedCourses.value === false ? 'noCourses' : downloadStatus.value,
)

const notice = computed(() => {
  if (visible.errorCode.value === GoogleErrorCode.ScopeMissing) return 'grantAccess'
  if (visible.status.value !== 'ready') return null
  if (visible.incomplete.value) return 'incomplete'
  if (visible.classes.value.length > 0) return null
  return visible.hasSelectedCourses.value ? 'noClasses' : 'noCourses'
})

function getErrorText(code: string | undefined): string {
  switch (code) {
    case GoogleErrorCode.ScopeMissing:
      return t('schedule.errors.scopeMissing')
    case GoogleErrorCode.RateLimited:
      return t('schedule.errors.rateLimited')
    case GoogleErrorCode.Forbidden:
      return t('schedule.errors.forbidden')
    default:
      return t('schedule.errors.unavailable')
  }
}

const monthLabel = computed(() =>
  formatJstDate(`${month.value}-01`, localeProperties.value.language ?? 'ja-JP', {
    year: 'numeric',
    month: 'long',
  }),
)

useHead({ title: () => `${t('schedule.title')} | ${t('common.brandTitle')}` })
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.schedule {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);

  &__header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-md);
  }

  &__actions {
    display: flex;
    flex: none;
    // At the right end also on a line of its own (English on a phone).
    margin-left: auto;
    align-items: center;
    gap: var(--space-sm);
  }

  &__settings {
    display: flex;
    padding: var(--space-sm);
    border-radius: var(--radius-lg);
    color: var(--color-on-surface-variant);
    font-size: 1.25rem;

    &:hover {
      background: var(--color-surface-container);
      color: var(--color-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__titles {
    min-width: 0;
    // The help panel lines up with it.
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  &__about {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }

  // Parts of the tablet and mobile mockups (#54).
  &__week,
  &__month,
  &__heading-en,
  & &__google,
  & &__export--narrow {
    display: none;
  }

  &__heading {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-display-lg);
    font-weight: 700;
    line-height: 3.5rem;
    letter-spacing: -0.02em;
  }

  &__subtitle {
    margin: 0;
    color: var(--color-on-surface-variant);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-lg);
    line-height: 1.75rem;
  }

  // Figma columns at 1280px: 559px and 393px.
  &__grid {
    display: grid;
    grid-template-columns: minmax(0, 1.425fr) minmax(0, 1fr);
    // The second row takes the rest, so that a long right column leaves no gap in the left one.
    grid-template-rows: auto 1fr;
    gap: var(--space-lg);
    align-items: start;
  }

  &__panels {
    grid-row: 1 / span 2;
    grid-column: 2;
    display: flex;
    flex-direction: column;
    gap: var(--space-lg);
    min-width: 0;
  }

  // Tablet (Figma 303:473).
  @media (max-width: bp.$tablet - 0.02px) {
    &__titles {
      gap: var(--space-xs);
    }

    &__heading {
      font-size: var(--font-size-headline-md);
      line-height: 2rem;
    }

    &__heading-en {
      display: inline;
      color: var(--color-primary);

      &::before {
        color: var(--color-on-surface-faint);
        font-weight: 400;
        content: '/ ';
      }
    }

    &__subtitle {
      font-size: var(--font-size-body-sm);
      line-height: 1.25rem;
    }

    & &__google {
      display: inline-flex;
      flex: none;
      border-radius: var(--radius-lg);
      font-size: var(--font-size-body-xs);
      line-height: 1rem;
    }

    &__grid {
      grid-template-rows: none;
      grid-template-columns: minmax(0, 1fr);
    }

    & &__export--desktop {
      display: none;
    }

    & &__export--narrow {
      display: block;
    }

    &__panels {
      grid-row: auto;
      grid-column: auto;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));

      > :first-child,
      > .schedule__export {
        grid-column: 1 / -1;
      }
    }
  }

  // Mobile (Figma 303:870): a week instead of the month.
  @media (max-width: bp.$mobile - 0.02px) {
    gap: var(--space-md);

    &__header {
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-sm);
    }

    // Without the subtitle the help icon stands next to the heading.
    &__titles {
      display: grid;
      grid-template-columns: auto auto;
      align-items: center;
      justify-content: start;
      gap: 0 var(--space-xs);
    }

    &__month {
      display: block;
      grid-column: 1 / -1;
      margin: 0;
      color: var(--color-on-surface-muted);
      font-family: var(--font-ui);
      font-size: var(--font-size-body-xs);
      font-weight: 600;
      line-height: 1.5rem;
    }

    &__subtitle,
    &__heading-en,
    &__calendar {
      display: none;
    }

    &__week {
      display: block;
    }

    & &__google {
      gap: var(--space-xs);
      padding: var(--space-sm) 0.75rem;
      border-color: var(--color-outline-variant);
      border-radius: var(--radius-full);
      background: var(--color-surface-lowest);
      color: var(--color-on-surface-strong);
      font-weight: 500;

      &:hover {
        background: var(--color-surface-subtle);
      }
    }

    &__panels {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-md);
    }
  }
}
</style>
