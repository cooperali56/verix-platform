const PREFIX = 'verix-builder-active-run:'

function key(userId: string, workspaceId: string): string {
  return `${PREFIX}${userId}:${workspaceId}`
}

export function readActiveBuilderRun(
  userId: string,
  workspaceId: string,
): string | null {
  try {
    return window.sessionStorage.getItem(key(userId, workspaceId))
  } catch {
    return null
  }
}

export function persistActiveBuilderRun(
  userId: string,
  workspaceId: string,
  runId: string,
) {
  try {
    window.sessionStorage.setItem(key(userId, workspaceId), runId)
  } catch {
    /* Recovery hint only; the server remains the source of truth. */
  }
}

export function clearActiveBuilderRun(userId: string, workspaceId: string) {
  try {
    window.sessionStorage.removeItem(key(userId, workspaceId))
  } catch {
    /* Best-effort. */
  }
}
