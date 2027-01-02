<template>
  <div class="course-summary">
    <p v-if="numbers" class="course-summary__numbers">{{ numbers }}</p>
    <h3 class="course-summary__name">{{ course.name }}</h3>
    <div class="course-summary__details">
      <UiBadge v-if="term" variant="outline" size="sm">{{ term }}</UiBadge>
      <span v-if="timetables.length === 0" class="course-summary__not-set">
        {{ $t('courses.noTimetable') }}
      </span>
      <span
        v-for="item in timetables"
        :key="item.track"
        class="course-summary__timetable"
        :class="{ [`course-summary__timetable--${item.track}`]: !track }"
      >
        <Icon v-if="track" name="lucide:clock" class="course-summary__icon" aria-hidden="true" />
        <template v-else>{{ $t(`courses.trackShort.${item.track}`) }}</template>
        {{ item.text }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Course } from '#shared/utils/courses'

const props = defineProps<{
  course: Course
  /** Shows the timetable of this track only; without it, of every track the course has. */
  track?: CourseTrack | null
}>()

const { t } = useI18n()
const { formatTerm, formatWeekdays, formatPeriods } = useCourseText()

const numbers = computed(() =>
  [
    props.course.syllabusNumber &&
      t('courses.syllabusNumber', { number: props.course.syllabusNumber }),
    props.course.code && t('courses.code', { code: props.course.code }),
  ]
    .filter(Boolean)
    .join(' / '),
)

const term = computed(() => props.course.term && formatTerm(props.course.term))

const timetables = computed(() =>
  getTracks(props.course)
    .filter((track) => !props.track || track === props.track)
    .flatMap((track) => {
      const timetable = getTimetable(props.course, track)
      return timetable ? [{ track, text: formatTimetable(timetable) }] : []
    }),
)

function formatTimetable({ weekdays, periods, startTime, endTime }: CourseTimetable): string {
  return t('courses.timetable', {
    days: formatWeekdays(weekdays),
    periods: formatPeriods(periods),
    start: startTime,
    end: endTime,
  })
}
</script>

<style scoped lang="scss">
.course-summary {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;

  &__numbers {
    margin: 0;
    color: var(--color-on-surface-muted);
    font-family: var(--font-ui);
    font-size: var(--font-size-badge);
    line-height: 1rem;
  }

  &__name {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-body-md);
    font-weight: 700;
    line-height: 1.5rem;
    overflow-wrap: anywhere;
  }

  &__details {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-sm);
  }

  &__timetable {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    color: var(--color-on-surface-strong);
    font-family: var(--font-ui);
    font-size: var(--font-size-badge);
    font-weight: 600;
    line-height: 1rem;

    // The catalog shows both tracks next to each other.
    &--day,
    &--night {
      padding: 0 var(--space-sm);
      border-radius: var(--radius-sm);
      font-weight: 500;
    }

    &--day {
      background: color-mix(in srgb, var(--color-primary) 5%, transparent);
      color: var(--color-primary);
    }

    &--night {
      background: color-mix(in srgb, var(--color-primary-container) 12%, transparent);
      color: var(--color-on-surface);
    }
  }

  &__icon {
    flex-shrink: 0;
    color: var(--color-on-surface-muted);
    font-size: 0.875rem;
  }

  &__not-set {
    color: var(--color-on-surface-muted);
    font-family: var(--font-ui);
    font-size: var(--font-size-badge);
    line-height: 1rem;
  }
}
</style>
