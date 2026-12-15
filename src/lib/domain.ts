export const PRIMARY_ORIGIN = 'https://kesarivan.in';
export const ADMIN_HOST = 'admin.kesarivan.in';

export function isAdminDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === ADMIN_HOST || host.startsWith('admin.');
}

export function getStorefrontUrl(path = '/'): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return isAdminDomain() ? `${PRIMARY_ORIGIN}${cleanPath}` : cleanPath;
}
