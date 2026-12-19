import React, { useState, useEffect, useRef } from 'react';
import {
  ClipboardCheck,
  Upload,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Send,
  Image as ImageIcon,
} from 'lucide-react';
import type { DormBooking, Resident, Room } from '../../types';
import { me, upload, ApiError, type NewBookingInput } from '../../api';
import { BookingDocumentModal } from '../BookingDocumentModal';

interface UserBookingViewProps {
  resident: Resident;
  bookings: DormBooking[];
  onCreateBooking: (input: NewBookingInput) => Promise<DormBooking>;
}

function splitName(fullName: string): { prefix: 'นาย' | 'นางสาว'; firstName: string; lastName: string } {
  const clean = fullName.trim();
  let prefix: 'นาย' | 'นางสาว' = 'นาย';
  let rest = clean;
  if (clean.startsWith('นางสาว')) {
    prefix = 'นางสาว';
    rest = clean.slice('นางสาว'.length).trim();
  } else if (clean.startsWith('นาย')) {
    prefix = 'นาย';
    rest = clean.slice('นาย'.length).trim();
  }
  const parts = rest.split(/\s+/);
  return {
    prefix,
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' ') || '',
  };
}

export const UserBookingView: React.FC<UserBookingViewProps> = ({
  resident,
  bookings,
  onCreateBooking,
}) => {
  const parsedName = splitName(resident.name !== 'กำลังโหลดข้อมูล...' ? resident.name : '');
  const [activeTab, setActiveTab] = useState<'form' | 'history'>('form');
  const [vacantRooms, setVacantRooms] = useState<Room[]>([]);
  const [docPreview, setDocPreview] = useState<DormBooking | null>(null);

  // ฟิลด์ตามใบจองหอพักนักศึกษา มทร.ธัญบุรี
  const [prefix, setPrefix] = useState<'นาย' | 'นางสาว'>(
    resident.gender === 'หญิง' ? 'นางสาว' : parsedName.prefix,
  );
  const [firstName, setFirstName] = useState(parsedName.firstName);
  const [lastName, setLastName] = useState(parsedName.lastName);
  const [studentId, setStudentId] = useState(resident.studentId || '');
  const [age, setAge] = useState('19');
  const [religion, setReligion] = useState('พุทธ');
  const [yearLevel, setYearLevel] = useState('1');
  const [programYears, setProgramYears] = useState('4');
  const [faculty, setFaculty] = useState(resident.faculty !== '-' ? resident.faculty : '');
  const [department, setDepartment] = useState('');
  const [major, setMajor] = useState('');
  const [phone, setPhone] = useState(resident.phone !== '-' ? resident.phone : '');

  // ที่อยู่ตามบัตรประชาชน
  const [houseNo, setHouseNo] = useState('');
  const [moo, setMoo] = useState('');
  const [village, setVillage] = useState('');
  const [soi, setSoi] = useState('');
  const [road, setRoad] = useState('');
  const [subdistrict, setSubdistrict] = useState('');
  const [district, setDistrict] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // การเข้าพักและห้อง
  const [occupancyType, setOccupancyType] = useState<'single' | 'shared'>('single');
  const [roommateName, setRoommateName] = useState('');
  const [isRenewal, setIsRenewal] = useState(false);
  const [previousRoomNumber, setPreviousRoomNumber] = useState(
    resident.roomNumber !== '-' ? resident.roomNumber : '',
  );
  const [preferredRoomNumber, setPreferredRoomNumber] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);

  // สลิปค่าจอง 2,800 บาท
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreview, setSlipPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    me.availableRooms().then(setVacantRooms).catch(() => {});
  }, []);

  useEffect(() => {
    if (resident.id === 'loading') return;
    const p = splitName(resident.name);
    setPrefix((prev) => (resident.gender === 'หญิง' ? 'นางสาว' : p.prefix || prev));
    setFirstName((prev) => prev || p.firstName);
    setLastName((prev) => prev || p.lastName);
    setStudentId((prev) => prev || resident.studentId);
    setFaculty((prev) => prev || (resident.faculty !== '-' ? resident.faculty : ''));
    setPhone((prev) => prev || (resident.phone !== '-' ? resident.phone : ''));
    setPreviousRoomNumber((prev) => prev || (resident.roomNumber !== '-' ? resident.roomNumber : ''));
  }, [resident]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSlipFile(file);
    setSlipPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!agreedTerms) {
      setErrorMsg('กรุณาติ๊กยอมรับข้อตกลงและระเบียบข้อบังคับหอพักก่อนส่งใบจอง');
      return;
    }

    setIsSubmitting(true);
    try {
      let slipUrl: string | undefined;
      if (slipFile) {
        slipUrl = await upload(slipFile, 'resident');
      }

      const created = await onCreateBooking({
        studentId: studentId.trim(),
        prefix,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        age: Number(age),
        religion: religion.trim(),
        yearLevel: Number(yearLevel),
        programYears: Number(programYears),
        faculty: faculty.trim(),
        department: department.trim(),
        major: major.trim(),
        phone: phone.trim(),
        houseNo: houseNo.trim(),
        moo: moo.trim(),
        village: village.trim(),
        soi: soi.trim(),
        road: road.trim(),
        subdistrict: subdistrict.trim(),
        district: district.trim(),
        province: province.trim(),
        postalCode: postalCode.trim(),
        occupancyType,
        roommateName: occupancyType === 'shared' ? roommateName.trim() : '',
        isRenewal,
        previousRoomNumber: isRenewal ? previousRoomNumber.trim() : '',
        preferredRoomType: 'ห้องปรับอากาศ',
        preferredRoomNumber: preferredRoomNumber.trim() || undefined,
        slipUrl,
        agreedTerms: true,
      });

      setSlipFile(null);
      setSlipPreview(null);
      if (fileRef.current) fileRef.current.value = '';
      setAgreedTerms(false);
      setActiveTab('history');
      setDocPreview(created);
      alert(`ส่งใบจองหอพักเลขที่ ${created.bookingNo} เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'ส่งใบจองหอพักไม่สำเร็จ');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="user-billing-container" style={{ maxWidth: '1080px' }}>
      <div className="user-view-header-row" style={{ marginBottom: '16px' }}>
        <div>
          <h3 className="section-heading">ใบจองหอพักนักศึกษา มทร.ธัญบุรี</h3>
          <p className="section-subheading">
            กรอกข้อมูลการจองห้องปรับอากาศ (2,800.- บาท) ตามแบบฟอร์มสำนักงานหอพักนักศึกษา
          </p>
        </div>
      </div>

      <div className="user-subnav-tabs" style={{ marginBottom: '20px' }}>
        <button
          type="button"
          className={`subnav-tab ${activeTab === 'form' ? 'active' : ''}`}
          onClick={() => setActiveTab('form')}
        >
          กรอกใบจองหอพักใหม่
        </button>
        <button
          type="button"
          className={`subnav-tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          ประวัติใบจองของฉัน ({bookings.length})
        </button>
      </div>

      {activeTab === 'form' ? (
        <form onSubmit={handleSubmit} className="content-box" style={{ padding: '24px' }}>
          {errorMsg && (
            <div className="login-error-banner" style={{ marginBottom: '16px' }}>
              {errorMsg}
            </div>
          )}

          {/* ส่วนที่ 1: ข้อมูลผู้จอง */}
          <div style={{ marginBottom: '22px' }}>
            <h4 className="box-title" style={{ marginBottom: '12px' }}>
              1. ข้อมูลนักศึกษาผู้จอง
            </h4>
            <div className="profile-info-grid" style={{ gap: '12px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">คำนำหน้า *</label>
                <select
                  className="form-input"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value as 'นาย' | 'นางสาว')}
                >
                  <option value="นาย">นาย</option>
                  <option value="นางสาว">นางสาว</option>
                </select>
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">รหัสนักศึกษา</label>
                <input
                  type="text"
                  className="form-input"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="เช่น 660000000001"
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">ชื่อ *</label>
                <input
                  type="text"
                  className="form-input"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">นามสกุล *</label>
                <input
                  type="text"
                  className="form-input"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">อายุ (ปี) *</label>
                <input
                  type="number"
                  min={15}
                  max={80}
                  className="form-input"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">ศาสนา *</label>
                <input
                  type="text"
                  className="form-input"
                  value={religion}
                  onChange={(e) => setReligion(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">นักศึกษาชั้นปีที่ *</label>
                <select
                  className="form-input"
                  value={yearLevel}
                  onChange={(e) => setYearLevel(e.target.value)}
                >
                  {[1, 2, 3, 4, 5, 6].map((y) => (
                    <option key={y} value={String(y)}>ชั้นปีที่ {y}</option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">หลักสูตร (ปี) *</label>
                <select
                  className="form-input"
                  value={programYears}
                  onChange={(e) => setProgramYears(e.target.value)}
                >
                  {[2, 3, 4, 5, 6].map((y) => (
                    <option key={y} value={String(y)}>{y} ปี</option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">คณะ *</label>
                <input
                  type="text"
                  className="form-input"
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  placeholder="เช่น วิศวกรรมศาสตร์"
                  required
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">สาขาวิชา *</label>
                <input
                  type="text"
                  className="form-input"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="เช่น วิศวกรรมคอมพิวเตอร์"
                  required
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">วิชาเอก</label>
                <input
                  type="text"
                  className="form-input"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="ระบุวิชาเอก (ถ้ามี)"
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">โทรศัพท์มือถือ *</label>
                <input
                  type="tel"
                  className="form-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08x-xxx-xxxx"
                  required
                />
              </div>
            </div>
          </div>

          {/* ส่วนที่ 2: ที่อยู่ตามบัตรประชาชน */}
          <div style={{ marginBottom: '22px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
            <h4 className="box-title" style={{ marginBottom: '12px' }}>
              2. ที่อยู่ตามบัตรประชาชน
            </h4>
            <div className="profile-info-grid" style={{ gap: '12px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">บ้านเลขที่ *</label>
                <input type="text" className="form-input" value={houseNo} onChange={(e) => setHouseNo(e.target.value)} required />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">หมู่ที่</label>
                <input type="text" className="form-input" value={moo} onChange={(e) => setMoo(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">หมู่บ้าน</label>
                <input type="text" className="form-input" value={village} onChange={(e) => setVillage(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">ซอย</label>
                <input type="text" className="form-input" value={soi} onChange={(e) => setSoi(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">ถนน</label>
                <input type="text" className="form-input" value={road} onChange={(e) => setRoad(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">ตำบล/แขวง *</label>
                <input type="text" className="form-input" value={subdistrict} onChange={(e) => setSubdistrict(e.target.value)} required />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">อำเภอ/เขต *</label>
                <input type="text" className="form-input" value={district} onChange={(e) => setDistrict(e.target.value)} required />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">จังหวัด *</label>
                <input type="text" className="form-input" value={province} onChange={(e) => setProvince(e.target.value)} required />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="lbl">รหัสไปรษณีย์ (5 หลัก) *</label>
                <input
                  type="text"
                  maxLength={5}
                  className="form-input"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="เช่น 12110"
                  required
                />
              </div>
            </div>
          </div>

          {/* ส่วนที่ 3: รูปแบบการพักและห้องพัก */}
          <div style={{ marginBottom: '22px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
            <h4 className="box-title" style={{ marginBottom: '12px' }}>
              3. รูปแบบการพักและประเภทห้องพัก
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="occupancyType"
                    checked={occupancyType === 'single'}
                    onChange={() => setOccupancyType('single')}
                  />
                  <span>พักคนเดียว</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="occupancyType"
                    checked={occupancyType === 'shared'}
                    onChange={() => setOccupancyType('shared')}
                  />
                  <span>มีผู้ร่วมอาศัย 1 คน (พักได้ไม่เกิน 2 ท่านต่อห้อง)</span>
                </label>
              </div>

              {occupancyType === 'shared' && (
                <div className="form-group" style={{ margin: 0, maxWidth: '420px' }}>
                  <label className="lbl">ชื่อ-นามสกุลผู้ร่วมอาศัย (รูมเมท)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={roommateName}
                    onChange={(e) => setRoommateName(e.target.value)}
                    placeholder="ระบุชื่อผู้ร่วมอาศัย (ถ้ามี)"
                  />
                </div>
              )}

              <div className="profile-info-grid" style={{ gap: '12px', alignItems: 'end' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: '6px' }}>
                    <input
                      type="checkbox"
                      checked={isRenewal}
                      onChange={(e) => setIsRenewal(e.target.checked)}
                    />
                    <span className="lbl" style={{ margin: 0 }}>ต่อสัญญาห้องเดิม</span>
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    disabled={!isRenewal}
                    value={previousRoomNumber}
                    onChange={(e) => setPreviousRoomNumber(e.target.value)}
                    placeholder="หมายเลขห้อง (เดิม) เช่น 101"
                    required={isRenewal}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="lbl">ประเภทห้องพักที่มีความประสงค์เข้าพัก</label>
                  <input type="text" className="form-input" value="ห้องปรับอากาศ (2,800.- บาท)" disabled />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="lbl">เลือกห้องปรับอากาศที่ว่าง (ถ้าต้องการระบุ)</label>
                  <select
                    className="form-input"
                    value={preferredRoomNumber}
                    onChange={(e) => setPreferredRoomNumber(e.target.value)}
                  >
                    <option value="">ให้เจ้าหน้าที่จัดสรรห้องให้เหมาะสม</option>
                    {vacantRooms.map((rm) => (
                      <option key={rm.id} value={rm.roomNumber}>
                        ห้อง {rm.roomNumber} (ชั้น {rm.floor} · {rm.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* ส่วนที่ 4: ค่าจองและเงื่อนไข */}
          <div style={{ marginBottom: '20px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
            <h4 className="box-title" style={{ marginBottom: '10px' }}>
              4. การชำระค่าจองห้องพัก (2,800.- บาท) และข้อตกลง
            </h4>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '14px 16px',
                marginBottom: '14px',
                fontSize: '13px',
                color: '#334155',
              }}
            >
              <div><strong>ค่าจองห้องพัก:</strong> ห้องปรับอากาศ 2,800.- บาท (สองพันแปดร้อยบาทถ้วน)</div>
              <div style={{ marginTop: '4px' }}>
                <strong>ข้อกำหนด:</strong> นักศึกษาต้องพักภายในหอพัก 1 ปีการศึกษา และพักได้ไม่เกิน 2 ท่านต่อห้อง
              </div>
              <div style={{ marginTop: '4px', color: '#b91c1c', fontWeight: 600 }}>
                หมายเหตุ : สำนักงานหอพักนักศึกษาขอสงวนสิทธิ์ไม่คืนเงินค่าบำรุงหอพักล่วงหน้าไม่ว่ากรณีใดๆ ทั้งสิ้น
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="lbl">แนบหลักฐานการโอนเงินค่าจอง 2,800.- บาท (ถ้าชำระแล้ว)</label>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              {!slipPreview ? (
                <button
                  type="button"
                  className="add-room-btn secondary"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>เลือกรูปสลิปค่าจอง</span>
                </button>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <img
                    src={slipPreview}
                    alt="ตัวอย่างสลิป"
                    style={{ height: '72px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  />
                  <div style={{ fontSize: '13px' }}>
                    <div className="text-emerald-700 font-medium">
                      <ImageIcon size={14} className="inline mr-1" />
                      {slipFile?.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSlipFile(null);
                        setSlipPreview(null);
                        if (fileRef.current) fileRef.current.value = '';
                      }}
                      style={{ color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      ลบรูปสลิป
                    </button>
                  </div>
                </div>
              )}
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', fontSize: '13px' }}>
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                style={{ marginTop: '3px' }}
              />
              <span>
                ข้าพเจ้าขอยืนยันว่าข้อมูลข้างต้นเป็นความจริง และยินดีปฏิบัติตามระเบียบข้อบังคับของมหาวิทยาลัยฯ โดยถือเอกสารนี้เป็นพันธะระหว่างนักศึกษากับมหาวิทยาลัยฯ
              </span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="add-room-btn" disabled={isSubmitting}>
              <Send size={15} />
              <span>{isSubmitting ? 'กำลังส่งใบจอง...' : 'ส่งใบจองหอพัก'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {bookings.length === 0 ? (
            <div className="user-empty-state">
              <ClipboardCheck size={40} className="text-gray-300 mb-2" />
              <div className="font-semibold text-slate-700">ยังไม่มีประวัติการส่งใบจองหอพัก</div>
              <div className="text-sm text-gray-500">สามารถสลับไปที่แท็บ "กรอกใบจองหอพักใหม่" เพื่อยื่นใบจองได้</div>
            </div>
          ) : (
            bookings.map((bk) => (
              <div key={bk.id} className="content-box" style={{ padding: '18px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '15px' }}>{bk.bookingNo || `#${bk.id}`}</strong>
                      <span className={`status-pill ${bk.status === 'approved' ? 'occupied' : bk.status === 'rejected' ? 'maintenance' : 'cleaning'}`}>
                        {bk.status === 'pending' && <><Clock size={12} className="inline mr-1" />รอเจ้าหน้าที่รับจอง</>}
                        {bk.status === 'approved' && <><CheckCircle2 size={12} className="inline mr-1" />รับจองเรียบร้อย</>}
                        {bk.status === 'rejected' && <><XCircle size={12} className="inline mr-1" />ไม่ผ่านการอนุมัติ</>}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: '#334155', marginTop: '6px' }}>
                      {bk.prefix}{bk.firstName} {bk.lastName} · คณะ{bk.faculty} ชั้นปีที่ {bk.yearLevel} ·{' '}
                      {bk.occupancyType === 'shared' ? `พักร่วมกัน (${bk.roommateName || '1 คน'})` : 'พักคนเดียว'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      ส่งเมื่อ: {bk.createdAt} · ค่าจอง: ฿{bk.bookingFee.toLocaleString()}
                      {bk.assignedRoomNumber && (
                        <> · ห้องที่ได้รับจัดสรร: <strong style={{ color: '#1d4ed8' }}>ห้อง {bk.assignedRoomNumber}</strong></>
                      )}
                      {bk.receivedBy && <> · ผู้รับจอง: {bk.receivedBy}</>}
                    </div>
                    {bk.adminNote && (
                      <div style={{ fontSize: '12px', color: '#b45309', marginTop: '4px' }}>
                        หมายเหตุเจ้าหน้าที่: {bk.adminNote}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="add-room-btn secondary"
                    onClick={() => setDocPreview(bk)}
                  >
                    <FileText size={15} />
                    <span>ดูแบบฟอร์มใบจอง</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <BookingDocumentModal booking={docPreview} onClose={() => setDocPreview(null)} />
    </div>
  );
};
