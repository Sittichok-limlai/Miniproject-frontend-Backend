import type { AdminPage, PortalMode, UserPage } from './types';

export type AppRoute =
  | { portalMode: 'admin'; page: AdminPage; path: string; filePath: string; label: string }
  | { portalMode: 'user'; page: UserPage; path: string; filePath: string; label: string };

export const APP_ROUTES: readonly AppRoute[] = [
  // ======================== LOGIN ========================
  {
    portalMode: 'admin',
    page: 'login',
    path: '/components/Login',
    filePath: 'src/components/Login.tsx',
    label: 'เข้าสู่ระบบ',
  },

  // ======================== ADMIN PORTAL ========================
  {
    portalMode: 'admin',
    page: 'dashboard',
    path: '/components/views/DashboardView',
    filePath: 'src/components/views/DashboardView.tsx',
    label: 'แดชบอร์ดภาพรวม',
  },
  {
    portalMode: 'admin',
    page: 'rooms',
    path: '/components/views/RoomsView',
    filePath: 'src/components/views/RoomsView.tsx',
    label: 'จัดการห้องพัก',
  },
  {
    portalMode: 'admin',
    page: 'residents',
    path: '/components/views/ResidentsView',
    filePath: 'src/components/views/ResidentsView.tsx',
    label: 'ข้อมูลผู้พักอาศัย',
  },
  {
    portalMode: 'admin',
    page: 'users',
    path: '/components/views/UsersView',
    filePath: 'src/components/views/UsersView.tsx',
    label: 'จัดการบัญชีผู้ใช้งาน',
  },
  {
    portalMode: 'admin',
    page: 'bookings',
    path: '/components/views/BookingsView',
    filePath: 'src/components/views/BookingsView.tsx',
    label: 'ใบจองหอพักนักศึกษา',
  },
  {
    portalMode: 'admin',
    page: 'billing',
    path: '/components/views/BillingView',
    filePath: 'src/components/views/BillingView.tsx',
    label: 'ค่าเช่า & ค่าน้ำค่าไฟ',
  },
  {
    portalMode: 'admin',
    page: 'repairs',
    path: '/components/views/RepairsView',
    filePath: 'src/components/views/RepairsView.tsx',
    label: 'รายการแจ้งซ่อม',
  },
  {
    portalMode: 'admin',
    page: 'chat',
    path: '/components/views/AdminChatView',
    filePath: 'src/components/views/AdminChatView.tsx',
    label: 'แชทติดต่อผู้พักอาศัย',
  },
  {
    portalMode: 'admin',
    page: 'notices',
    path: '/components/views/LineNotifyView',
    filePath: 'src/components/views/LineNotifyView.tsx',
    label: 'ประกาศ & แจ้งเตือนพัสดุ',
  },
  {
    portalMode: 'admin',
    page: 'settings',
    path: '/components/views/SettingsView',
    filePath: 'src/components/views/SettingsView.tsx',
    label: 'ตั้งค่าระบบ',
  },

  // ======================== USER / STUDENT PORTAL ========================
  {
    portalMode: 'user',
    page: 'home',
    path: '/components/user/UserHomeView',
    filePath: 'src/components/user/UserHomeView.tsx',
    label: 'หน้าหลักนักศึกษา',
  },
  {
    portalMode: 'user',
    page: 'booking',
    path: '/components/user/UserBookingView',
    filePath: 'src/components/user/UserBookingView.tsx',
    label: 'ใบจองหอพักนักศึกษา',
  },
  {
    portalMode: 'user',
    page: 'billing',
    path: '/components/user/UserBillingView',
    filePath: 'src/components/user/UserBillingView.tsx',
    label: 'ค่าเช่า & ค่าน้ำ-ไฟ',
  },
  {
    portalMode: 'user',
    page: 'repairs',
    path: '/components/user/UserRepairsView',
    filePath: 'src/components/user/UserRepairsView.tsx',
    label: 'รายการแจ้งซ่อมห้อง',
  },
  {
    portalMode: 'user',
    page: 'parcels',
    path: '/components/user/UserParcelsView',
    filePath: 'src/components/user/UserParcelsView.tsx',
    label: 'พัสดุของฉัน',
  },
  {
    portalMode: 'user',
    page: 'notices',
    path: '/components/user/UserNoticesView',
    filePath: 'src/components/user/UserNoticesView.tsx',
    label: 'ประกาศ & ระเบียบหอพัก',
  },
  {
    portalMode: 'user',
    page: 'chat',
    path: '/components/user/UserChatView',
    filePath: 'src/components/user/UserChatView.tsx',
    label: 'แชทติดต่อธุรการ / นิติ',
  },
  {
    portalMode: 'user',
    page: 'profile',
    path: '/components/user/UserProfileView',
    filePath: 'src/components/user/UserProfileView.tsx',
    label: 'ข้อมูลสัญญา & โปรไฟล์',
  },
] as const;

const DEFAULT_ROUTE = APP_ROUTES.find(
  (r): r is Extract<AppRoute, { portalMode: 'user' }> => r.portalMode === 'user' && r.page === 'home'
)!;

const PATH_ALIASES: Record<string, { portalMode: PortalMode; page: AdminPage | UserPage }> = {
  '/': { portalMode: 'user', page: 'home' },
  '/login': { portalMode: 'admin', page: 'login' },
  '/admin': { portalMode: 'admin', page: 'dashboard' },
  '/admin/login': { portalMode: 'admin', page: 'login' },
  '/admin/dashboard': { portalMode: 'admin', page: 'dashboard' },
  '/admin/rooms': { portalMode: 'admin', page: 'rooms' },
  '/admin/residents': { portalMode: 'admin', page: 'residents' },
  '/admin/users': { portalMode: 'admin', page: 'users' },
  '/admin/bookings': { portalMode: 'admin', page: 'bookings' },
  '/admin/billing': { portalMode: 'admin', page: 'billing' },
  '/admin/repairs': { portalMode: 'admin', page: 'repairs' },
  '/admin/chat': { portalMode: 'admin', page: 'chat' },
  '/admin/notices': { portalMode: 'admin', page: 'notices' },
  '/admin/settings': { portalMode: 'admin', page: 'settings' },
  '/user': { portalMode: 'user', page: 'home' },
  '/user/home': { portalMode: 'user', page: 'home' },
  '/user/booking': { portalMode: 'user', page: 'booking' },
  '/user/billing': { portalMode: 'user', page: 'billing' },
  '/user/repairs': { portalMode: 'user', page: 'repairs' },
  '/user/parcels': { portalMode: 'user', page: 'parcels' },
  '/user/notices': { portalMode: 'user', page: 'notices' },
  '/user/chat': { portalMode: 'user', page: 'chat' },
  '/user/profile': { portalMode: 'user', page: 'profile' },
};

export function findRoute(portalMode: 'admin', page: AdminPage): Extract<AppRoute, { portalMode: 'admin' }>;
export function findRoute(portalMode: 'user', page: UserPage): Extract<AppRoute, { portalMode: 'user' }>;
export function findRoute(portalMode: PortalMode, page: AdminPage | UserPage): AppRoute;
export function findRoute(portalMode: PortalMode, page: AdminPage | UserPage): AppRoute {
  return APP_ROUTES.find((r) => r.portalMode === portalMode && r.page === page) ?? DEFAULT_ROUTE;
}

function normalizePathname(raw: string): string {
  let clean = raw.trim();
  if (!clean.startsWith('/')) clean = `/${clean}`;
  if (clean.length > 1) clean = clean.replace(/\/+$/, '');
  clean = clean.replace(/^\/src(?=\/)/i, '');
  clean = clean.replace(/\.tsx$/i, '');
  return clean.toLowerCase();
}

export function resolveRouteFromPathname(pathname: string): AppRoute {
  const normalized = normalizePathname(pathname);

  const exact = APP_ROUTES.find((r) => r.path.toLowerCase() === normalized);
  if (exact) return exact;

  const alias = PATH_ALIASES[normalized];
  if (alias) return findRoute(alias.portalMode, alias.page);

  return DEFAULT_ROUTE;
}
