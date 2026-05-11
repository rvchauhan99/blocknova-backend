/**
 * Server-authoritative leaderboard document keys under `leaderboards/{boardKey}/entries/{uid}`.
 * See BACKEND_SYSTEMS.md for conventions.
 */
export function endlessBoardKey(): string {
  return "endless_global";
}
