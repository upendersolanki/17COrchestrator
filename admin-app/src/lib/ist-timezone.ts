/**
 * IST (Indian Standard Time) Timezone Utilities
 *
 * This module provides consistent IST timezone handling across the application.
 * IST is UTC+5:30 (no daylight saving time).
 *
 * All dates from the API are assumed to be in UTC format.
 * All dates displayed to users should be in IST format.
 */

// IST offset from UTC
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000; // 5 hours 30 minutes in milliseconds

/**
 * Format a UTC date/time string to IST for display
 * @param utcDateString - ISO string or Date object from API
 * @param format - 'datetime' (default), 'date', or 'time'
 * @returns Formatted string with IST indicator, or 'N/A' if input is null/undefined
 *
 * @example
 * formatIST('2025-11-02T00:45:00.000Z') // "02/11/2025, 6:15 AM IST"
 * formatIST('2025-11-02T00:45:00.000Z', 'date') // "02/11/2025"
 * formatIST('2025-11-02T00:45:00.000Z', 'time') // "6:15 AM IST"
 */
export function formatIST(
  utcDateString: string | Date | null | undefined,
  format: 'datetime' | 'date' | 'time' = 'datetime'
): string {
  if (!utcDateString) return 'N/A';

  try {
    const utcDate = typeof utcDateString === 'string' ? new Date(utcDateString) : utcDateString;

    // Check for invalid date
    if (isNaN(utcDate.getTime())) {
      return 'Invalid Date';
    }

    // Convert to IST
    const istDate = new Date(utcDate.getTime() + IST_OFFSET_MS);

    // Extract components in UTC (since we already added IST offset)
    const day = String(istDate.getUTCDate()).padStart(2, '0');
    const month = String(istDate.getUTCMonth() + 1).padStart(2, '0');
    const year = istDate.getUTCFullYear();
    let hours = istDate.getUTCHours();
    const minutes = String(istDate.getUTCMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;

    // Return formatted string based on format type
    switch (format) {
      case 'date':
        return `${day}/${month}/${year}`;
      case 'time':
        return `${hours}:${minutes} ${ampm} IST`;
      case 'datetime':
      default:
        return `${day}/${month}/${year}, ${hours}:${minutes} ${ampm} IST`;
    }
  } catch (e) {
    console.error('Error formatting IST date:', e);
    return 'Invalid Date';
  }
}

/**
 * Format a UTC date/time for datetime-local input (converts to IST)
 * @param utcDateString - ISO string from API
 * @returns String in format "YYYY-MM-DDTHH:mm" in IST, or empty string
 *
 * @example
 * formatISTForInput('2025-11-02T00:45:00.000Z') // "2025-11-02T06:15"
 */
export function formatISTForInput(utcDateString: string | null | undefined): string {
  if (!utcDateString) return '';

  try {
    const utcDate = new Date(utcDateString);
    const istDate = new Date(utcDate.getTime() + IST_OFFSET_MS);

    // Format as YYYY-MM-DDTHH:mm for datetime-local input
    const year = istDate.getUTCFullYear();
    const month = String(istDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(istDate.getUTCDate()).padStart(2, '0');
    const hours = String(istDate.getUTCHours()).padStart(2, '0');
    const minutes = String(istDate.getUTCMinutes()).padStart(2, '0');

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  } catch (e) {
    console.error('Error formatting IST for input:', e);
    return '';
  }
}

/**
 * Convert IST datetime-local input to UTC ISO string for API
 * @param istDateTimeLocal - String from datetime-local input (interpreted as IST)
 * @returns ISO string in UTC, or empty string
 *
 * @example
 * convertISTToUTC('2025-11-02T06:15') // "2025-11-02T00:45:00.000Z"
 */
export function convertISTToUTC(istDateTimeLocal: string): string {
  if (!istDateTimeLocal) return '';

  try {
    // Parse as UTC first (to avoid browser timezone interpretation)
    const [datePart, timePart] = istDateTimeLocal.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hours, minutes] = timePart.split(':').map(Number);

    // Create date in UTC that represents the IST time
    const istDate = new Date(Date.UTC(year, month - 1, day, hours, minutes));

    // Subtract IST offset to get actual UTC time
    const utcDate = new Date(istDate.getTime() - IST_OFFSET_MS);

    return utcDate.toISOString();
  } catch (e) {
    console.error('Error converting IST to UTC:', e);
    return '';
  }
}

/**
 * Get current time in IST
 * @returns Date object representing current IST time
 */
export function getISTNow(): Date {
  const now = new Date();
  return new Date(now.getTime() + IST_OFFSET_MS);
}

/**
 * Format relative time with IST indicator
 * @param utcDateString - ISO string from API
 * @returns Relative time string like "2 hours ago (IST)" or "in 30 minutes (IST)"
 */
export function formatISTRelative(utcDateString: string | Date | null | undefined): string {
  if (!utcDateString) return 'N/A';

  try {
    const utcDate = typeof utcDateString === 'string' ? new Date(utcDateString) : utcDateString;
    const now = new Date();
    const diffMs = now.getTime() - utcDate.getTime();
    const diffMinutes = Math.floor(Math.abs(diffMs) / 60000);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    const isPast = diffMs > 0;
    const suffix = ' (IST)';

    if (diffMinutes < 1) {
      return 'just now' + suffix;
    } else if (diffMinutes < 60) {
      return `${isPast ? '' : 'in '}${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''}${isPast ? ' ago' : ''}${suffix}`;
    } else if (diffHours < 24) {
      return `${isPast ? '' : 'in '}${diffHours} hour${diffHours !== 1 ? 's' : ''}${isPast ? ' ago' : ''}${suffix}`;
    } else {
      return `${isPast ? '' : 'in '}${diffDays} day${diffDays !== 1 ? 's' : ''}${isPast ? ' ago' : ''}${suffix}`;
    }
  } catch (e) {
    console.error('Error formatting relative IST time:', e);
    return 'Invalid Date';
  }
}
