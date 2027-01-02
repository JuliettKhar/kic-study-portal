<template>
  <!-- Always on the page, so a screen reader hears what is added to it, and only that. -->
  <div role="status" aria-atomic="false" aria-relevant="additions">
    <div v-if="overlaps.length" class="overlap-warnings">
      <p class="overlap-warnings__title">
        <Icon name="lucide:triangle-alert" class="overlap-warnings__icon" aria-hidden="true" />
        {{ $t('courses.overlaps.title') }}
      </p>
      <ul class="overlap-warnings__list">
        <li v-for="item in items" :key="item.key">
          <span class="overlap-warnings__names">{{ item.names }}</span>
          {{ item.time }}
        </li>
      </ul>
      <p class="overlap-warnings__note">{{ $t('courses.overlaps.note') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CourseOverlap } from '#shared/utils/course-overlaps'

const props = defineProps<{ overlaps: CourseOverlap[] }>()

const { t } = useI18n()
const { formatTerm, formatWeekdays, formatPeriods } = useCourseText()

const items = computed(() =>
  props.overlaps.map(({ courses: [first, second], term, weekdays, periods }) => {
    const time = t('courses.overlaps.time', {
      term: formatTerm(term),
      days: formatWeekdays(weekdays),
      periods: formatPeriods(periods),
    })
    return {
      // With the time: a switch of the track can move an overlap, which is a new warning.
      key: [first.syllabusNumber, second.syllabusNumber, time].join(' '),
      names: t('courses.overlaps.pair', { first: first.name, second: second.name }),
      time,
    }
  }),
)
</script>

<style scoped lang="scss">
.overlap-warnings {
  margin-top: var(--space-md);
  padding: 0.75rem;
  border: 1px solid var(--color-warning-outline);
  border-radius: var(--radius-lg);
  background: var(--color-warning-container);
  color: var(--color-on-surface);
  font-size: var(--font-size-body-xs);
  line-height: 1.125rem;

  &__title {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    margin: 0;
    color: var(--color-on-warning-container);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    font-weight: 600;
    line-height: 1.25rem;
  }

  &__icon {
    flex-shrink: 0;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    margin: var(--space-sm) 0;
    padding: 0;
    list-style: none;
  }

  &__names {
    display: block;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  &__note {
    margin: 0;
    color: var(--color-on-surface-variant);
  }
}
</style>
