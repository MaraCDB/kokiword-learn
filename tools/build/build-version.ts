import { execSync } from 'node:child_process';

/**
 * Formats the app version as the short commit hash (or `dev` when it is unknown) followed by the build date as YYYY-MM-DD.
 */
export function formatBuildVersion(shortCommitHash: string | null, buildDate: Date): string {
  const hash = shortCommitHash?.trim() || 'dev';
  return `${hash} ${buildDate.toISOString().slice(0, 10)}`;
}

/**
 * Reads the current short commit hash from git and returns the formatted version for a build made now.
 */
export function readBuildVersion(): string {
  let shortCommitHash: string | null = null;
  try {
    shortCommitHash = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  } catch {
    shortCommitHash = null;
  }
  return formatBuildVersion(shortCommitHash, new Date());
}
