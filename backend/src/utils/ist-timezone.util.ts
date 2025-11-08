/**
 * Utility functions for handling IST (Indian Standard Time) timezone
 * IST is UTC+5:30
 */

const IST_OFFSET_HOURS = 5;
const IST_OFFSET_MINUTES = 30;
const IST_OFFSET_MS = (IST_OFFSET_HOURS * 60 + IST_OFFSET_MINUTES) * 60 * 1000;

/**
 * Get current time in IST
 */
export function getISTNow(): Date {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + IST_OFFSET_MS);
}

/**
 * Convert a UTC date to IST
 */
export function convertToIST(date: Date): Date {
  const utc = date.getTime() + date.getTimezoneOffset() * 60000;
  return new Date(utc + IST_OFFSET_MS);
}

/**
 * Create an IST date from time string (HH:mm) and optional date
 * If no date provided, uses today in IST
 */
export function createISTDate(timeString: string, baseDate?: Date): Date {
  const [hours, minutes] = timeString.split(':').map(Number);

  // Get base date in IST
  const istNow = baseDate ? convertToIST(baseDate) : getISTNow();

  // Create new date in IST
  const istDate = new Date(istNow);
  istDate.setHours(hours, minutes, 0, 0);

  return istDate;
}

/**
 * Format IST date to string for logging
 */
export function formatISTDate(date: Date): string {
  const istDate = convertToIST(date);
  return `${istDate.toISOString().replace('T', ' ').substring(0, 19)} IST`;
}

/**
 * Check if IST time is in the past
 */
export function isISTTimePassed(istDate: Date): boolean {
  const now = getISTNow();
  return istDate.getTime() <= now.getTime();
}

/**
 * Get IST date components
 */
export function getISTComponents(date: Date): {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
  dayOfWeek: number;
} {
  const istDate = convertToIST(date);
  return {
    year: istDate.getFullYear(),
    month: istDate.getMonth(),
    day: istDate.getDate(),
    hours: istDate.getHours(),
    minutes: istDate.getMinutes(),
    seconds: istDate.getSeconds(),
    dayOfWeek: istDate.getDay(),
  };
}

/**
 * Create a UTC Date from IST date and time strings
 * @param dateString - Date in YYYY-MM-DD format (IST)
 * @param timeString - Time in HH:mm format (IST)
 * @returns UTC Date object
 */
export function createUTCFromIST(dateString: string, timeString: string): Date {
  // Parse the date (YYYY-MM-DD format)
  const [year, month, day] = dateString.split('-').map(Number);

  // Parse the time (HH:MM format)
  const [hours, minutes] = timeString.split(':').map(Number);

  // IST is UTC+5:30
  const istOffsetMinutes = 330; // 5 hours 30 minutes

  // Create a UTC timestamp for the IST time
  // User provides IST time, so we need to subtract the IST offset to get UTC
  // Date.UTC creates a timestamp treating the components as UTC
  // Then we subtract IST offset to get the actual UTC time
  const utcTimestamp = Date.UTC(year, month - 1, day, hours, minutes, 0, 0) - (istOffsetMinutes * 60 * 1000);

  return new Date(utcTimestamp);
}
