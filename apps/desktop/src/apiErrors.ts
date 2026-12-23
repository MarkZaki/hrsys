export function apiErrorKey(error: unknown) {
  const response = (error as { response?: { status?: number; data?: { code?: string } } })?.response;
  if (response?.data?.code) return `error_${response.data.code}`;
  if (response?.status) return `error_HTTP_${response.status}`;
  return 'error_NETWORK';
}
