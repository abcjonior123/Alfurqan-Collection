export function resolveClassroomHref(rawLink?: string, permanentCode?: string): string | null {
  const trimmed = (rawLink || '').trim();
  if (trimmed.startsWith('#classroom/')) {
    return trimmed;
  }
  if (trimmed.startsWith('/virtual-class/')) {
    const code = trimmed.slice('/virtual-class/'.length).trim();
    return code ? `#classroom/${code}` : null;
  }
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') {
        // Also intercept internal origin classroom links seamlessly
        if (parsed.hash.startsWith('#classroom/')) {
          return parsed.hash;
        }
        return parsed.toString();
      }
    } catch {
      // Fallback to permanentCode below
    }
  }
  if (permanentCode && permanentCode.trim()) {
    return `#classroom/${permanentCode.trim()}`;
  }
  return null;
}

export function buildShareableClassroomUrl(roomCode?: string): string {
  const clean = (roomCode || '').trim().replace(/^#classroom\//, '');
  if (!clean) return '';
  if (typeof window === 'undefined') return `/#classroom/${clean}`;
  return `${window.location.origin}/#classroom/${clean}`;
}
