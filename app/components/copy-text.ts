/**
 * Browsers offer the clipboard to secure pages only, which the address in the
 * home network is not, and may refuse it. Copying a selection works there too.
 */
export async function copyText(text: string) {
  if (await navigator.clipboard?.writeText(text).then(() => true, () => false)) return;
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.className = "sr-only";
  const focused = document.activeElement;
  document.body.append(field);
  field.select();
  const isCopied = document.execCommand("copy");
  field.remove();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  if (!isCopied) throw new Error("copy_failed");
}
