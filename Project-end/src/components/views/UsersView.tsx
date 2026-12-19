import React, { useState } from 'react';
import {
  UserPlus,
  Search,
  Shield,
  ShieldCheck,
  User,
  Edit3,
  KeyRound,
  Power,
  Trash2,
  X,
  Check,
  Eye,
  EyeOff,
  Phone,
  Info,
} from 'lucide-react';
import type { Room, SystemUser, SystemUserRole } from '../../types';
import type { CreateUserInput, UpdateUserInput } from '../../api';

interface UsersViewProps {
  users: SystemUser[];
  rooms: Room[];
  isLocalMode: boolean;
  onCreateUser: (input: CreateUserInput) => Promise<void>;
  onUpdateUser: (id: string, input: UpdateUserInput) => Promise<void>;
  onToggleStatus: (id: string, status: 'active' | 'inactive') => Promise<void>;
  onResetPassword: (id: string, newPassword?: string) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
}

const ROLE_META: Record<
  SystemUserRole,
  { label: string; badgeBg: string; badgeColor: string; icon: React.ComponentType<{ size?: number }> }
> = {
  resident: {
    label: 'นักศึกษา (User)',
    badgeBg: '#eff6ff',
    badgeColor: '#1d4ed8',
    icon: User,
  },
  admin: {
    label: 'เจ้าหน้าที่ (Admin)',
    badgeBg: '#ecfdf5',
    badgeColor: '#047857',
    icon: Shield,
  },
  superadmin: {
    label: 'Super Admin',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    icon: ShieldCheck,
  },
};

const FACULTIES = [
  'วิศวกรรมศาสตร์',
  'บริหารธุรกิจ',
  'วิทยาศาสตร์และเทคโนโลยี',
  'ศิลปศาสตร์',
  'เทคโนโลยีคหกรรมศาสตร์',
  'ครุศาสตร์อุตสาหกรรม',
  'สถาปัตยกรรมศาสตร์',
  'ศิลปกรรมศาสตร์',
  'เทคโนโลยีการเกษตร',
];

export const UsersView: React.FC<UsersViewProps> = ({
  users,
  rooms,
  isLocalMode,
  onCreateUser,
  onUpdateUser,
  onToggleStatus,
  onResetPassword,
  onDeleteUser,
}) => {
  const [roleFilter, setRoleFilter] = useState<SystemUserRole | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal เพิ่ม / แก้ไข User
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [role, setRole] = useState<SystemUserRole>('resident');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'ชาย' | 'หญิง'>('ชาย');
  const [roomNumber, setRoomNumber] = useState('');
  const [faculty, setFaculty] = useState(FACULTIES[0]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const vacantRooms = rooms.filter((r) => r.status === 'vacant');

  const openCreateModal = () => {
    setEditingUser(null);
    setFormError('');
    setShowPassword(false);
    setRole('resident');
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setFullName('');
    setGender('ชาย');
    setRoomNumber('');
    setFaculty(FACULTIES[0]);
    setPhone('');
    setEmail('');
    setEmergencyContact('');
    setStatus('active');
    setShowModal(true);
  };

  const openEditModal = (u: SystemUser) => {
    setEditingUser(u);
    setFormError('');
    setShowPassword(false);
    setRole(u.role);
    setUsername(u.username);
    setPassword('');
    setConfirmPassword('');
    setFullName(u.fullName);
    setGender(u.gender || 'ชาย');
    setRoomNumber(u.roomNumber || '');
    setFaculty(u.faculty || FACULTIES[0]);
    setPhone(u.phone);
    setEmail(u.email);
    setEmergencyContact(u.emergencyContact || '');
    setStatus(u.status);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanUsername = username.trim();
    const cleanName = fullName.trim();
    if (!cleanUsername) return setFormError('กรุณากรอกรหัสนักศึกษา หรือ Username');
    if (!cleanName) return setFormError('กรุณากรอกชื่อ-นามสกุล');
    if (!phone.trim()) return setFormError('กรุณากรอกเบอร์โทรศัพท์');

    if (!editingUser) {
      if (password.length < 6) {
        return setFormError('รหัสผ่านเริ่มต้นต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      }
      if (password !== confirmPassword) {
        return setFormError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      }
    } else if (password && password !== confirmPassword) {
      return setFormError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
    }

    setIsSaving(true);
    try {
      const payloadCommon = {
        username: cleanUsername,
        fullName: cleanName,
        role,
        gender: role === 'resident' ? gender : undefined,
        roomNumber: role === 'resident' && roomNumber ? roomNumber : undefined,
        faculty: role === 'resident' ? faculty : undefined,
        phone: phone.trim(),
        email: email.trim(),
        emergencyContact: role === 'resident' ? emergencyContact.trim() || undefined : undefined,
        status,
      };

      if (editingUser) {
        await onUpdateUser(editingUser.id, {
          ...payloadCommon,
          ...(password ? { password } : {}),
        });
      } else {
        await onCreateUser({
          ...payloadCommon,
          password,
        });
      }
      setShowModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'บันทึกข้อมูลผู้ใช้งานไม่สำเร็จ');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetPassword = async (u: SystemUser) => {
    const suggested = u.role === 'resident' ? u.username : 'admin1234';
    const nextPw = window.prompt(
      `กำหนดรหัสผ่านใหม่สำหรับ "${u.fullName}" (${u.username}):`,
      suggested,
    );
    if (nextPw === null) return;
    if (nextPw.trim().length < 6) {
      alert('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }
    await onResetPassword(u.id, nextPw.trim());
    alert(`รีเซ็ตรหัสผ่านของ ${u.username} เรียบร้อยแล้ว`);
  };

  const handleDelete = async (u: SystemUser) => {
    if (!window.confirm(`ยืนยันลบบัญชีผู้ใช้ "${u.fullName}" (${u.username}) ออกจากระบบ?`)) {
      return;
    }
    await onDeleteUser(u.id);
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const match =
        u.username.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.roomNumber || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const residentCount = users.filter((u) => u.role === 'resident').length;
  const adminCount = users.filter((u) => u.role === 'admin').length;
  const superAdminCount = users.filter((u) => u.role === 'superadmin').length;

  return (
    <div className="residents-view-container">
      {/* Header */}
      <div className="view-header-row">
        <div>
          <h2 className="view-title">จัดการบัญชีผู้ใช้งาน (User Management)</h2>
          <p className="view-subtitle">
            เพิ่ม แก้ไข ระงับบัญชี และกำหนดสิทธิ์การใช้งานทั้งฝั่งนักศึกษา (User), เจ้าหน้าที่ (Admin) และ Super Admin
          </p>
        </div>
        <div className="view-header-actions">
          <button type="button" className="add-room-btn" onClick={openCreateModal}>
            <UserPlus size={16} />
            <span>เพิ่มผู้ใช้งานใหม่</span>
          </button>
        </div>
      </div>

      {isLocalMode && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1e40af',
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '13px',
            marginBottom: '16px',
          }}
        >
          <Info size={16} className="flex-shrink-0" />
          <span>
            โหมดหน้าบ้าน (รอเชื่อม Backend API <code>/api/users</code>) — บัญชีที่เพิ่มหรือแก้ไขจะบันทึกชั่วคราวในเบราว์เซอร์และพร้อมเชื่อมฐานข้อมูลจริงทันทีเมื่อหลังบ้านพร้อม
          </span>
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="kpi-grid" style={{ marginBottom: '20px' }}>
        <div className="kpi-card" onClick={() => setRoleFilter('all')}>
          <div className="kpi-header">
            <span className="kpi-label">บัญชีทั้งหมดในระบบ</span>
            <div className="kpi-icon-wrapper teal">
              <User size={20} />
            </div>
          </div>
          <div className="kpi-main-stat">
            <span className="kpi-value">{users.length}</span>
            <span className="kpi-unit">บัญชี</span>
          </div>
        </div>

        <div className="kpi-card" onClick={() => setRoleFilter('resident')}>
          <div className="kpi-header">
            <span className="kpi-label">นักศึกษา / ผู้พัก (User)</span>
            <div className="kpi-icon-wrapper emerald">
              <User size={20} />
            </div>
          </div>
          <div className="kpi-main-stat">
            <span className="kpi-value">{residentCount}</span>
            <span className="kpi-unit">คน</span>
          </div>
        </div>

        <div className="kpi-card" onClick={() => setRoleFilter('admin')}>
          <div className="kpi-header">
            <span className="kpi-label">เจ้าหน้าที่ (Admin)</span>
            <div className="kpi-icon-wrapper amber">
              <Shield size={20} />
            </div>
          </div>
          <div className="kpi-main-stat">
            <span className="kpi-value">{adminCount}</span>
            <span className="kpi-unit">คน</span>
          </div>
        </div>

        <div className="kpi-card" onClick={() => setRoleFilter('superadmin')}>
          <div className="kpi-header">
            <span className="kpi-label">ผู้ดูแลสูงสุด (Super Admin)</span>
            <div className="kpi-icon-wrapper rose">
              <ShieldCheck size={20} />
            </div>
          </div>
          <div className="kpi-main-stat">
            <span className="kpi-value">{superAdminCount}</span>
            <span className="kpi-unit">คน</span>
          </div>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="table-filter-bar">
        <div className="status-chips-group">
          <button
            type="button"
            className={`status-chip ${roleFilter === 'all' ? 'active' : ''}`}
            onClick={() => setRoleFilter('all')}
          >
            ทั้งหมด ({users.length})
          </button>
          <button
            type="button"
            className={`status-chip ${roleFilter === 'resident' ? 'active' : ''}`}
            onClick={() => setRoleFilter('resident')}
          >
            นักศึกษา ({residentCount})
          </button>
          <button
            type="button"
            className={`status-chip ${roleFilter === 'admin' ? 'active' : ''}`}
            onClick={() => setRoleFilter('admin')}
          >
            Admin ({adminCount})
          </button>
          <button
            type="button"
            className={`status-chip ${roleFilter === 'superadmin' ? 'active' : ''}`}
            onClick={() => setRoleFilter('superadmin')}
          >
            Super Admin ({superAdminCount})
          </button>
        </div>

        <div className="search-input-group">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="ค้นหารหัสนักศึกษา, Username, ชื่อ, ห้องพัก, อีเมล..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="table-search-input"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="table-responsive-wrapper">
        <table className="styled-data-table">
          <thead>
            <tr>
              <th>รหัส / Username</th>
              <th>ชื่อ-นามสกุล</th>
              <th>สิทธิ์การใช้งาน</th>
              <th>ห้องพัก / คณะ</th>
              <th>ติดต่อ</th>
              <th>สถานะ</th>
              <th style={{ textAlign: 'center' }}>จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                  ไม่พบข้อมูลผู้ใช้งานตามเงื่อนไขที่ค้นหา
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const meta = ROLE_META[u.role];
                const RoleIcon = meta.icon;
                return (
                  <tr key={u.id}>
                    <td>
                      <span className="font-mono font-semibold text-slate-800">{u.username}</span>
                    </td>
                    <td>
                      <div className="resident-identity">
                        <div className="res-name">{u.fullName}</div>
                        <div className="res-id">สร้างเมื่อ: {u.createdAt}</div>
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: meta.badgeBg,
                          color: meta.badgeColor,
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600,
                        }}
                      >
                        <RoleIcon size={13} />
                        <span>{meta.label}</span>
                      </span>
                    </td>
                    <td>
                      {u.role === 'resident' ? (
                        <div>
                          <span className="room-badge-table">
                            {u.roomNumber ? `ห้อง ${u.roomNumber}` : 'ยังไม่จัดสรรห้อง'}
                          </span>
                          {u.faculty && (
                            <div className="text-xs text-slate-500 mt-1">{u.faculty}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">สำนักงานหอพัก</span>
                      )}
                    </td>
                    <td>
                      <div className="contact-cell">
                        <Phone size={13} className="text-gray-400" />
                        <span>{u.phone || '-'}</span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono">{u.email || '-'}</div>
                    </td>
                    <td>
                      <span
                        className={`status-pill ${u.status === 'active' ? 'occupied' : 'maintenance'}`}
                      >
                        {u.status === 'active' ? 'เปิดใช้งาน' : 'ระงับชั่วคราว'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div className="table-action-btns" style={{ justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="btn-action-view"
                          title="แก้ไขข้อมูล"
                          onClick={() => openEditModal(u)}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-action-view"
                          title="รีเซ็ตรหัสผ่าน"
                          onClick={() => handleResetPassword(u)}
                        >
                          <KeyRound size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-action-view"
                          title={u.status === 'active' ? 'ระงับบัญชี' : 'เปิดใช้งานบัญชี'}
                          onClick={() =>
                            onToggleStatus(u.id, u.status === 'active' ? 'inactive' : 'active')
                          }
                        >
                          <Power size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-action-view"
                          style={{ color: '#dc2626' }}
                          title="ลบบัญชี"
                          onClick={() => handleDelete(u)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal เพิ่ม / แก้ไขผู้ใช้งาน */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div
            className="modal-container"
            style={{ maxWidth: '680px', width: '95%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <UserPlus size={22} />
                </div>
                <div>
                  <h3 className="modal-title">
                    {editingUser ? `แก้ไขบัญชีผู้ใช้ (${editingUser.username})` : 'เพิ่มผู้ใช้งานใหม่'}
                  </h3>
                  <p className="modal-sub">
                    กำหนดบทบาท ข้อมูลติดต่อ และรหัสผ่านสำหรับเข้าสู่ระบบหอพัก
                  </p>
                </div>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
                {formError && (
                  <div className="login-error-banner" style={{ marginBottom: '12px' }}>
                    {formError}
                  </div>
                )}

                <div className="detail-item-grid">
                  <div className="detail-cell">
                    <label className="cell-label">ประเภทบัญชี / สิทธิ์ *</label>
                    <select
                      className="month-selector-dropdown"
                      style={{ width: '100%' }}
                      value={role}
                      onChange={(e) => setRole(e.target.value as SystemUserRole)}
                    >
                      <option value="resident">นักศึกษา / ผู้พักอาศัย (User)</option>
                      <option value="admin">เจ้าหน้าที่ดูแลหอพัก (Admin)</option>
                      <option value="superadmin">ผู้ดูแลระบบสูงสุด (Super Admin)</option>
                    </select>
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">สถานะบัญชี</label>
                    <select
                      className="month-selector-dropdown"
                      style={{ width: '100%' }}
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                    >
                      <option value="active">เปิดใช้งาน (Active)</option>
                      <option value="inactive">ระงับชั่วคราว (Inactive)</option>
                    </select>
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">
                      {role === 'resident' ? 'รหัสนักศึกษา (ใช้เข้าสู่ระบบ) *' : 'Username (ใช้เข้าสู่ระบบ) *'}
                    </label>
                    <input
                      type="text"
                      className="table-search-input"
                      placeholder={role === 'resident' ? 'เช่น 660000000099' : 'เช่น admin.somchai'}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                    />
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">ชื่อ-นามสกุล *</label>
                    <input
                      type="text"
                      className="table-search-input"
                      placeholder="เช่น นายสมชาย ใจดี"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="detail-cell">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="cell-label">
                        {editingUser ? 'รหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)' : 'รหัสผ่านเริ่มต้น *'}
                      </label>
                      {role === 'resident' && username.trim() && !editingUser && (
                        <button
                          type="button"
                          onClick={() => {
                            setPassword(username.trim());
                            setConfirmPassword(username.trim());
                          }}
                          style={{
                            fontSize: '11px',
                            color: '#2563eb',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                        >
                          ใช้รหัสนักศึกษา
                        </button>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="table-search-input"
                        style={{ paddingRight: '36px' }}
                        placeholder={editingUser ? 'กรอกเมื่อต้องการเปลี่ยน' : 'อย่างน้อย 6 ตัวอักษร'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required={!editingUser}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#64748b',
                        }}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">
                      {editingUser ? 'ยืนยันรหัสผ่านใหม่' : 'ยืนยันรหัสผ่าน *'}
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="table-search-input"
                      placeholder="กรอกรหัสผ่านอีกครั้ง"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required={!editingUser || password.length > 0}
                    />
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">เบอร์โทรศัพท์ *</label>
                    <input
                      type="tel"
                      className="table-search-input"
                      placeholder="08X-XXX-XXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">อีเมล</label>
                    <input
                      type="email"
                      className="table-search-input"
                      placeholder="example@rmutt.ac.th"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  {role === 'resident' && (
                    <>
                      <div className="detail-cell">
                        <label className="cell-label">เพศ</label>
                        <select
                          className="month-selector-dropdown"
                          style={{ width: '100%' }}
                          value={gender}
                          onChange={(e) => setGender(e.target.value as 'ชาย' | 'หญิง')}
                        >
                          <option value="ชาย">ชาย</option>
                          <option value="หญิง">หญิง</option>
                        </select>
                      </div>

                      <div className="detail-cell">
                        <label className="cell-label">คณะวิชา</label>
                        <select
                          className="month-selector-dropdown"
                          style={{ width: '100%' }}
                          value={faculty}
                          onChange={(e) => setFaculty(e.target.value)}
                        >
                          {FACULTIES.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      </div>

                      <div className="detail-cell">
                        <label className="cell-label">ห้องพักที่จัดสรร (ไม่บังคับ)</label>
                        <select
                          className="month-selector-dropdown"
                          style={{ width: '100%' }}
                          value={roomNumber}
                          onChange={(e) => setRoomNumber(e.target.value)}
                        >
                          <option value="">ยังไม่ระบุห้องพัก</option>
                          {editingUser?.roomNumber && (
                            <option value={editingUser.roomNumber}>
                              ห้อง {editingUser.roomNumber} (ห้องปัจจุบัน)
                            </option>
                          )}
                          {vacantRooms.map((r) => (
                            <option key={r.id} value={r.roomNumber}>
                              ห้อง {r.roomNumber} (ชั้น {r.floor} · {r.type})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="detail-cell">
                        <label className="cell-label">ผู้ติดต่อกรณีฉุกเฉิน</label>
                        <input
                          type="text"
                          className="table-search-input"
                          placeholder="ชื่อผู้ปกครอง และเบอร์โทร"
                          value={emergencyContact}
                          onChange={(e) => setEmergencyContact(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setShowModal(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="btn-approve" disabled={isSaving}>
                  <Check size={18} />
                  <span>{isSaving ? 'กำลังบันทึก...' : editingUser ? 'บันทึกการแก้ไข' : 'สร้างบัญชีผู้ใช้'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
