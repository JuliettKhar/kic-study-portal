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
        status="ready"
        :calendar-url="KIC_CALENDAR_URL"
      />

      <div class="schedule__panels">
        <ScheduleDayClassesPanel
          :date="selected"
          :is-today="selected === today"
          :classes="selectedClasses"
          status="ready"
        />
        <ScheduleDeadlinesPanel :deadlines="schedule.deadlines" :today="today" status="ready" />
        <ScheduleExamsPanel :exams="schedule.exams" status="ready" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth',
})

// Public view of the shared KIC calendar. The ID moves to runtime config in #53.
const KIC_CALENDAR_ID = 'kic.ac.jp_7ua3vkq97tjm0s5i37cr46bhv0@group.calendar.google.com'
const KIC_CALENDAR_URL = `https://calendar.google.com/calendar/u/0/embed?src=${encodeURIComponent(KIC_CALENDAR_ID)}&ctz=Asia/Tokyo`

const { t, localeProperties } = useI18n()

// Shared with the client, so hydration around midnight does not see another day.
const today = useState('schedule-today', () => getJstToday())
onUnmounted(() => clearNuxtState('schedule-today'))

const selected = ref(today.value)
const month = ref(toMonth(today.value))

const schedule = computed(() => createScheduleMock(today.value))
const days = computed(() => summarizeDays(schedule.value))

const selectedClasses = computed(() =>
  schedule.value.classes
    .filter((item) => item.date === selected.value)
    .sort((a, b) => a.startTime.localeCompare(b.startTime)),
)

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
