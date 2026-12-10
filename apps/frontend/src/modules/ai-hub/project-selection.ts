export const AI_PROJECT_STORAGE_PREFIX = 'verix-ai-project:'

export function readSelectedProject(userId: string | null | undefined): string {
  if (!userId) return ''
  try {
    return (
      window.localStorage.getItem(`${AI_PROJECT_STORAGE_PREFIX}${userId}`) ?? ''
    )
  } catch {
    return ''
  }
}

export function persistSelectedProject(
  userId: string | null | undefined,
  projectId: string,
) {
  if (!userId || !projectId) return
  try {
    window.localStorage.setItem(
      `${AI_PROJECT_STORAGE_PREFIX}${userId}`,
      projectId,
    )
  } catch {
    /* Project selection is best-effort UI state. */
  }
}
