/** Period table of KIC (JST, #58); the lunch break, 12:30–13:30, is not a period. */
export const PERIODS = [
  { number: 1, start: '09:20', end: '10:50' },
  { number: 2, start: '11:00', end: '12:30' },
  { number: 3, start: '13:30', end: '15:00' },
  { number: 4, start: '15:10', end: '16:40' },
  { number: 5, start: '16:50', end: '18:20' },
  { number: 6, start: '18:50', end: '20:20' },
  { number: 7, start: '20:30', end: '22:00' },
] as const
