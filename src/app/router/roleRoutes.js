export function getDefaultRouteByRole(role) {
  if (role === 'teacher') return '/teacher/dashboard';
  if (role === 'admin') return '/admin/dashboard';
  return '/dashboard';
}

export function getCurrentRouteTarget(location) {
  return `${location.pathname}${location.search}${location.hash}`;
}
