import React, { useState, useEffect } from 'react';
import { Save, CheckCircle, Building, CreditCard } from 'lucide-react';
import { admin, ApiError } from '../../api';

export const SettingsView: React.FC = () => {
  const [elecRate, setElecRate] = useState('8');
  const [waterRate, setWaterRate] = useState('18');
  const [commonFee, setCommonFee] = useState('300');
  const [dormName, setDormName] = useState('หอพักนักศึกษา Rmutt Residence (อาคาร A)');
  const [promptPay, setPromptPay] = useState('0105556098765');
  const [contactPhone, setContactPhone] = useState('02 123 4567');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // โหลดค่าการตั้งค่าปัจจุบันจากฐานข้อมูล MySQL
  useEffect(() => {
    admin.settings()
      .then((s) => {
        setElecRate(String(s.elecRate));
        setWaterRate(String(s.waterRate));
        setCommonFee(String(s.commonFee));
        setDormName(s.dormName);
        setPromptPay(s.promptPayId);
        setContactPhone(s.contactPhone);
      })
      .catch((err) => {
        console.error('โหลดการตั้งค่าไม่สำเร็จ:', err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSavedSuccess(false);
    try {
      const updated = await admin.saveSettings({
        elecRate: Number(elecRate),
        waterRate: Number(waterRate),
        commonFee: Number(commonFee),
        dormName: dormName.trim(),
        promptPayId: promptPay.trim(),
        contactPhone: contactPhone.trim(),
      });
      setElecRate(String(updated.elecRate));
      setWaterRate(String(updated.waterRate));
      setCommonFee(String(updated.commonFee));
      setDormName(updated.dormName);
      setPromptPay(updated.promptPayId);
      setContactPhone(updated.contactPhone);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'บันทึกการตั้งค่าไม่สำเร็จ');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="settings-view-container">
      <div className="view-header-row">
        <div>
          <h2 className="view-title">การตั้งค่าระบบ (System Settings)</h2>
          <p className="view-subtitle">กำหนดอัตราค่าน้ำ ค่าไฟ บัญชีรับชำระเงิน และข้อมูลหอพัก Rmutt Residence</p>
        </div>
      </div>

      {savedSuccess && (
        <div className="success-banner mb-4">
          <CheckCircle size={18} />
          <span>บันทึกการตั้งค่าระบบลงฐานข้อมูลเรียบร้อยแล้ว มีผลกับรอบบิลถัดไปทันที</span>
        </div>
      )}

      <form onSubmit={handleSave} className="settings-grid">
        {/* Box 1: Utility Rates */}
        <div className="content-box">
          <div className="box-header">
            <div className="box-title-with-icon">
              <CreditCard className="text-blue-600" size={20} />
              <h3 className="box-title">อัตราค่าสาธารณูปโภค</h3>
            </div>
          </div>
          <p className="box-sub mb-4">กำหนดราคาต่อหน่วยสำหรับคำนวณบิลรายเดือน</p>

          <div className="form-group mb-3">
            <label>ค่าไฟฟ้า (บาท ต่อ หน่วย):</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={elecRate}
              onChange={(e) => setElecRate(e.target.value)}
              className="form-input"
              disabled={isLoading}
              required
            />
          </div>

          <div className="form-group mb-3">
            <label>ค่าน้ำประปา (บาท ต่อ หน่วย):</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={waterRate}
              onChange={(e) => setWaterRate(e.target.value)}
              className="form-input"
              disabled={isLoading}
              required
            />
          </div>

          <div className="form-group mb-3">
            <label>ค่าบำรุงรักษาส่วนกลาง (บาท ต่อ เดือน):</label>
            <input
              type="number"
              min="0"
              value={commonFee}
              onChange={(e) => setCommonFee(e.target.value)}
              className="form-input"
              disabled={isLoading}
              required
            />
          </div>
        </div>

        {/* Box 2: Payment & Dorm Info */}
        <div className="content-box">
          <div className="box-header">
            <div className="box-title-with-icon">
              <Building className="text-blue-600" size={20} />
              <h3 className="box-title">ข้อมูลหอพักและบัญชีรับเงิน</h3>
            </div>
          </div>
          <p className="box-sub mb-4">แสดงบนหัวใบเสร็จรับเงินและ QR PromptPay</p>

          <div className="form-group mb-3">
            <label>ชื่อหอพัก / อาคาร:</label>
            <input
              type="text"
              value={dormName}
              onChange={(e) => setDormName(e.target.value)}
              className="form-input"
              disabled={isLoading}
              required
            />
          </div>

          <div className="form-group mb-3">
            <label>หมายเลขพร้อมเพย์ (Biller ID / นิติบุคคล):</label>
            <input
              type="text"
              value={promptPay}
              onChange={(e) => setPromptPay(e.target.value)}
              className="form-input"
              disabled={isLoading}
              required
            />
          </div>

          <div className="form-group mb-3">
            <label>เบอร์โทรติดต่อเจ้าหน้าที่ (แสดงหน้าล็อกอิน):</label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="form-input"
              disabled={isLoading}
              required
            />
          </div>
        </div>

        <div className="settings-footer-actions">
          <button type="submit" className="add-room-btn" disabled={isLoading || isSaving}>
            <Save size={16} />
            <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};