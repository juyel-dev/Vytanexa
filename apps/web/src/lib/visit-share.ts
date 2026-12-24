/** WhatsApp message for one chamber visit. No phone number: the sender picks the contact. */
export function visitShareText(lines: (string | null | undefined)[]): string {
  return lines.filter(Boolean).join('\n');
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** The doctor profile opened straight on the Chambers tab. */
export function chambersTabUrl(pageUrl: string): string {
  const url = new URL(pageUrl);
  url.searchParams.set('tab', 'chambers');
  return url.toString();
}
