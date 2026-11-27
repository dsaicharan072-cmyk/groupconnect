// ============================================================
//  client/src/utils/keyboard.ts
//  Checks if active element is a text input, textarea, or editable
// ============================================================

export function isTypingElement(
  target: EventTarget | null = typeof document !== 'undefined' ? document.activeElement : null
): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    Boolean(target.isContentEditable)
  );
}
