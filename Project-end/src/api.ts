// คัดลอกไฟล์นี้ไปไว้ที่  Project-end/src/api.ts
// ตัวเรียก Backend ที่คืนข้อมูลรูปแบบเดียวกับ src/types.ts ใช้แทนข้อมูลจำลองใน state ได้ทันที
import type {
  ChatConversation, ChatMessage, DormBooking, DormNotice, RepairPriority, RepairStatus, RepairTicket,
  Resident, Room, RoomStatus, SystemUser, SystemUserRole, UserParcel, UtilityBill,
} from './types';

export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

type Role = 'admin' | 'resident';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message); // ข้อความภาษาไทยจากเซิร์ฟเวอร์ แสดงให้ผู้ใช้เห็นได้เลย
    this.status = status;
  }
}

// เก็บ token แยกตามบทบาท (sessionStorage = หายเมื่อปิดแท็บ ถ้าติ๊ก "จดจำฉัน" ใช้ localStorage แทน)
const KEY = (r: Role) => `rr_token_${r}`;
export const auth = {
  get: (r: Role) => localStorage.getItem(KEY(r)) ?? sessionStorage.getItem(KEY(r)),
  set: (r: Role, token: string, remember = false) => {
    auth.clear(r);
    (remember ? localStorage : sessionStorage).setItem(KEY(r), token);
  },
  clear: (r: Role) => { localStorage.removeItem(KEY(r)); sessionStorage.removeItem(KEY(r)); },
};

async function request<T>(method: string, path: string, role?: Role, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = role ? auth.get(role) : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(API_URL + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบว่าเปิด Backend แล้ว');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && role && token) auth.clear(role); // token หมดอายุ -> ให้กลับไปหน้าล็อกอิน
    throw new ApiError(res.status, data?.error ?? 'เกิดข้อผิดพลาด');
  }
  return data as T;
}

const q = (params: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '' && v !== 'all') s.set(k, String(v));
  return s.toString() ? `?${s}` : '';
};

export interface ResidentInput { residentName: string; phone?: string; checkInDate?: string; studentId?: string }
export type NewBillInput = Omit<UtilityBill, 'id'>;
export interface NewBookingInput {
  studentId?: string;
  prefix: 'นาย' | 'นางสาว';
  firstName: string;
  lastName: string;
  age: number;
  religion: string;
  yearLevel: number;
  programYears: number;
  faculty: string;
  department: string;
  major?: string;
  phone: string;
  houseNo: string;
  moo?: string;
  village?: string;
  soi?: string;
  road?: string;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
  occupancyType: 'single' | 'shared';
  roommateName?: string;
  isRenewal: boolean;
  previousRoomNumber?: string;
  preferredRoomType: string;
  preferredRoomNumber?: string;
  slipUrl?: string;
  agreedTerms: true;
}
export interface NewRepairInput {
  bookNo?: string;
  contactPhone?: string;
  category: RepairTicket['category'];
  title?: string;
  description: string;
  items?: string[];
  priority: RepairPriority;
  preferredDate?: string;
  preferredTime?: string;
  entryPermission?: 'owner_open' | 'staff_allowed';
}
export interface RepairReportInput {
  repairVisitDate?: string;
  repairResult: 'completed' | 'incomplete';
  incompleteReason?: string;
  technician?: string;
}
export interface Settings {
  elecRate: number; waterRate: number; commonFee: number; dormName: string; promptPayId: string; contactPhone: string;
}

export interface CreateUserInput {
  username: string;
  password: string;
  fullName: string;
  role: SystemUserRole;
  roomNumber?: string;
  faculty?: string;
  gender?: 'ชาย' | 'หญิง';
  phone: string;
  email: string;
  emergencyContact?: string;
  status?: 'active' | 'inactive';
}

export type UpdateUserInput = Partial<Omit<CreateUserInput, 'password'>> & { password?: string };

// ---------------- แอดมิน ----------------
export const admin = {
  login: async (username: string, password: string, remember = false) => {
    const r = await request<{ token: string; admin: { id: string; username: string; displayName: string } }>(
      'POST', '/api/auth/admin/login', undefined, { username, password });
    auth.set('admin', r.token, remember);
    return r.admin;
  },
  logout: () => auth.clear('admin'),

  rooms: () => request<Room[]>('GET', '/api/rooms', 'admin'),
  updateRoomStatus: (id: string, status: RoomStatus) => request<Room>('PATCH', `/api/rooms/${id}`, 'admin', { status }),
  assignResident: (id: string, r: ResidentInput) => request<Room>('POST', `/api/rooms/${id}/assign`, 'admin', r),
  vacateRoom: (id: string) => request<Room>('POST', `/api/rooms/${id}/vacate`, 'admin'),

  residents: () => request<Resident[]>('GET', '/api/residents', 'admin'),

  bills: (f: { month?: string; status?: string; q?: string } = {}) => request<UtilityBill[]>('GET', `/api/bills${q(f)}`, 'admin'),
  /** ส่งแค่เลขห้อง เดือน และเลขมิเตอร์ ระบบคำนวณยอดเงินให้เอง */
  createBill: (b: Partial<NewBillInput> & { roomNumber: string; month: string }) => request<UtilityBill>('POST', '/api/bills', 'admin', b),
  approveBill: (id: string) => request<UtilityBill>('POST', `/api/bills/${id}/approve`, 'admin'),
  rejectBill: (id: string) => request<UtilityBill>('POST', `/api/bills/${id}/reject`, 'admin'),

  repairs: () => request<RepairTicket[]>('GET', '/api/repairs', 'admin'),
  updateRepairStatus: (id: string, status: RepairStatus) => request<RepairTicket>('PATCH', `/api/repairs/${id}/status`, 'admin', { status }),
  assignTechnician: (id: string, technician: string) => request<RepairTicket>('PATCH', `/api/repairs/${id}/technician`, 'admin', { technician }),
  submitRepairReport: (id: string, report: RepairReportInput) =>
    request<RepairTicket>('PATCH', `/api/repairs/${id}/report`, 'admin', report),

  bookings: (f: { status?: string; q?: string } = {}) => request<DormBooking[]>('GET', `/api/bookings${q(f)}`, 'admin'),
  approveBooking: (id: string, body: { assignedRoomNumber?: string; adminNote?: string } = {}) =>
    request<DormBooking>('POST', `/api/bookings/${id}/approve`, 'admin', body),
  rejectBooking: (id: string, adminNote?: string) =>
    request<DormBooking>('POST', `/api/bookings/${id}/reject`, 'admin', { adminNote }),

  parcels: () => request<UserParcel[]>('GET', '/api/parcels', 'admin'),
  addParcel: (roomNumber: string, trackingNumber: string, carrier?: string) =>
    request<UserParcel>('POST', '/api/parcels', 'admin', { roomNumber, trackingNumber, carrier }),
  pickupParcel: (id: string) => request<UserParcel>('POST', `/api/parcels/${id}/pickup`, 'admin'),

  notices: () => request<DormNotice[]>('GET', '/api/notices', 'admin'),
  broadcast: (title: string, target: DormNotice['target'], message?: string, roomNumber?: string) =>
    request<DormNotice>('POST', '/api/notices/broadcast', 'admin', { title, target, message, roomNumber }),

  conversations: () => request<ChatConversation[]>('GET', '/api/chat/conversations', 'admin'),
  chatMessages: (convId: string) => request<ChatMessage[]>('GET', `/api/chat/conversations/${convId}/messages`, 'admin'),
  sendChat: (convId: string, text: string, imageUrl?: string) =>
    request<ChatMessage>('POST', `/api/chat/conversations/${convId}/messages`, 'admin', { text, imageUrl }),
  resolveChat: (convId: string, status: 'open' | 'resolved') =>
    request<ChatConversation>('PATCH', `/api/chat/conversations/${convId}`, 'admin', { status }),

  settings: () => request<Settings>('GET', '/api/settings', 'admin'),
  saveSettings: (s: Settings) => request<Settings>('PUT', '/api/settings', 'admin', s),

  // สัญญา API สำหรับระบบจัดการบัญชีผู้ใช้ (รอฝั่ง Backend พัฒนา)
  users: () => request<SystemUser[]>('GET', '/api/users', 'admin'),
  createUser: (u: CreateUserInput) => request<SystemUser>('POST', '/api/users', 'admin', u),
  updateUser: (id: string, u: UpdateUserInput) => request<SystemUser>('PATCH', `/api/users/${id}`, 'admin', u),
  toggleUserStatus: (id: string, status: 'active' | 'inactive') =>
    request<SystemUser>('PATCH', `/api/users/${id}/status`, 'admin', { status }),
  resetUserPassword: (id: string, newPassword?: string) =>
    request<{ ok: true }>('POST', `/api/users/${id}/reset-password`, 'admin', newPassword ? { newPassword } : {}),
  deleteUser: (id: string) => request<{ ok: true }>('DELETE', `/api/users/${id}`, 'admin'),
};

// ---------------- ผู้พักอาศัย ----------------
export const me = {
  login: async (studentId: string, password: string, remember = false) => {
    const r = await request<{ token: string; resident: Resident }>('POST', '/api/auth/resident/login', undefined, { studentId, password });
    auth.set('resident', r.token, remember);
    return r.resident;
  },
  logout: () => auth.clear('resident'),

  profile: () => request<Resident>('GET', '/api/me', 'resident'),
  info: () => request<{ dormName: string; promptPayId: string; contactPhone: string; elecRate: number; waterRate: number; commonFee: number }>(
    'GET', '/api/me/info', 'resident'),
  bills: () => request<UtilityBill[]>('GET', '/api/me/bills', 'resident'),
  /** slipUrl ได้จาก upload() */
  submitSlip: (billId: string, slipUrl: string) => request<UtilityBill>('POST', `/api/me/bills/${billId}/slip`, 'resident', { slipUrl }),
  repairs: () => request<RepairTicket[]>('GET', '/api/me/repairs', 'resident'),
  createRepair: (r: NewRepairInput) =>
    request<RepairTicket>('POST', '/api/me/repairs', 'resident', r),
  cancelRepair: (id: string) => request<RepairTicket>('POST', `/api/me/repairs/${id}/cancel`, 'resident'),
  availableRooms: () => request<Room[]>('GET', '/api/me/available-rooms', 'resident'),
  bookings: () => request<DormBooking[]>('GET', '/api/me/bookings', 'resident'),
  createBooking: (b: NewBookingInput) => request<DormBooking>('POST', '/api/me/bookings', 'resident', b),
  parcels: () => request<UserParcel[]>('GET', '/api/me/parcels', 'resident'),
  notices: () => request<DormNotice[]>('GET', '/api/me/notices', 'resident'), // แต่ละรายการมี isRead
  /** ตั้งว่าอ่านประกาศแล้ว (เรียกตอนผู้ใช้เปิดอ่าน) ถ้าไม่เรียก isRead จะเป็น false ตลอด */
  markNoticeRead: (id: string) => request<{ ok: true }>('POST', `/api/me/notices/${id}/read`, 'resident'),
  chat: () => request<{ conversation: ChatConversation; messages: ChatMessage[] }>('GET', '/api/me/chat', 'resident'),
  sendChat: (text: string, imageUrl?: string, category?: ChatMessage['category']) =>
    request<ChatMessage>('POST', '/api/me/chat/messages', 'resident', { text, imageUrl, category }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: true }>('POST', '/api/auth/change-password', 'resident', { currentPassword, newPassword }),
};

// ---------------- ลืมรหัสผ่าน (ไม่ต้องล็อกอิน) ----------------
export const recovery = {
  /** ขั้นที่ 1: ส่ง รหัสนักศึกษา + เลขห้อง + เบอร์โทร ถ้าตรงจะได้ resetToken (อายุ 10 นาที ใช้ได้ครั้งเดียว) ไม่ตรง = ApiError 404 */
  verifyIdentity: (v: { studentId: string; roomNumber: string; phone: string }) =>
    request<{ ok: true; resetToken: string }>('POST', '/api/auth/verify-reset-identity', undefined, v),
  /** ขั้นที่ 2: ตั้งรหัสใหม่ (เก็บ resetToken ไว้ใน state ของหน้า ไม่ต้องเก็บลง localStorage) */
  resetPassword: (resetToken: string, newPassword: string) =>
    request<{ ok: true }>('POST', '/api/auth/reset-password', undefined, { resetToken, newPassword }),
};

/** อัปโหลดรูป (สลิป/รูปในแชท) คืน path เช่น "/uploads/xxxx.png" นำไปส่งต่อใน submitSlip/sendChat */
export async function upload(file: File, role: Role): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_URL}/api/uploads`, {
    method: 'POST', headers: { Authorization: `Bearer ${auth.get(role) ?? ''}` }, body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'อัปโหลดไม่สำเร็จ');
  return data.url as string;
}

/** แปลง path จากเซิร์ฟเวอร์ ("/uploads/..") เป็น URL เต็มสำหรับใส่ใน <img src> */
export const assetUrl = (p?: string) => (p ? (p.startsWith('http') ? p : API_URL + p) : undefined);

export const publicInfo = () => request<{ dormName: string; contactPhone: string }>('GET', '/api/auth/public-info');
