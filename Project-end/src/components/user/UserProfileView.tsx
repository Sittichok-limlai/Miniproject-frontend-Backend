import React, { useState } from 'react';
import { 
  User, 
  Wifi, 
  Calendar, 
  Lock,
  LogOut,
  CheckCircle2,
  Eye,
  EyeOff
} from 'lucide-react';
import type { Resident } from '../../types';
import { me, ApiError } from '../../api';

interface UserProfileViewProps {
  resident: Resident;
  onSwitchToAdmin: () => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  resident,
  onSwitchToAdmin
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (newPassword.length < 8) {
      setErrorMessage('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    setIsChanging(true);
    try {
      await me.changePassword(currentPassword, newPassword);
      setSuccessMessage('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว กรุณาใช้รหัสผ่านใหม่ในการเข้าสู่ระบบครั้งถัดไป');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <div className="user-profile-container">
      {/* Left Column: Profile Card */}
      <div className="profile-identity-card">
        <div className="profile-avatar-circle">
          <span>{resident.name.charAt(3) || resident.name.charAt(0) || 'น'}</span>
        </div>
        <div className="profile-name-lg">{resident.name}</div>
        <div className="profile-sub-id">รหัสนักศึกษา: {resident.studentId}</div>
        <div className="profile-tag-pill">
          ห้องพัก {resident.roomNumber} · คณะ{resident.faculty}
        </div>
      </div>

      {/* Right Column: Information Panels */}
      <div className="profile-right-panels-col">
        {/* CONTRACT DETAILS */}
        <div className="profile-section-card">
          <div className="section-card-title">
            <Calendar size={16} className="text-blue-600 mr-2 inline" />
            ข้อมูลสัญญาหอพักนักศึกษา
          </div>
          <div className="profile-info-grid">
            <div className="info-cell">
              <span className="lbl">วันเริ่มสัญญา:</span>
              <span className="val">{resident.checkInDate}</span>
            </div>
            <div className="info-cell">
              <span className="lbl">วันสิ้นสุดสัญญา:</span>
              <span className="val">{resident.contractEndDate}</span>
            </div>
            <div className="info-cell">
              <span className="lbl">ประเภทห้อง:</span>
              <span className="val">เตียงเดี่ยว (Standard)</span>
            </div>
            <div className="info-cell">
              <span className="lbl">เงินประกันความเสียหาย:</span>
              <span className="val text-blue-800 font-semibold">฿10,000 (ได้รับคืนเมื่อย้ายออก)</span>
            </div>
          </div>
        </div>

        {/* CONTACT INFO */}
        <div className="profile-section-card">
          <div className="section-card-title">
            <User size={16} className="text-blue-600 mr-2 inline" />
            ข้อมูลการติดต่อ
          </div>
          <div className="profile-info-grid">
            <div className="info-cell">
              <span className="lbl">เบอร์โทรศัพท์:</span>
              <span className="val">{resident.phone}</span>
            </div>
            <div className="info-cell">
              <span className="lbl">อีเมลสถาบัน:</span>
              <span className="val">{resident.email}</span>
            </div>
            <div className="info-cell col-span-2">
              <span className="lbl">ผู้ติดต่อกรณีฉุกเฉิน:</span>
              <span className="val">{resident.emergencyContact}</span>
            </div>
          </div>
        </div>

        {/* DORM WI-FI INFO */}
        <div className="profile-section-card wifi-card">
          <div className="section-card-title">
            <Wifi size={16} className="text-blue-600 mr-2 inline" />
            อินเทอร์เน็ตหอพัก (High-Speed Wi-Fi)
          </div>
          <div className="wifi-details-row">
            <div>
              <div className="text-xs text-slate-500">ชื่อสัญญาณ (SSID):</div>
              <div className="font-mono font-bold text-slate-800">NIVA_RESIDENCE_5G</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">รหัสผ่าน (Password):</div>
              <div className="font-mono font-bold text-blue-600">niva2026wifi</div>
            </div>
          </div>
        </div>

        {/* CHANGE PASSWORD CARD */}
        <div className="profile-section-card">
          <div className="section-card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>
              <Lock size={16} className="text-blue-600 mr-2 inline" />
              เปลี่ยนรหัสผ่านเข้าสู่ระบบ
            </span>
            <button
              type="button"
              onClick={() => setShowPasswords(!showPasswords)}
              style={{ fontSize: '12px', color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              {showPasswords ? <><EyeOff size={14} /> ซ่อนรหัสผ่าน</> : <><Eye size={14} /> แสดงรหัสผ่าน</>}
            </button>
          </div>

          {errorMessage && (
            <div style={{ background: '#fef2f2', color: '#dc2626', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '12px', border: '1px solid #fecaca' }}>
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div style={{ background: '#ecfdf5', color: '#059669', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '12px', border: '1px solid #a7f3d0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CheckCircle2 size={16} />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="lbl" style={{ display: 'block', marginBottom: '4px' }}>รหัสผ่านปัจจุบัน:</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                className="form-input"
                placeholder="กรอกรหัสผ่านเดิม"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="profile-info-grid">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl" style={{ display: 'block', marginBottom: '4px' }}>รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร):</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  className="form-input"
                  placeholder="กรอกรหัสผ่านใหม่"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl" style={{ display: 'block', marginBottom: '4px' }}>ยืนยันรหัสผ่านใหม่:</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  className="form-input"
                  placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
              <button
                type="submit"
                className="add-room-btn"
                disabled={isChanging}
              >
                <Lock size={15} />
                <span>{isChanging ? 'กำลังบันทึกรหัสผ่าน...' : 'บันทึกรหัสผ่านใหม่'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* LOGOUT BUTTON */}
        <div className="switch-portal-action-box">
          <button
            className="btn-switch-to-admin"
            onClick={onSwitchToAdmin}
          >
            <LogOut size={16} />
            <span>ออกจากระบบ (กลับหน้าเข้าสู่ระบบ)</span>
          </button>
        </div>
      </div>
    </div>
  );
};