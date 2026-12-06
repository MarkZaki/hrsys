/** Feature flags are evaluated at build time; multi-branch is retained for later re-enablement. */
export const multiBranchEnabled = import.meta.env.VITE_MULTI_BRANCH_ENABLED === 'true';
