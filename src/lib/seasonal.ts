/** Returns true only on Christmas Day (December 25). */
export const isChristmasDay = (date: Date = new Date()): boolean =>
  date.getMonth() === 11 && date.getDate() === 25;

/** Returns true during the December holiday season (Dec 1 – Jan 2). */
export const isHolidaySeason = (date: Date = new Date()): boolean =>
  date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 2);