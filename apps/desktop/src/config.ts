/** Feature flags are evaluated at build time; multi-branch is retained for later re-enablement. */
export const multiBranchEnabled = import.meta.env.VITE_MULTI_BRANCH_ENABLED === 'true';
export const simulatorEnabled = import.meta.env.DEV && import.meta.env.VITE_SIMULATOR_ENABLED === 'true';
export const simulatorControlUrl = import.meta.env.VITE_SIMULATOR_CONTROL_URL || 'http://localhost:8787';
