// Only text transports may supply a single line terminator. A decoded QR and
// individual manual fields go directly to their existing strict validation.
export function unwrapTextLink(text: string): string {
  if (text.endsWith('\r\n')) return text.slice(0, -2);
  if (text.endsWith('\n')) return text.slice(0, -1);
  return text;
}
