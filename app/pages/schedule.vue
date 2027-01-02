<template>
  <div class="schedule">
    <header class="schedule__header">
      <h1 class="schedule__heading">{{ $t('schedule.title') }}</h1>
      <p class="schedule__subtitle">{{ $t('schedule.subtitle', { month: monthLabel }) }}</p>
    </header>

    <div class="schedule__grid">
      <ScheduleMonthCalendar
        v-model:month="month"
        v-model:selected="selected"
        :today="today"
        :days="days"
        :status="visible.status.value"
        :error-text="getErrorText(visible.errorCode.value)"
        :calendar-url="calendarUrl"
      >
        <template v-if="notice" #notice>
          <!-- A plain link: sign-in is a server route that redirects to Google. -->
          <a v-if="notice === 'grantAccess'" class="schedule__link" href="/auth/google">
            {{ $t('schedule.notice.grantAccess') }}
          </a>
          <template v-else-if="notice === 'incomplete'">
            {{ $t('schedule.notice.incomplete') }}
          </template>
          <template v-else>
            <p class="schedule__notice">{{ $t('schedule.notice.noClasses') }}</p>
            <p class="schedule__notice">
              {{ $t('schedule.notice.chooseCourses') }}
              <NuxtLink class="schedule__link" to="/settings/courses">
                {{ $t('common.myCourses') }}
              </NuxtLink>
            </p>
          </template>
        </template>
      </ScheduleMonthCalendar>

      <div class="schedule__panels">
        <ScheduleDayClassesPanel
          :date="selected"
          :is-today="selected === today"
          :classes="selectedClasses"
          :status="chosen.status.value"
          :error-text="getErrorText(chosen.errorCode.value)"
        />
        <!-- Deadlines arrive with #18, exams with the course catalog (#58). -->
        <ScheduleDeadlinesPanel :deadlines="[]" :today="today" status="planned" />
        <ScheduleExamsPanel :exams="[]" status="planned" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ScheduleCache } from '~/composables/useSchedule'

definePageMeta({
  middleware: 'auth',
})

const { t, localeProperties } = useI18n()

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

const loadedMonths: ScheduleCache = shallowReactive(new Map())
const visible = useSchedule(month, loadedMonths)
// The selected day keeps its classes while the calendar shows another month.
const chosen = useSchedule(() => toMonth(selected.value), loadedMonths)

const days = computed(() =>
  summarizeDays({
    classes: visible.classes.value,
    dayEvents: visible.dayEvents.value,
    deadlines: [],
    exams: [],
  }),
)

const selectedClasses = computed(() =>
  chosen.classes.value.filter((item) => item.date === selected.value),
)

const notice = computed(() => {
  if (visible.errorCode.value === GoogleErrorCode.ScopeMissing) return 'grantAccess'
  if (visible.status.value !== 'ready') return null
  if (visible.incomplete.value) return 'incomplete'
  return visible.classes.value.length === 0 ? 'noClasses' : null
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
    flex-direction: column;
    gap: var(--space-sm);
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

  &__notice {
    margin: 0;

    & + & {
      margin-top: var(--space-sm);
    }
  }

  &__link {
    color: var(--color-primary);
    font-weight: 600;

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  // Figma columns at 1280px: 559px and 393px.
  &__grid {
    display: grid;
    grid-template-columns: minmax(0, 1.425fr) minmax(0, 1fr);
    gap: var(--space-lg);
    align-items: start;
  }

  &__panels {
    display: flex;
    flex-direction: column;
    gap: var(--space-lg);
    min-width: 0;
  }

  // One column keeps the page usable; the tablet and mobile design is #54.
  @media (max-width: bp.$tablet - 0.02px) {
    &__heading {
      font-size: var(--font-size-headline-md);
      line-height: 2rem;
    }

    &__subtitle {
      font-size: var(--font-size-body-sm);
      line-height: 1.25rem;
    }

    &__grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
}
</style>
