/** Only allow same-app paths as a post-login target (no `//evil.com`, no `/\evil.com`, no absolute URLs). */
export function safeRedirect(target: string | null | undefined, fallback = '/'): string {
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) {
    return fallback
  }
  if (target.startsWith('/login') || target.startsWith('/register')) return fallback
  return target
}
