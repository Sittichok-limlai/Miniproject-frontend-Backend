import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  UserCheck,
  KeyRound,
  X,
  CheckCircle2,
  Circle,
  ArrowLeft,
} from 'lucide-react';
import { admin, me, ApiError } from '../api';

interface AdminLoginProps {
  onLoginSuccess: (role: 'admin' | 'user') => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // ======================== FORGOT PASSWORD (VERIFY 3 FIELDS) STATE ========================
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [resetStudentId, setResetStudentId] = useState('');
  const [resetRoomNumber, setResetRoomNumber] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [forgotError, setForgotError] = useState('');

  // กฎความปลอดภัยของรหัสผ่าน (ตรวจตัวพิมพ์เล็ก-ใหญ่ และความแข็งแรง)
  const passwordRules = [
    { label: 'ความยาวอย่างน้อย 8 ตัวอักษร', valid: newPassword.length >= 8 },
    { label: 'มีตัวอักษรพิมพ์ใหญ่ (A-Z)', valid: /[A-Z]/.test(newPassword) },
    { label: 'มีตัวอักษรพิมพ์เล็ก (a-z)', valid: /[a-z]/.test(newPassword) },
    { label: 'มีตัวเลข (0-9)', valid: /[0-9]/.test(newPassword) },
    { label: 'มีอักขระพิเศษ (!@#$%^&* เป็นต้น)', valid: /[^A-Za-z0-9]/.test(newPassword) },
  ];
  const isPasswordStrong = passwordRules.every((r) => r.valid);
  const isConfirmMatched = confirmNewPassword.length > 0 && newPassword === confirmNewPassword;

  const openForgotModal = () => {
    setResetStudentId(identifier.trim());
    setResetRoomNumber('');
    setResetPhone('');
    setNewPassword('');
    setConfirmNewPassword('');
    setForgotError('');
    setForgotStep(1);
    setShowForgotModal(true);
  };

  const closeForgotModal = () => {
    setShowForgotModal(false);
    setForgotError('');
  };

  // Step 1: ตรวจสอบรหัสนักศึกษา + เลขห้องพัก + เบอร์โทรศัพท์
  const handleVerifyIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = resetStudentId.trim();
    const cleanRoom = resetRoomNumber.trim();
    const cleanPhone = resetPhone.replace(/\D/g, '');

    if (!cleanId) {
      setForgotError('กรุณากรอกรหัสนักศึกษา');
      return;
    }
    if (!cleanRoom) {
      setForgotError('กรุณากรอกเลขห้องพัก');
      return;
    }
    if (cleanPhone.length < 9 || cleanPhone.length > 10) {
      setForgotError('กรุณากรอกเบอร์โทรศัพท์ที่ลงทะเบียนไว้ให้ถูกต้อง (9-10 หลัก)');
      return;
    }

    setForgotError('');
    // TODO: เชื่อมต่อ API ตรวจสอบข้อมูล 3 ช่องกับตาราง residents ในฝั่งหลังบ้าน
    setForgotStep(2);
  };

  // Step 2: บันทึกรหัสผ่านใหม่
  const handleForgotSubmitNewPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordStrong) {
      setForgotError('กรุณาตั้งรหัสผ่านให้ครบตามเงื่อนไขความปลอดภัยทั้งหมด');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setForgotError('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    setForgotError('');
    // TODO: เชื่อมต่อ API อัปเดตรหัสผ่านฝั่งหลังบ้านในขั้นตอนถัดไป
    setForgotStep(3);
  };

  const handleLogin = async (idInput: string, passInput: string) => {
    const cleanId = idInput.trim();
    if (!cleanId || !passInput) {
      setErrorMessage('กรุณากรอกรหัสนักศึกษา / ชื่อผู้ใช้งาน และรหัสผ่าน');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);

    try {
      // 1. ลองตรวจสอบสิทธิ์ฝั่งแอดมินก่อน
      await admin.login(cleanId, passInput, rememberMe);
      onLoginSuccess('admin');
    } catch (adminErr) {
      // 2. ถ้าไม่ใช่แอดมิน (รหัสไม่ตรง) ให้ลองตรวจสอบฝั่งผู้พักอาศัยต่อทันที
      if (adminErr instanceof ApiError && adminErr.status === 401) {
        try {
          await me.login(cleanId, passInput, rememberMe);
          onLoginSuccess('user');
        } catch (userErr) {
          setErrorMessage(
            userErr instanceof ApiError
              ? 'รหัสนักศึกษา ชื่อผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง'
              : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบ Backend'
          );
        }
      } else {
        setErrorMessage(
          adminErr instanceof ApiError
            ? adminErr.message
            : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบ Backend'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleLogin(identifier, password);
  };

  return (
    <div className="login-page-container">
      {/* LEFT COLUMN: HERO BANNER */}
      <div className="login-left-banner">
        <div className="brand-header">
          <div className="brand-logo-icon">
            <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="logo-svg">
              <path d="M20 4L34 10V21C34 29 27.8 35.8 20 38C12.2 35.8 6 29 6 21V10L20 4Z" fill="#163B66" stroke="#38BDF8" strokeWidth="1.5" />
              <circle cx="20" cy="17" r="4.5" fill="#F59E0B" />
              <path d="M20 10V11.5M20 22.5V24M13.5 17H15M25 17H26.5M15.4 12.4L16.5 13.5M23.5 20.5L24.6 21.6M15.4 21.6L16.5 20.5M23.5 13.5L24.6 12.4" stroke="#FBBF24" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M13 25C15.5 24 18 24.5 20 26C22 24.5 24.5 24 27 25V28.5C24.5 27.5 22 28 20 29.5C18 28 15.5 27.5 13 28.5V25Z" fill="#0EA5E9" />
              <path d="M20 26V29.5" stroke="#0284C7" strokeWidth="1.2" />
            </svg>
          </div>
          <span className="brand-title">Rmutt Residence</span>
        </div>

        <div className="banner-main-content">
          <h1 className="banner-headline">
            ระบบบริหารจัดการหอพัก<br />
            มทร.ธัญบุรี ตึก 1
          </h1>
          <p className="banner-subtext">
            เข้าสู่ระบบด้วยบัญชีเดียว รองรับทั้งนักศึกษาผู้พักอาศัย<br className="hide-on-mobile" />
            และเจ้าหน้าที่ผู้ดูแลหอพักแบบครบวงจร
          </p>

          <div className="niva-glance-card">
            <div className="glance-header">RMUTT RESIDENCE AT A GLANCE</div>
            <div className="glance-stats-grid">
              <div className="stat-col">
                <div className="stat-number">120</div>
                <div className="stat-label">ห้องพักทั้งหมด</div>
              </div>
              <div className="stat-col">
                <div className="stat-number">108</div>
                <div className="stat-label">ผู้พักอาศัย</div>
              </div>
              <div className="stat-col">
                <div className="stat-number">90%</div>
                <div className="stat-label">อัตราเข้าพัก</div>
              </div>
            </div>
            <div className="glance-footer-note">
              มหาวิทยาลัยเทคโนโลยีราชมงคลธัญบุรี · หอพักนักศึกษาตึก 1
            </div>
          </div>
        </div>

        <div className="banner-bottom-note">
          <ShieldCheck size={16} className="shield-icon" />
          <span>ระบบยืนยันตัวตนอัตโนมัติตามสิทธิ์ผู้ใช้งาน · Rmutt Residence</span>
        </div>
      </div>

      {/* RIGHT COLUMN: UNIFIED LOGIN FORM */}
      <div className="login-right-pane">
        <div className="login-form-wrapper">
          <div className="admin-portal-tag">
            <span className="tag-triangle">▲</span>
            <span className="tag-text">RMUTT RESIDENCE PORTAL</span>
          </div>

          <h2 className="login-heading">เข้าสู่ระบบหอพัก</h2>
          <p className="login-subheading">
            นักศึกษาเข้าสู่ระบบด้วยรหัสนักศึกษา · เจ้าหน้าที่เข้าสู่ระบบด้วย Username
          </p>

          {errorMessage && (
            <div className="login-error-banner">{errorMessage}</div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="identifier" className="form-label">
                รหัสนักศึกษา หรือ ชื่อผู้ใช้งาน (Username)
              </label>
              <input
                id="identifier"
                type="text"
                className="form-input"
                placeholder="เช่น 660000000001 หรือ admin.niva"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password" className="form-label">รหัสผ่าน (Password)</label>
              <div className="password-input-container">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input password-input"
                  placeholder="กรอกรหัสผ่าน"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="remember-forgot-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="custom-checkbox"
                />
                <span>จดจำการเข้าสู่ระบบ</span>
              </label>

              <button
                type="button"
                className="forgot-password-link"
                onClick={openForgotModal}
              >
                ลืมรหัสผ่าน?
              </button>
            </div>

            <button
              type="submit"
              className="login-submit-button"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="button-loading-text">กำลังตรวจสอบสิทธิ์...</span>
              ) : (
                <>
                  <span>เข้าสู่ระบบ</span>
                  <ArrowRight size={18} className="arrow-icon" />
                </>
              )}
            </button>
          </form>

          {/* ปุ่มทดลองเข้าสู่ระบบด่วนแยก 2 Role */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '16px' }}>
            <div
              className="demo-helper-pill"
              style={{ margin: 0, cursor: 'pointer' }}
              onClick={() => {
                setIdentifier('660000000001');
                setPassword('660000000001');
                handleLogin('660000000001', '660000000001');
              }}
            >
              <UserCheck size={14} className="sparkle-icon" />
              <span>ทดลองเข้าฝั่งนักศึกษา (660000000001)</span>
            </div>

            <div
              className="demo-helper-pill"
              style={{ margin: 0, cursor: 'pointer' }}
              onClick={() => {
                setIdentifier('admin.niva');
                setPassword('admin1234');
                handleLogin('admin.niva', 'admin1234');
              }}
            >
              <Sparkles size={14} className="sparkle-icon" />
              <span>ทดลองเข้าฝั่งแอดมิน (admin.niva)</span>
            </div>
          </div>

          <div className="authorized-notice-box">
            <div className="notice-title">คำแนะนำการเข้าสู่ระบบ</div>
            <div className="notice-content">
              นักศึกษาใช้รหัสนักศึกษา 12 หลักในการเข้าสู่ระบบ (รหัสผ่านเริ่มต้นคือรหัสนักศึกษา)
            </div>
          </div>

          <div className="login-footer-copy">
            © 2569 Rmutt Residence · มหาวิทยาลัยเทคโนโลยีราชมงคลธัญบุรี
          </div>
        </div>
      </div>

      {/* ======================== MODAL: ลืมรหัสผ่าน (ยืนยันข้อมูล 3 อย่าง) ======================== */}
      {showForgotModal && (
        <div
          className="modal-backdrop"
          onClick={closeForgotModal}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div
            className="modal-container"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '460px',
              boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.2)',
              overflow: 'hidden',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '18px 22px',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: '#eff6ff',
                    color: '#1d4ed8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {forgotStep === 1 ? <UserCheck size={20} /> : <KeyRound size={20} />}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    {forgotStep === 1 && 'ยืนยันข้อมูลผู้พักอาศัย'}
                    {forgotStep === 2 && 'ตั้งรหัสผ่านใหม่'}
                    {forgotStep === 3 && 'เปลี่ยนรหัสผ่านสำเร็จ'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                    ขั้นตอนที่ {forgotStep} จาก 3
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeForgotModal}
                aria-label="ปิดหน้าต่าง"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px 22px' }}>
              {forgotError && (
                <div className="login-error-banner" style={{ marginBottom: '14px' }}>
                  {forgotError}
                </div>
              )}

              {/* STEP 1: ยืนยันรหัสนักศึกษา + เลขห้อง + เบอร์โทรศัพท์ */}
              {forgotStep === 1 && (
                <form onSubmit={handleVerifyIdentity} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
                    กรอกข้อมูลที่ลงทะเบียนไว้กับทางหอพักให้ครบทั้ง 3 ช่อง เพื่อยืนยันตัวตนก่อนตั้งรหัสผ่านใหม่
                  </p>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label htmlFor="reset-student-id" className="form-label">
                      รหัสนักศึกษา
                    </label>
                    <input
                      id="reset-student-id"
                      type="text"
                      className="form-input"
                      placeholder="เช่น 660000000001"
                      value={resetStudentId}
                      onChange={(e) => setResetStudentId(e.target.value)}
                      autoFocus
                      required
                    />
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label htmlFor="reset-room-number" className="form-label">
                      เลขห้องพัก
                    </label>
                    <input
                      id="reset-room-number"
                      type="text"
                      className="form-input"
                      placeholder="เช่น 101"
                      value={resetRoomNumber}
                      onChange={(e) => setResetRoomNumber(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label htmlFor="reset-phone" className="form-label">
                      เบอร์โทรศัพท์ที่ลงทะเบียนไว้
                    </label>
                    <input
                      id="reset-phone"
                      type="tel"
                      className="form-input"
                      placeholder="เช่น 0812345678"
                      value={resetPhone}
                      onChange={(e) => setResetPhone(e.target.value)}
                      required
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={closeForgotModal}
                      style={{
                        padding: '9px 16px',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#475569',
                        cursor: 'pointer',
                        fontSize: '13.5px',
                        fontWeight: 600,
                      }}
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      className="login-submit-button"
                      style={{ width: 'auto', padding: '9px 18px', marginTop: 0 }}
                    >
                      <span>ตรวจสอบข้อมูล</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2: ตั้งรหัสผ่านใหม่ + ตรวจสอบความปลอดภัย */}
              {forgotStep === 2 && (
                <form onSubmit={handleForgotSubmitNewPassword} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '8px 12px',
                      fontSize: '12.5px',
                      color: '#334155',
                    }}
                  >
                    ยืนยันตัวตนแล้ว: <strong>{resetStudentId}</strong> · ห้อง <strong>{resetRoomNumber}</strong>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label htmlFor="new-password" className="form-label">รหัสผ่านใหม่</label>
                    <div className="password-input-container">
                      <input
                        id="new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        className="form-input password-input"
                        placeholder="ตั้งรหัสผ่านใหม่ที่ปลอดภัย"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="password-toggle-btn"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        aria-label={showNewPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      >
                        {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* Checklist ความปลอดภัยของรหัสผ่าน */}
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                      เงื่อนไขความปลอดภัยของรหัสผ่าน
                    </div>
                    {passwordRules.map((rule) => (
                      <div
                        key={rule.label}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px',
                          fontSize: '12px',
                          color: rule.valid ? '#15803d' : '#64748b',
                          fontWeight: rule.valid ? 600 : 400,
                        }}
                      >
                        {rule.valid ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                        <span>{rule.label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label htmlFor="confirm-new-password" className="form-label">ยืนยันรหัสผ่านใหม่</label>
                    <div className="password-input-container">
                      <input
                        id="confirm-new-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        className="form-input password-input"
                        placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="password-toggle-btn"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        aria-label={showConfirmPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {confirmNewPassword.length > 0 && (
                      <div
                        style={{
                          fontSize: '12px',
                          marginTop: '5px',
                          color: isConfirmMatched ? '#15803d' : '#dc2626',
                          fontWeight: 500,
                        }}
                      >
                        {isConfirmMatched ? 'รหัสผ่านตรงกันเรียบร้อย' : 'รหัสผ่านไม่ตรงกัน'}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotError('');
                        setForgotStep(1);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '9px 14px',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#475569',
                        cursor: 'pointer',
                        fontSize: '13.5px',
                        fontWeight: 600,
                      }}
                    >
                      <ArrowLeft size={16} />
                      <span>ย้อนกลับ</span>
                    </button>
                    <button
                      type="submit"
                      className="login-submit-button"
                      style={{ width: 'auto', padding: '9px 18px', marginTop: 0 }}
                    >
                      <span>ยืนยันรหัสผ่านใหม่</span>
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3: แจ้งผลสำเร็จ */}
              {forgotStep === 3 && (
                <div style={{ textAlign: 'center', padding: '12px 4px' }}>
                  <CheckCircle2 size={48} style={{ color: '#16a34a', margin: '0 auto 12px' }} />
                  <h4 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว
                  </h4>
                  <p style={{ margin: '0 0 18px', fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
                    บัญชี <strong>{resetStudentId}</strong> (ห้อง {resetRoomNumber}) สามารถใช้รหัสผ่านใหม่เข้าสู่ระบบได้ทันที
                    <br />
                    <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                      (โหมดทดสอบหน้าบ้าน — รอเชื่อมต่อ API ตรวจสอบกับฐานข้อมูลฝั่งหลังบ้าน)
                    </span>
                  </p>
                  <button
                    type="button"
                    className="login-submit-button"
                    style={{ marginTop: 0 }}
                    onClick={() => {
                      setIdentifier(resetStudentId);
                      setPassword(newPassword);
                      closeForgotModal();
                    }}
                  >
                    <span>กลับไปหน้าเข้าสู่ระบบ</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};