/** Sample schedule around the given day. Replaced by the API data in #53. */
export function createScheduleMock(today: string): {
  classes: ScheduleClass[]
  deadlines: ScheduleDeadline[]
  exams: ScheduleExam[]
  dayEvents: ScheduleDayEvent[]
} {
  const day = (offset: number) => addDays(today, offset)
  const eventUrl = 'https://calendar.google.com/calendar/u/0/r'

  return {
    classes: [
      {
        id: 'past-1',
        date: day(-7),
        periods: { first: 1, last: 1 },
        startTime: '09:20',
        endTime: '10:50',
        delivery: 'online',
        title: 'Javaプログラミング',
        teacher: '田中先生',
        meetingUrl: 'https://zoom.us/j/0000000000',
        eventUrl,
      },
      {
        id: 'past-2',
        date: day(-4),
        periods: { first: 3, last: 3 },
        startTime: '13:30',
        endTime: '15:00',
        delivery: 'classroom',
        title: 'ソフトウェア工学',
        teacher: '佐藤先生',
        room: 'Room 305',
      },
      {
        id: 'today-online',
        date: day(0),
        periods: { first: 1, last: 1 },
        startTime: '09:20',
        endTime: '10:50',
        delivery: 'online',
        title: 'Javaプログラミング',
        teacher: '田中先生',
        meetingUrl: 'https://zoom.us/j/0000000000',
        eventUrl,
      },
      {
        id: 'today-classroom',
        date: day(0),
        periods: { first: 2, last: 2 },
        startTime: '11:00',
        endTime: '12:30',
        delivery: 'classroom',
        title: 'データベース特論',
        teacher: '佐藤先生',
        room: 'Room 302',
      },
      // Hybrid and two periods long, with a link.
      {
        id: 'today-hybrid',
        date: day(0),
        periods: { first: 3, last: 4 },
        startTime: '13:30',
        endTime: '16:40',
        delivery: 'hybrid',
        title: '情報ネットワーク特論',
        teacher: '石野先生',
        room: 'Class Room A',
        meetingUrl: 'https://meet.google.com/aaa-bbbb-ccc',
        eventUrl,
      },
      // Hybrid and two periods long, link still missing.
      {
        id: 'next-hybrid',
        date: day(1),
        periods: { first: 1, last: 2 },
        startTime: '09:20',
        endTime: '12:30',
        delivery: 'hybrid',
        title: 'ICT概論',
        teacher: '二見先生',
        room: 'Class Room A',
        eventUrl,
      },
      // Online, link still missing.
      {
        id: 'next-online',
        date: day(1),
        periods: { first: 5, last: 5 },
        startTime: '16:50',
        endTime: '18:20',
        delivery: 'online',
        title: 'ビジネスプロセス演習',
        teacher: '二見先生',
        eventUrl,
      },
    ],
    deadlines: [
      { id: 'd1', date: day(0), title: 'Java課題 第1回', course: 'Javaプログラミング' },
      {
        id: 'd2',
        date: day(4),
        title: 'ネットワーク構成レポート',
        course: '情報ネットワーク特論',
      },
    ],
    exams: [
      {
        id: 'e1',
        date: day(2),
        startTime: '13:30',
        endTime: '15:00',
        title: '中間試験',
        course: 'ICT概論',
        room: 'Main Hall',
        format: '筆記試験',
      },
    ],
    dayEvents: [{ date: day(6), title: 'スポーツデー' }],
  }
}
