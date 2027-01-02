import type { Weekday } from '#shared/utils/courses'
import type { SchedulePeriods } from '#shared/utils/schedule'

/** Terms, weekdays and periods of courses in the language of the page. */
export function useCourseText() {
  const { t, localeProperties } = useI18n()

  return {
    /** A term as in the catalog, e.g. `秋1期`. */
    formatTerm(term: string): string {
      const known = COURSE_TERMS.find(({ value }) => value === term)
      return known ? t(`courses.terms.${known.key}`) : term
    },
    formatWeekdays(weekdays: readonly Weekday[]): string {
      const language = localeProperties.value.language ?? 'ja-JP'
      return weekdays
        .map((weekday) =>
          // 2024-01-01 is a Monday, the first of `WEEKDAYS`.
          formatJstDate(addDays('2024-01-01', WEEKDAYS.indexOf(weekday)), language, {
            weekday: 'short',
          }),
        )
        .join(t('courses.daySeparator'))
    },
    formatPeriods({ first, last }: SchedulePeriods): string {
      return first === last
        ? t('schedule.classCard.period', { period: first })
        : t('schedule.classCard.periodRange', { first, last })
    },
  }
}
