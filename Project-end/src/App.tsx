import { useState, useEffect, useCallback, useRef } from 'react';
import type { 
  AdminPage, 
  UserPage, 
  PortalMode, 
  Room, 
  UtilityBill, 
  RepairTicket, 
  RoomStatus, 
  UserParcel,
  ChatConversation,
  ChatMessage,
  Resident,
  DormNotice,
  DormBooking,
  SystemUser
} from './types';
import { admin, me, auth, ApiError, type CreateUserInput, type NewBookingInput, type RepairReportInput, type UpdateUserInput } from './api';
import { findRoute, resolveRouteFromPathname } from './pagePaths';
import { AdminLogin } from './components/Login';
import { AdminLayout } from './components/AdminLayout';
import { DashboardView } from './components/views/DashboardView';
import { RoomsView } from './components/views/RoomsView';
import type { ResidentInput } from './components/views/RoomsView';
import { ResidentsView } from './components/views/ResidentsView';
import { UsersView } from './components/views/UsersView';
import { BookingsView } from './components/views/BookingsView';
import { BillingView } from './components/views/BillingView';
import type { NewBillInput } from './components/views/BillingView';
import { RepairsView } from './components/views/RepairsView';
import { AdminChatView } from './components/views/AdminChatView';
import { LineNotifyView } from './components/views/LineNotifyView';
import { SettingsView } from './components/views/SettingsView';

// User / Student Portal Components
import { UserLayout } from './components/user/UserLayout';
import { UserHomeView } from './components/user/UserHomeView';
import { UserBookingView } from './components/user/UserBookingView';
import { UserBillingView } from './components/user/UserBillingView';
import { UserRepairsView } from './components/user/UserRepairsView';
import { UserParcelsView } from './components/user/UserParcelsView';
import { UserChatView } from './components/user/UserChatView';
import { UserNoticesView } from './components/user/UserNoticesView';
import { UserProfileView } from './components/user/UserProfileView';

function getInitialNavigation() {
  const resolved = resolveRouteFromPathname(window.location.pathname);
  if (resolved.portalMode === 'admin' && resolved.page !== 'login' && !auth.get('admin')) {
    return {
      portalMode: 'admin' as PortalMode,
      adminPage: 'login' as AdminPage,
      userPage: 'home' as UserPage,
      pendingAdminPage: resolved.page,
    };
  }
  return {
    portalMode: resolved.portalMode,
    adminPage: (resolved.portalMode === 'admin' ? resolved.page : (auth.get('admin') ? 'dashboard' : 'login')) as AdminPage,
    userPage: (resolved.portalMode === 'user' ? resolved.page : 'home') as UserPage,
    pendingAdminPage: null as AdminPage | null,
  };
}

export function App() {
  const [initialNav] = useState(getInitialNavigation);
  const [portalMode, setPortalMode] = useState<PortalMode>(initialNav.portalMode);
  const [adminPage, setAdminPage] = useState<AdminPage>(initialNav.adminPage);
  const [userPage, setUserPage] = useState<UserPage>(initialNav.userPage);
  const pendingAdminPageRef = useRef<AdminPage | null>(initialNav.pendingAdminPage);

  const navigate = useCallback(
    (mode: PortalMode, page: AdminPage | UserPage, options?: { replace?: boolean }) => {
      let targetPage = page;
      if (mode === 'admin' && targetPage !== 'login' && !auth.get('admin')) {
        pendingAdminPageRef.current = targetPage as AdminPage;
        targetPage = 'login';
      }

      const route = findRoute(mode, targetPage);
      setPortalMode(route.portalMode);
      if (route.portalMode === 'admin') {
        setAdminPage(route.page);
      } else {
        setUserPage(route.page);
      }

      if (window.location.pathname !== route.path) {
        const method = options?.replace ? 'replaceState' : 'pushState';
        window.history[method]({ portalMode: route.portalMode, page: route.page }, '', route.path);
      }
    },
    []
  );

  // ซิงค์ URL และ Title ให้ตรงกับไฟล์ของหน้าปัจจุบันเสมอ
  useEffect(() => {
    const activePage = portalMode === 'admin' ? adminPage : userPage;
    const activeRoute = findRoute(portalMode, activePage);
    if (window.location.pathname !== activeRoute.path) {
      window.history.replaceState({ portalMode: activeRoute.portalMode, page: activeRoute.page }, '', activeRoute.path);
    }
    document.title = `${activeRoute.label} (${activeRoute.filePath}) · Rmutt Residence`;
  }, [portalMode, adminPage, userPage]);

  // รองรับปุ่ม Back / Forward ของเบราว์เซอร์
  useEffect(() => {
    const handlePopState = () => {
      const resolved = resolveRouteFromPathname(window.location.pathname);
      if (resolved.portalMode === 'admin' && resolved.page !== 'login' && !auth.get('admin')) {
        pendingAdminPageRef.current = resolved.page;
        const loginRoute = findRoute('admin', 'login');
        setPortalMode('admin');
        setAdminPage('login');
        window.history.replaceState({ portalMode: 'admin', page: 'login' }, '', loginRoute.path);
        return;
      }
      setPortalMode(resolved.portalMode);
      if (resolved.portalMode === 'admin') {
        setAdminPage(resolved.page);
      } else {
        setUserPage(resolved.page);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // State ข้อมูลจากฐานข้อมูลจริง
  const [residents, setResidents] = useState<Resident[]>([]);
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>([]);
  const [usersLocalMode, setUsersLocalMode] = useState(false);
  const [currentResident, setCurrentResident] = useState<Resident | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<DormBooking[]>([]);
  const [bills, setBills] = useState<UtilityBill[]>([]);
  const [repairs, setRepairs] = useState<RepairTicket[]>([]);
  const [notices, setNotices] = useState<DormNotice[]>([]);
  const [parcels, setParcels] = useState<UserParcel[]>([]);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeVerificationBill, setActiveVerificationBill] = useState<UtilityBill | null>(null);

  const showError = (err: unknown) => {
    alert(err instanceof ApiError ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
  };

  const FRONTEND_USERS_STORAGE_KEY = 'rmutt_frontend_users';

  const buildFallbackUsers = (resList: Resident[]): SystemUser[] => {
    try {
      const cached = localStorage.getItem(FRONTEND_USERS_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as SystemUser[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore invalid JSON
    }

    const adminSeed: SystemUser = {
      id: 'admin-1',
      username: 'admin.niva',
      fullName: 'อ.ณัฐวุฒิ วิจิตรสกล',
      role: 'superadmin',
      phone: '02-123-4567',
      email: 'admin.niva@rmutt.ac.th',
      status: 'active',
      createdAt: '2026-01-01',
    };

    const residentSeeds: SystemUser[] = resList.map((r) => ({
      id: `res-${r.id}`,
      username: r.studentId || r.id,
      fullName: r.name,
      role: 'resident',
      roomNumber: r.roomNumber,
      faculty: r.faculty,
      gender: r.gender,
      phone: r.phone,
      email: r.email,
      emergencyContact: r.emergencyContact,
      status: 'active',
      createdAt: r.checkInDate || '2026-01-01',
    }));

    return [adminSeed, ...residentSeeds];
  };

  const persistLocalUsers = (list: SystemUser[]) => {
    try {
      localStorage.setItem(FRONTEND_USERS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  };

  // โหลดข้อมูลฝั่ง Admin
  const loadAdminData = useCallback(async () => {
    if (!auth.get('admin')) return;
    try {
      const [rms, resList, bks, bls, rps, prcs, ntcs, convs] = await Promise.all([
        admin.rooms(),
        admin.residents(),
        admin.bookings().catch(() => [] as DormBooking[]),
        admin.bills(),
        admin.repairs(),
        admin.parcels(),
        admin.notices(),
        admin.conversations(),
      ]);
      setRooms(rms);
      setResidents(resList);
      setBookings((prev) => (bks.length > 0 ? bks : prev));
      setBills(bls);
      setRepairs(rps);
      setParcels(prcs);
      setNotices(ntcs);
      setConversations(convs);

      // โหลดบัญชีผู้ใช้ (ถ้าหลังบ้านยังไม่เปิดเส้นทาง /api/users ใช้ข้อมูลจำลองฝั่งหน้าบ้าน)
      try {
        const apiUsers = await admin.users();
        setSystemUsers(apiUsers);
        setUsersLocalMode(false);
      } catch {
        setSystemUsers(buildFallbackUsers(resList));
        setUsersLocalMode(true);
      }

      // ดึงข้อความแชททั้งหมดมารวมไว้ให้ AdminChatView ใช้งาน
      const msgArrays = await Promise.all(convs.map((c) => admin.chatMessages(c.id)));
      setMessages(msgArrays.flat());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('admin', 'login', { replace: true });
      } else {
        console.error(err);
      }
    }
  }, [navigate]);

  // โหลดข้อมูลฝั่ง User / Resident (ล็อกอินอัตโนมัติด้วยรหัสนักศึกษาตัวอย่างหากยังไม่มี token)
  const loadUserData = useCallback(async () => {
    try {
      if (!auth.get('resident')) {
        await me.login('660000000001', '660000000001', true);
      }
      const [prof, bks, bls, rps, prcs, ntcs, chatData] = await Promise.all([
        me.profile(),
        me.bookings().catch(() => [] as DormBooking[]),
        me.bills(),
        me.repairs(),
        me.parcels(),
        me.notices(),
        me.chat(),
      ]);
      setCurrentResident(prof);
      setBookings((prev) => (bks.length > 0 ? bks : prev));
      setBills(bls);
      setRepairs(rps);
      setParcels(prcs);
      setNotices(ntcs);
      setMessages(chatData.messages);

      // ดึงรายชื่อผู้พักคนอื่นไว้สำหรับปุ่มสลับผู้เช่าทดสอบ
      if (auth.get('admin')) {
        admin.residents().then(setResidents).catch(() => {});
      }
    } catch (err) {
      console.error('โหลดข้อมูลผู้พักไม่สำเร็จ:', err);
    }
  }, []);

  useEffect(() => {
    if (portalMode === 'admin' && adminPage !== 'login') {
      loadAdminData();
    } else if (portalMode === 'user') {
      loadUserData();
    }
  }, [portalMode, adminPage, loadAdminData, loadUserData]);

  // สลับบัญชีผู้เช่าจากเมนู UserLayout
  const handleSwitchResident = async (residentId: string) => {
    const target = residents.find((r) => r.id === residentId);
    if (!target?.studentId) return;
    try {
      await me.login(target.studentId, target.studentId, true);
      await loadUserData();
    } catch (err) {
      showError(err);
    }
  };

  // ---------------- Admin Actions ----------------
  const handleUpdateRoomStatus = async (roomId: string, newStatus: RoomStatus) => {
    try {
      if (newStatus === 'vacant') {
        await admin.vacateRoom(roomId);
      } else {
        await admin.updateRoomStatus(roomId, newStatus);
      }
      await loadAdminData();
    } catch (err) {
      showError(err);
    }
  };

  const handleAssignResident = async (roomId: string, resident: ResidentInput) => {
    try {
      await admin.assignResident(roomId, resident);
      await loadAdminData();
    } catch (err) {
      showError(err);
    }
  };

  const handleApproveBooking = async (
    bookingId: string,
    body: { assignedRoomNumber?: string; adminNote?: string }
  ) => {
    try {
      const updated = await admin.approveBooking(bookingId, body);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      await loadAdminData();
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'approved',
                  assignedRoomNumber: body.assignedRoomNumber || b.preferredRoomNumber || b.previousRoomNumber,
                  adminNote: body.adminNote,
                  receivedBy: 'เจ้าหน้าที่หอพัก (รอเชื่อม API)',
                  receivedAt: new Date().toLocaleDateString('th-TH'),
                }
              : b
          )
        );
        return;
      }
      showError(err);
    }
  };

  const handleRejectBooking = async (bookingId: string, adminNote?: string) => {
    try {
      const updated = await admin.rejectBooking(bookingId, adminNote);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'rejected',
                  adminNote: adminNote || 'ไม่ผ่านเงื่อนไขการจอง',
                  receivedBy: 'เจ้าหน้าที่หอพัก (รอเชื่อม API)',
                  receivedAt: new Date().toLocaleDateString('th-TH'),
                }
              : b
          )
        );
        return;
      }
      showError(err);
    }
  };

  const handleCreateBill = async (bill: NewBillInput) => {
    try {
      const created = await admin.createBill(bill);
      setBills((prev) => [created, ...prev]);
    } catch (err) {
      showError(err);
    }
  };

  const handleApproveBill = async (billId: string) => {
    try {
      const updated = await admin.approveBill(billId);
      setBills((prev) => prev.map((b) => (b.id === billId ? updated : b)));
    } catch (err) {
      showError(err);
    }
  };

  const handleRejectBill = async (billId: string) => {
    try {
      const updated = await admin.rejectBill(billId);
      setBills((prev) => prev.map((b) => (b.id === billId ? updated : b)));
    } catch (err) {
      showError(err);
    }
  };

  const handleSelectBillForVerification = (bill: UtilityBill) => {
    setActiveVerificationBill(bill);
    navigate('admin', 'billing');
  };

  const handleAssignTechnician = async (ticketId: string, techName: string) => {
    try {
      const updated = await admin.assignTechnician(ticketId, techName);
      setRepairs((prev) =>
        prev.map((r) => (r.id === ticketId ? { ...r, ...updated, receivedBy: updated.receivedBy || 'เจ้าหน้าที่หอพัก' } : r))
      );
    } catch (err) {
      showError(err);
    }
  };

  const handleSubmitRepairReport = async (ticketId: string, report: RepairReportInput) => {
    try {
      const updated = await admin.submitRepairReport(ticketId, report);
      setRepairs((prev) => prev.map((r) => (r.id === ticketId ? { ...r, ...updated } : r)));
    } catch (err) {
      // กรณีฝั่งหลังบ้านยังไม่ได้เพิ่มเส้นทาง /report ให้บันทึกสถานะเดิมและอัปเดตผลใน state หน้าบ้านไว้ก่อน
      if (err instanceof ApiError && err.status === 404) {
        if (report.repairResult === 'completed') {
          await admin.updateRepairStatus(ticketId, 'completed').catch(() => null);
        }
        setRepairs((prev) =>
          prev.map((r) =>
            r.id === ticketId
              ? {
                  ...r,
                  repairVisitDate: report.repairVisitDate,
                  repairResult: report.repairResult,
                  incompleteReason: report.repairResult === 'incomplete' ? report.incompleteReason : undefined,
                  technician: report.technician || r.technician,
                  status: report.repairResult === 'completed' ? 'completed' : 'in_progress',
                  completedAt: report.repairResult === 'completed' ? new Date().toLocaleDateString('th-TH') : undefined,
                }
              : r
          )
        );
        return;
      }
      showError(err);
    }
  };

  // ---------------- User Account Management (Admin) ----------------
  const handleCreateSystemUser = async (input: CreateUserInput) => {
    try {
      const created = await admin.createUser(input);
      setSystemUsers((prev) => [created, ...prev]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        if (systemUsers.some((u) => u.username.toLowerCase() === input.username.toLowerCase())) {
          throw new Error(`รหัส/Username "${input.username}" มีอยู่ในระบบแล้ว`);
        }
        const created: SystemUser = {
          id: `local-user-${Date.now()}`,
          username: input.username,
          fullName: input.fullName,
          role: input.role,
          roomNumber: input.roomNumber,
          faculty: input.faculty,
          gender: input.gender,
          phone: input.phone,
          email: input.email,
          emergencyContact: input.emergencyContact,
          status: input.status ?? 'active',
          createdAt: new Date().toISOString().slice(0, 10),
        };
        setSystemUsers((prev) => {
          const next = [created, ...prev];
          persistLocalUsers(next);
          return next;
        });
        return;
      }
      throw err;
    }
  };

  const handleUpdateSystemUser = async (id: string, input: UpdateUserInput) => {
    try {
      const updated = await admin.updateUser(id, input);
      setSystemUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setSystemUsers((prev) => {
          const next = prev.map((u) =>
            u.id === id
              ? {
                  ...u,
                  username: input.username ?? u.username,
                  fullName: input.fullName ?? u.fullName,
                  role: input.role ?? u.role,
                  roomNumber: input.role === 'resident' ? input.roomNumber : undefined,
                  faculty: input.role === 'resident' ? input.faculty : undefined,
                  gender: input.role === 'resident' ? input.gender : undefined,
                  phone: input.phone ?? u.phone,
                  email: input.email ?? u.email,
                  emergencyContact: input.role === 'resident' ? input.emergencyContact : undefined,
                  status: input.status ?? u.status,
                }
              : u,
          );
          persistLocalUsers(next);
          return next;
        });
        return;
      }
      throw err;
    }
  };

  const handleToggleSystemUserStatus = async (id: string, status: 'active' | 'inactive') => {
    try {
      const updated = await admin.toggleUserStatus(id, status);
      setSystemUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setSystemUsers((prev) => {
          const next = prev.map((u) => (u.id === id ? { ...u, status } : u));
          persistLocalUsers(next);
          return next;
        });
        return;
      }
      showError(err);
    }
  };

  const handleResetSystemUserPassword = async (id: string, newPassword?: string) => {
    try {
      await admin.resetUserPassword(id, newPassword);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        return;
      }
      showError(err);
    }
  };

  const handleDeleteSystemUser = async (id: string) => {
    try {
      await admin.deleteUser(id);
      setSystemUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setSystemUsers((prev) => {
          const next = prev.filter((u) => u.id !== id);
          persistLocalUsers(next);
          return next;
        });
        return;
      }
      showError(err);
    }
  };

  // ---------------- User / Student Actions ----------------
  const handleUserCreateBooking = async (input: NewBookingInput): Promise<DormBooking> => {
    try {
      const created = await me.createBooking(input);
      setBookings((prev) => [created, ...prev]);
      return created;
    } catch (err) {
      // กรณีหลังบ้านยังไม่เปิด API ใบจอง ให้สร้างรายการตัวอย่างในหน้าบ้านเพื่อใช้งาน/ทดสอบฟอร์มได้ทันที
      if (err instanceof ApiError && err.status === 404) {
        const localBooking: DormBooking = {
          id: `local-${Date.now()}`,
          bookingNo: `BK-${String(bookings.length + 1).padStart(5, '0')}`,
          studentId: input.studentId || currentResident?.studentId || '',
          prefix: input.prefix,
          firstName: input.firstName,
          lastName: input.lastName,
          age: input.age,
          religion: input.religion,
          yearLevel: input.yearLevel,
          programYears: input.programYears,
          faculty: input.faculty,
          department: input.department,
          major: input.major || '',
          phone: input.phone,
          houseNo: input.houseNo,
          moo: input.moo || '',
          village: input.village || '',
          soi: input.soi || '',
          road: input.road || '',
          subdistrict: input.subdistrict,
          district: input.district,
          province: input.province,
          postalCode: input.postalCode,
          occupancyType: input.occupancyType,
          roommateName: input.roommateName,
          isRenewal: input.isRenewal,
          previousRoomNumber: input.previousRoomNumber,
          preferredRoomType: input.preferredRoomType,
          preferredRoomNumber: input.preferredRoomNumber,
          bookingFee: 2800,
          slipUrl: input.slipUrl,
          agreedTerms: true,
          status: 'pending',
          createdAt: new Date().toLocaleDateString('th-TH'),
        };
        setBookings((prev) => [localBooking, ...prev]);
        return localBooking;
      }
      throw err;
    }
  };

  const handleUserSubmitSlip = async (billId: string, slipUrl: string) => {
    try {
      const updated = await me.submitSlip(billId, slipUrl);
      setBills((prev) => prev.map((b) => (b.id === billId ? updated : b)));
    } catch (err) {
      showError(err);
    }
  };

  const handleUserSubmitRepair = async (newTicketData: Partial<RepairTicket>) => {
    try {
      const created = await me.createRepair({
        bookNo: newTicketData.bookNo || '121',
        contactPhone: newTicketData.contactPhone,
        category: newTicketData.category || 'เครื่องปรับอากาศ',
        title: newTicketData.title || 'แจ้งซ่อมอุปกรณ์',
        items: newTicketData.items,
        description: newTicketData.description || '',
        priority: newTicketData.priority || 'ปกติ',
        preferredDate: newTicketData.preferredDate,
        preferredTime: newTicketData.preferredTime,
        entryPermission: newTicketData.entryPermission || 'owner_open',
      });
      const merged: RepairTicket = {
        ...created,
        bookNo: created.bookNo || newTicketData.bookNo || '121',
        contactPhone: created.contactPhone || newTicketData.contactPhone,
        items: created.items && created.items.length > 0 ? created.items : newTicketData.items,
        preferredDate: created.preferredDate || newTicketData.preferredDate,
        preferredTime: created.preferredTime || newTicketData.preferredTime,
        entryPermission: created.entryPermission || newTicketData.entryPermission || 'owner_open',
      };
      setRepairs((prev) => [merged, ...prev]);
    } catch (err) {
      showError(err);
    }
  };

  const handlePickupParcel = async (parcelId: string) => {
    try {
      const updated = await admin.pickupParcel(parcelId);
      setParcels((prev) => prev.map((p) => (p.id === parcelId ? updated : p)));
    } catch (err) {
      showError(err);
    }
  };

  // ---------------- Chat Actions ----------------
  const handleAdminSendMessage = async (roomNumber: string, text: string, imageUrl?: string) => {
    const conv = conversations.find((c) => c.roomNumber === roomNumber);
    if (!conv) return;
    try {
      const sent = await admin.sendChat(conv.id, text, imageUrl);
      setMessages((prev) => [...prev, sent]);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? { ...c, lastMessage: text || '[รูปภาพ]', lastTime: sent.timeFormatted }
            : c
        )
      );
    } catch (err) {
      showError(err);
    }
  };

  const handleUserSendMessage = async (text: string, imageUrl?: string) => {
    try {
      const sent = await me.sendChat(text, imageUrl);
      setMessages((prev) => [...prev, sent]);
    } catch (err) {
      showError(err);
    }
  };

  const handleUpdateConversationStatus = async (convId: string, status: 'open' | 'resolved') => {
    try {
      const updated = await admin.resolveChat(convId, status);
      setConversations((prev) => prev.map((c) => (c.id === convId ? updated : c)));
    } catch (err) {
      showError(err);
    }
  };

  const activeResident: Resident = currentResident || {
    id: 'loading',
    studentId: '660000000001',
    name: 'กำลังโหลดข้อมูล...',
    gender: 'ชาย',
    faculty: '-',
    roomNumber: '-',
    phone: '-',
    email: '-',
    checkInDate: '-',
    contractEndDate: '-',
    emergencyContact: '-',
  };

  const currentResidentBill = bills.find((b) => b.roomNumber === activeResident.roomNumber) || bills[0];

  return (
    <>
      {portalMode === 'admin' ? (
        /* ======================== ADMIN PORTAL ======================== */
        adminPage === 'login' ? (
          <AdminLogin
            onLoginSuccess={(role) => {
              if (role === 'admin') {
                const target = pendingAdminPageRef.current ?? 'dashboard';
                pendingAdminPageRef.current = null;
                navigate('admin', target);
              } else {
                pendingAdminPageRef.current = null;
                navigate('user', 'home');
              }
            }}
          />
        ) : (
          <AdminLayout
            currentPage={adminPage}
            onNavigate={(page) => navigate('admin', page)}
            onLogout={() => {
              admin.logout();
              navigate('admin', 'login');
            }}
          >
            {adminPage === 'dashboard' && (
              <DashboardView
                rooms={rooms}
                bills={bills}
                repairs={repairs}
                onNavigate={(page) => navigate('admin', page)}
                onSelectBillForVerification={handleSelectBillForVerification}
              />
            )}

            {adminPage === 'rooms' && (
              <RoomsView
                rooms={rooms}
                onUpdateRoomStatus={handleUpdateRoomStatus}
                onAssignResident={handleAssignResident}
              />
            )}

            {adminPage === 'residents' && (
              <ResidentsView residents={residents} />
            )}

            {adminPage === 'users' && (
              <UsersView
                users={systemUsers}
                rooms={rooms}
                isLocalMode={usersLocalMode}
                onCreateUser={handleCreateSystemUser}
                onUpdateUser={handleUpdateSystemUser}
                onToggleStatus={handleToggleSystemUserStatus}
                onResetPassword={handleResetSystemUserPassword}
                onDeleteUser={handleDeleteSystemUser}
              />
            )}

            {adminPage === 'bookings' && (
              <BookingsView
                bookings={bookings}
                rooms={rooms}
                onApproveBooking={handleApproveBooking}
                onRejectBooking={handleRejectBooking}
              />
            )}

            {adminPage === 'billing' && (
              <BillingView
                bills={bills}
                onApproveBill={handleApproveBill}
                onRejectBill={handleRejectBill}
                onCreateBill={handleCreateBill}
                activeVerificationBill={activeVerificationBill}
                onCloseVerificationModal={() => setActiveVerificationBill(null)}
              />
            )}

            {adminPage === 'repairs' && (
              <RepairsView
                repairs={repairs}
                onAssignTechnician={handleAssignTechnician}
                onSubmitRepairReport={handleSubmitRepairReport}
              />
            )}

            {adminPage === 'chat' && (
              <AdminChatView
                conversations={conversations}
                messages={messages}
                onSendMessage={handleAdminSendMessage}
                onUpdateConversationStatus={handleUpdateConversationStatus}
                residents={residents}
                bills={bills}
                repairs={repairs}
                onNavigateToRoom={() => navigate('admin', 'rooms')}
                onNavigateToBill={() => navigate('admin', 'billing')}
                onNavigateToRepair={() => navigate('admin', 'repairs')}
              />
            )}

            {adminPage === 'notices' && <LineNotifyView />}

            {adminPage === 'settings' && <SettingsView />}
          </AdminLayout>
        )
      ) : (
        /* ======================== USER / STUDENT PORTAL ======================== */
        <UserLayout
          currentPage={userPage}
          onNavigate={(page) => navigate('user', page)}
          currentResident={activeResident}
          onSwitchResident={handleSwitchResident}
          allResidents={residents.length > 0 ? residents : [activeResident]}
          currentBill={currentResidentBill}
          parcels={parcels}
          onSwitchToAdmin={() => {
            navigate('admin', auth.get('admin') ? 'dashboard' : 'login');
          }}
        >
          {userPage === 'home' && (
            <UserHomeView
              resident={activeResident}
              bill={currentResidentBill}
              repairs={repairs}
              parcels={parcels}
              notices={notices}
              onNavigate={(page) => navigate('user', page)}
              onOpenDigitalPass={() => {
                const qrBtn = document.querySelector('.topbar-qr-pass-btn') as HTMLElement;
                if (qrBtn) qrBtn.click();
              }}
            />
          )}

          {userPage === 'booking' && (
            <UserBookingView
              resident={activeResident}
              bookings={bookings}
              onCreateBooking={handleUserCreateBooking}
            />
          )}

          {userPage === 'billing' && (
            <UserBillingView
              resident={activeResident}
              bill={currentResidentBill}
              onSubmitSlip={handleUserSubmitSlip}
            />
          )}

          {userPage === 'repairs' && (
            <UserRepairsView
              resident={activeResident}
              repairs={repairs}
              onSubmitTicket={handleUserSubmitRepair}
            />
          )}

          {userPage === 'parcels' && (
            <UserParcelsView
              resident={activeResident}
              parcels={parcels}
              onPickupParcel={handlePickupParcel}
            />
          )}

          {userPage === 'chat' && (
            <UserChatView
              resident={activeResident}
              messages={messages}
              onSendMessage={handleUserSendMessage}
            />
          )}

          {userPage === 'notices' && <UserNoticesView notices={notices} />}

          {userPage === 'profile' && (
            <UserProfileView
              resident={activeResident}
              onSwitchToAdmin={() => {
                navigate('admin', auth.get('admin') ? 'dashboard' : 'login');
              }}
            />
          )}
        </UserLayout>
      )}
    </>
  );
}

export default App;