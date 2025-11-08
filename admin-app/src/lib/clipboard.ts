/**
 * Clipboard Utility
 * Handles copying text to clipboard with fallback for non-HTTPS contexts
 */

/**
 * Copy text to clipboard with fallback support
 * Works in both HTTPS (modern API) and HTTP (legacy method) contexts
 *
 * @param text - The text to copy to clipboard
 * @returns Promise<boolean> - true if successful, false otherwise
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    // Try modern Clipboard API first (requires HTTPS or localhost)
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    // Fallback to older method for HTTP contexts
    const textArea = document.createElement('textarea');
    textArea.value = text;

    // Make the textarea invisible and off-screen
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    textArea.style.opacity = '0';

    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      return successful;
    } catch (err) {
      document.body.removeChild(textArea);
      console.error('Failed to copy text using execCommand:', err);
      return false;
    }
  } catch (err) {
    console.error('Failed to copy to clipboard:', err);
    return false;
  }
}

/**
 * Copy text to clipboard with user feedback
 * Shows alert if copy fails
 *
 * @param text - The text to copy to clipboard
 * @param successMessage - Optional success message (won't be shown, used internally)
 * @param fallbackMessage - Message to show in alert if copy fails
 * @returns Promise<boolean> - true if successful, false otherwise
 */
export async function copyToClipboardWithFeedback(
  text: string,
  successMessage?: string,
  fallbackMessage?: string
): Promise<boolean> {
  const success = await copyToClipboard(text);

  if (!success) {
    const message = fallbackMessage || `Failed to copy. Please copy manually:\n\n${text}`;
    alert(message);
  }

  return success;
}
