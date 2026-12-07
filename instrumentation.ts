/**
 * Starts the reminder timer when the server boots.
 *
 * Build-time prerendering also loads this file, and the timer must not run
 * there: a build is not a deployment, and it would try a PocketBase read.
 */
export async function register(): Promise<void> {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    if (process.env.NEXT_PHASE === 'phase-production-build') return;
    const { startReminders } = await import('./lib/push');
    startReminders();
}
