export function passwordProblem(password: string, username: string, oldPassword?: string): 'too_short' | 'username' | 'unchanged' | null {
  if (password.length < 8) return 'too_short';
  if (password.trim().toLowerCase() === username.trim().toLowerCase()) return 'username';
  if (oldPassword !== undefined && password === oldPassword) return 'unchanged';
  return null;
}

export function failedLoginPolicy(env: NodeJS.ProcessEnv = process.env) {
  const maxAttempts = Math.min(20, Math.max(3, Number.parseInt(env.LOGIN_MAX_ATTEMPTS || '5', 10) || 5));
  const lockMinutes = Math.min(1440, Math.max(1, Number.parseInt(env.LOGIN_LOCK_MINUTES || '15', 10) || 15));
  return { maxAttempts, lockMs: lockMinutes * 60_000 };
}
