/** Accessible name of a calendar day: the date and what is on it. */
export function useDayLabel() {
  const { t, localeProperties } = useI18n()

  return (date: string, status: ScheduleStatus, summary?: CalendarDaySummary): string => {
    const day = formatJstDate(date, localeProperties.value.language ?? 'ja-JP', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
    const labels = summary?.labels ?? []
    const deadlines = summary?.deadlines ?? 0
    const count = summary ? summary.classes + summary.exams + summary.labels.length : 0

    const parts = [day]
    // Without data the count would be wrong, not zero; and "no events" would contradict a deadline.
    if (status === 'ready' && (count > 0 || deadlines === 0)) {
      parts.push(t('schedule.calendar.events', count))
    }
    // Counted apart: they come from Classroom and are there even when the calendar failed.
    if (deadlines > 0) parts.push(t('schedule.calendar.deadlines', deadlines))
    return [...parts, ...labels].join(', ')
  }
}
