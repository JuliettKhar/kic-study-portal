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
    const count = summary
      ? summary.classes + summary.deadlines + summary.exams + summary.labels.length
      : 0

    // Without data the count would be wrong, not zero.
    const parts = status === 'ready' ? [day, t('schedule.calendar.events', count)] : [day]
    return [...parts, ...labels].join(', ')
  }
}
