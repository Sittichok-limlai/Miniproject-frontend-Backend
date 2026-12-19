import React, { useState, useRef, useEffect } from 'react';
import { 
  Receipt, 
  QrCode, 
  Upload, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Download, 
  FileText,
  X,
  Calendar,
  CreditCard,
  ShieldCheck
} from 'lucide-react';
import type { UtilityBill, Resident } from '../../types';
import { me, upload, assetUrl, ApiError } from '../../api';

interface UserBillingViewProps {
  resident: Resident;
  bill?: UtilityBill;
  onSubmitSlip: (billId: string, slipUrl: string) => Promise<void> | void;
}

export const UserBillingView: React.FC<UserBillingViewProps> = ({
  resident,
  bill,
  onSubmitSlip
}) => {
  const [selectedTab, setSelectedTab] = useState<'current' | 'history'>('current');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedSlipPreview, setUploadedSlipPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptTargetBill, setReceiptTargetBill] = useState<UtilityBill | null>(null);
  const [allBills, setAllBills] = useState<UtilityBill[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // ดึงรายการบิลทั้งหมดของนักศึกษาคนนี้เพื่อแสดงในแท็บประวัติย้อนหลัง
  useEffect(() => {
    me.bills()
      .then((list) => setAllBills(list))
      .catch(() => {
        if (bill) setAllBills([bill]);
      });
  }, [bill]);

  if (!bill) {
    return (
      <div className="user-empty-state" style={{ padding: '48px 24px', textAlign: 'center', background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
        <Receipt size={48} className="text-gray-300 mb-3" style={{ margin: '0 auto 12px' }} />
        <div className="font-semibold text-slate-700">ไม่พบบิลค่าใช้จ่ายของห้อง {resident.roomNumber}</div>
        <div className="text-sm text-gray-500">เจ้าหน้าที่ยังไม่ได้ออกรอบบิลประจำเดือนนี้</div>
      </div>
    );
  }

  // รวมบิลที่ชำระแล้วจากฐานข้อมูล + ข้อมูลย้อนหลังตัวอย่าง (หากใน DB มีน้อย)
  const dbPaidBills = allBills.filter((b) => b.status === 'paid');
  const historyList: UtilityBill[] = dbPaidBills.length > 0 ? dbPaidBills : [
    {
      id: 'hist-2569-01',
      roomNumber: resident.roomNumber,
      residentName: resident.name,
      month: 'มกราคม 2569',
      rentAmount: 4500,
      waterPrev: 110,
      waterCurr: 120,
      waterUnitRate: 18,
      waterTotal: 180,
      elecPrev: 1400,
      elecCurr: 1532,
      elecUnitRate: 8,
      elecTotal: 1060,
      commonFee: 300,
      grandTotal: 6040,
      status: 'paid',
      paidAt: '15 ม.ค. 2569',
    },
    {
      id: 'hist-2568-12',
      roomNumber: resident.roomNumber,
      residentName: resident.name,
      month: 'ธันวาคม 2568',
      rentAmount: 4500,
      waterPrev: 102,
      waterCurr: 110,
      waterUnitRate: 18,
      waterTotal: 144,
      elecPrev: 1295,
      elecCurr: 1400,
      elecUnitRate: 8,
      elecTotal: 836,
      commonFee: 300,
      grandTotal: 5780,
      status: 'paid',
      paidAt: '14 ธ.ค. 2568',
    },
  ];

  // เลือกไฟล์รูปสลิปจากเครื่องจริง
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setUploadedSlipPreview(URL.createObjectURL(file));
  };

  // ใช้รูปสลิปตัวอย่าง (กรณีทดสอบโดยไม่มีไฟล์รูปในเครื่อง)
  const handleUseDemoSlip = () => {
    setSelectedFile(null);
    setUploadedSlipPreview('https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400&q=80');
  };

  const handleConfirmSubmitSlip = async () => {
    if (!uploadedSlipPreview) return;
    setIsSubmitting(true);
    try {
      let finalSlipUrl = uploadedSlipPreview;

      if (selectedFile) {
        finalSlipUrl = await upload(selectedFile, 'resident');
      }

      await onSubmitSlip(bill.id, finalSlipUrl);
      setSelectedFile(null);
      setUploadedSlipPreview(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      alert('ส่งสลิปโอนเงินเรียบร้อยแล้ว! เจ้าหน้าที่จะตรวจสอบและออกใบเสร็จให้ภายใน 24 ชม.');
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'อัปโหลดสลิปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="user-billing-container" style={{ maxWidth: '1120px' }}>
      {/* TABS HEADER */}
      <div className="user-subnav-tabs" style={{ marginBottom: '20px' }}>
        <button
          className={`subnav-tab ${selectedTab === 'current' ? 'active' : ''}`}
          onClick={() => setSelectedTab('current')}
        >
          บิลเดือนปัจจุบัน ({bill.month})
        </button>
        <button
          className={`subnav-tab ${selectedTab === 'history' ? 'active' : ''}`}
          onClick={() => setSelectedTab('history')}
        >
          ประวัติการชำระย้อนหลัง ({historyList.length})
        </button>
      </div>

      {selectedTab === 'current' ? (
        <div className="current-bill-content" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* STATUS BANNER */}
          <div
            className={`bill-user-status-strip ${bill.status}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderRadius: '14px',
              background:
                bill.status === 'paid'
                  ? '#ecfdf5'
                  : bill.status === 'pending_verification'
                  ? '#fffbeb'
                  : '#fff1f2',
              border:
                bill.status === 'paid'
                  ? '1px solid #a7f3d0'
                  : bill.status === 'pending_verification'
                  ? '1px solid #fde68a'
                  : '1px solid #fecdd3',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {bill.status === 'paid' && <CheckCircle2 size={22} className="text-emerald-600" />}
              {bill.status === 'pending_verification' && <Clock size={22} className="text-amber-600" />}
              {(bill.status === 'unpaid' || bill.status === 'overdue') && <AlertCircle size={22} className="text-rose-600" />}

              <div>
                <div style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>
                  {bill.status === 'paid' && 'ชำระเงินเรียบร้อยแล้ว'}
                  {bill.status === 'pending_verification' && 'ส่งสลิปแล้ว · รอเจ้าหน้าที่ตรวจสอบ'}
                  {(bill.status === 'unpaid' || bill.status === 'overdue') && 'รอการชำระเงินประจำเดือน'}
                </div>
                <div style={{ fontSize: '13px', color: '#475569', marginTop: '2px' }}>
                  {bill.status === 'paid' && `ออกใบเสร็จรับเงินเมื่อ ${bill.paidAt || '15 ก.พ. 2569'}`}
                  {bill.status === 'pending_verification' && 'ระบบจะอัปเดตสถานะและออกใบเสร็จให้ในระบบทันทีที่อนุมัติ'}
                  {(bill.status === 'unpaid' || bill.status === 'overdue') && 'กรุณาชำระเงินผ่าน PromptPay และแนบหลักฐานการโอนเงิน'}
                </div>
              </div>
            </div>

            {bill.status === 'paid' && (
              <button
                className="add-room-btn"
                onClick={() => setReceiptTargetBill(bill)}
              >
                <FileText size={16} />
                <span>เปิดดูใบเสร็จ</span>
              </button>
            )}
          </div>

          {/* 2-COLUMN WORKSPACE: LEFT = BILL DETAILS, RIGHT = PAYMENT & UPLOAD */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: bill.status !== 'paid' ? 'repeat(auto-fit, minmax(360px, 1fr))' : '1fr',
              gap: '20px',
              alignItems: 'start',
            }}
          >
            {/* LEFT CARD: DETAILED ITEMIZED RECEIPT */}
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
                padding: '24px',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: '16px',
                  marginBottom: '16px',
                  borderBottom: '1px solid #f1f5f9',
                }}
              >
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    รายละเอียดบิล · ห้อง {bill.roomNumber}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    หอพักนักศึกษา Rmutt Residence อาคาร A
                  </div>
                </div>
                <span
                  style={{
                    background: '#eff6ff',
                    color: '#1d4ed8',
                    fontWeight: 600,
                    fontSize: '13px',
                    padding: '6px 12px',
                    borderRadius: '999px',
                  }}
                >
                  {bill.month}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px dashed #e2e8f0' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>ค่าเช่าห้องพักรายเดือน</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>ห้องปรับอากาศ (เตียงเดี่ยว Standard)</div>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '15px', color: '#0f172a' }}>
                    ฿{bill.rentAmount.toLocaleString()}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px dashed #e2e8f0' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>ค่าน้ำประปา</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      เลขมิเตอร์ {bill.waterPrev} → {bill.waterCurr} ({bill.waterCurr - bill.waterPrev} หน่วย @ ฿{bill.waterUnitRate})
                    </div>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '15px', color: '#0f172a' }}>
                    ฿{bill.waterTotal.toLocaleString()}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px dashed #e2e8f0' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>ค่าไฟฟ้า</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      เลขมิเตอร์ {bill.elecPrev} → {bill.elecCurr} ({bill.elecCurr - bill.elecPrev} หน่วย @ ฿{bill.elecUnitRate})
                    </div>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '15px', color: '#0f172a' }}>
                    ฿{bill.elecTotal.toLocaleString()}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>ค่าบำรุงรักษาส่วนกลาง</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>ลิฟต์, แม่บ้านทำความสะอาดทางเดิน, Wi-Fi</div>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '15px', color: '#0f172a' }}>
                    ฿{bill.commonFee.toLocaleString()}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: '#f8fafc',
                    padding: '16px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    marginTop: '4px',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '15px', color: '#1e293b' }}>ยอดรวมที่ต้องชำระทั้งสิ้น</span>
                  <span style={{ fontWeight: 800, fontSize: '22px', color: '#1d6fd6' }}>
                    ฿{bill.grandTotal.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT CARD: QR & SLIP UPLOAD */}
            {bill.status !== 'paid' && (
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: '1px solid #e2e8f0',
                  padding: '24px',
                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <QrCode size={18} className="text-blue-600" />
                  <span style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>ชำระผ่าน PromptPay QR Code</span>
                </div>

                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '14px',
                    padding: '18px',
                    textAlign: 'center',
                    marginBottom: '20px',
                  }}
                >
                  <div
                    style={{
                      display: 'inline-block',
                      background: '#113f83',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 700,
                      padding: '4px 14px',
                      borderRadius: '999px',
                      marginBottom: '12px',
                    }}
                  >
                    พร้อมเพย์ PromptPay
                  </div>
                  <div style={{ background: '#fff', width: '160px', height: '160px', margin: '0 auto 12px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
                    <QrCode size={136} className="text-slate-900" />
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                    มหาวิทยาลัยราชมงคลธัญบุรี (หอพักนักศึกษา)
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    Biller ID: 0105556098765
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: '#1d6fd6', marginTop: '6px' }}>
                    ฿{bill.grandTotal.toLocaleString()} บาท
                  </div>
                </div>

                {/* สลิปที่ส่งไว้แล้ว */}
                {bill.slipUrl && !uploadedSlipPreview && (
                  <div
                    style={{
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '12px',
                      padding: '14px',
                      marginBottom: '16px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '13px', color: '#92400e', marginBottom: '8px' }}>
                      สลิปที่แนบไว้ล่าสุด (รอเจ้าหน้าที่ตรวจสอบ)
                    </div>
                    <img
                      src={assetUrl(bill.slipUrl)}
                      alt="สลิปที่ส่งแล้ว"
                      style={{ maxHeight: '200px', borderRadius: '8px', margin: '0 auto', display: 'block', objectFit: 'contain' }}
                    />
                  </div>
                )}

                {/* Slip Upload Area */}
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Upload size={16} className="text-blue-600" />
                    <span>แนบหลักฐานการโอนเงิน (สลิปธนาคาร)</span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />

                  {!uploadedSlipPreview ? (
                    <div>
                      <div
                        className="upload-dropzone"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={30} className="text-blue-500 mb-2" />
                        <div className="upload-cta">คลิกเพื่อเลือกรูปสลิปจากเครื่องของคุณ</div>
                        <div className="upload-hint">รองรับไฟล์ JPG, PNG, WebP (ขนาดไม่เกิน 5 MB)</div>
                      </div>

                      <div style={{ textAlign: 'center', marginTop: '10px' }}>
                        <button
                          type="button"
                          onClick={handleUseDemoSlip}
                          style={{ fontSize: '12px', color: '#2563eb', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                          หรือคลิกเพื่อใช้รูปสลิปตัวอย่าง (สำหรับทดสอบ)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="slip-uploaded-preview-box">
                      <div className="preview-top">
                        <span className="font-medium text-emerald-800">
                          ✓ เลือกสลิปแล้ว {selectedFile ? `(${selectedFile.name})` : '(สลิปตัวอย่าง)'}
                        </span>
                        <button 
                          type="button"
                          className="text-xs text-rose-600 font-semibold"
                          onClick={() => {
                            setSelectedFile(null);
                            setUploadedSlipPreview(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                        >
                          เปลี่ยนรูป
                        </button>
                      </div>

                      <div style={{ padding: '12px', textAlign: 'center' }}>
                        <img
                          src={uploadedSlipPreview}
                          alt="ตัวอย่างสลิป"
                          style={{ maxHeight: '220px', borderRadius: '8px', margin: '0 auto 8px', objectFit: 'contain' }}
                        />
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          ยอดชำระ: ฿{bill.grandTotal.toLocaleString()} บาท
                        </div>
                      </div>

                      <button
                        type="button"
                        className="confirm-slip-btn"
                        onClick={handleConfirmSubmitSlip}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? 'กำลังอัปโหลดสลิปไปยังเซิร์ฟเวอร์...' : 'ยืนยันและส่งสลิปให้อนุมัติ'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* TAB 2: HISTORY TAB (จัดเป็นการ์ดสวยงามและเป็นระเบียบ) */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Summary Header Card */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '20px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  background: '#eff6ff',
                  color: '#1d6fd6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={22} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>
                  ประวัติการชำระค่าเช่าและค่าสาธารณูปโภค · ห้อง {resident.roomNumber}
                </div>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                  สามารถกดดูใบเสร็จรับเงินอิเล็กทรอนิกส์ (E-Receipt) ย้อนหลังได้ทุกงวด
                </div>
              </div>
            </div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#059669', background: '#ecfdf5', padding: '6px 14px', borderRadius: '999px', border: '1px solid #a7f3d0' }}>
              ชำระตรงเวลา {historyList.length} งวด
            </div>
          </div>

          {/* History Cards List */}
          {historyList.map((item, idx) => (
            <div
              key={item.id}
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
                padding: '20px 24px',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '16px',
              }}
            >
              {/* Left Info */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 320px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Calendar size={16} className="text-blue-600" />
                  <span style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>
                    รอบบิล {item.month}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: '#ecfdf5',
                      color: '#059669',
                      fontSize: '12px',
                      fontWeight: 600,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      border: '1px solid #a7f3d0',
                    }}
                  >
                    <CheckCircle2 size={12} /> ชำระแล้ว
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '13px', color: '#475569' }}>
                  <span style={{ background: '#f8fafc', padding: '4px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    ค่าเช่า ฿{item.rentAmount.toLocaleString()}
                  </span>
                  <span style={{ background: '#f8fafc', padding: '4px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    ค่าน้ำ-ไฟ ฿{(item.waterTotal + item.elecTotal).toLocaleString()}
                  </span>
                  <span style={{ background: '#f8fafc', padding: '4px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    ส่วนกลาง ฿{item.commonFee.toLocaleString()}
                  </span>
                </div>

                <div style={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CreditCard size={13} />
                  <span>
                    ชำระเมื่อ {item.paidAt || '15 ม.ค. 2569'} · เลขที่ใบเสร็จ REC-{item.roomNumber}-25690{idx + 1}
                  </span>
                </div>
              </div>

              {/* Right Amount & Action */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '20px',
                  marginLeft: 'auto',
                }}
              >
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>ยอดชำระสุทธิ</div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                    ฿{item.grandTotal.toLocaleString()}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setReceiptTargetBill(item)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: '#eff6ff',
                    color: '#1d4ed8',
                    border: '1px solid #bfdbfe',
                    padding: '9px 14px',
                    borderRadius: '10px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <FileText size={15} />
                  <span>ดูใบเสร็จ</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* E-RECEIPT MODAL */}
      {receiptTargetBill && (
        <div className="modal-backdrop" onClick={() => setReceiptTargetBill(null)}>
          <div className="modal-container receipt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <Receipt size={22} />
                </div>
                <div>
                  <h3 className="modal-title">ใบเสร็จรับเงิน / Receipt</h3>
                  <p className="modal-sub">มหาวิทยาลัยราชมงคลธัญบุรี · หอพักนักศึกษา Rmutt Residence</p>
                </div>
              </div>
              <button className="modal-close-btn" onClick={() => setReceiptTargetBill(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body receipt-printable">
              <div className="receipt-watermark-box">
                <div className="receipt-head-row">
                  <div>
                    <div className="receipt-org">มหาวิทยาลัยราชมงคลธัญบุรี (Rmutt University)</div>
                    <div className="receipt-org-sub">สำนักงานบริหารทรัพย์สินและหอพักนักศึกษา</div>
                    <div className="receipt-tax">เลขประจำตัวผู้เสียภาษี: 0105556098765</div>
                  </div>
                  <div className="receipt-meta-right">
                    <div className="rec-no">เลขที่: REC-{receiptTargetBill.roomNumber}-256902</div>
                    <div className="rec-date">วันที่: {receiptTargetBill.paidAt || '15 ก.พ. 2569'}</div>
                  </div>
                </div>

                <div className="receipt-divider"></div>

                <div className="receipt-customer-info">
                  <div><strong>ได้รับเงินจาก:</strong> {resident.name} (รหัสนักศึกษา {resident.studentId})</div>
                  <div><strong>ห้องพัก:</strong> ห้อง {receiptTargetBill.roomNumber} อาคาร A (คณะ{resident.faculty})</div>
                </div>

                <table className="receipt-table">
                  <thead>
                    <tr>
                      <th>ลำดับ</th>
                      <th>รายการค่าใช้จ่าย</th>
                      <th style={{ textAlign: 'right' }}>จำนวนเงิน (บาท)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>1</td>
                      <td>ค่าเช่าห้องพักรายเดือน ประจำเดือน {receiptTargetBill.month}</td>
                      <td style={{ textAlign: 'right' }}>{receiptTargetBill.rentAmount.toLocaleString()}.00</td>
                    </tr>
                    <tr>
                      <td>2</td>
                      <td>ค่าน้ำประปา ({receiptTargetBill.waterCurr - receiptTargetBill.waterPrev} หน่วย)</td>
                      <td style={{ textAlign: 'right' }}>{receiptTargetBill.waterTotal.toLocaleString()}.00</td>
                    </tr>
                    <tr>
                      <td>3</td>
                      <td>ค่าไฟฟ้า ({receiptTargetBill.elecCurr - receiptTargetBill.elecPrev} หน่วย)</td>
                      <td style={{ textAlign: 'right' }}>{receiptTargetBill.elecTotal.toLocaleString()}.00</td>
                    </tr>
                    <tr>
                      <td>4</td>
                      <td>ค่าบำรุงรักษาส่วนกลางและอินเทอร์เน็ต</td>
                      <td style={{ textAlign: 'right' }}>{receiptTargetBill.commonFee.toLocaleString()}.00</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <th colSpan={2} style={{ textAlign: 'right' }}>จำนวนเงินรวมทั้งสิ้น:</th>
                      <th style={{ textAlign: 'right', color: '#1d6fd6', fontSize: '16px' }}>
                        ฿{receiptTargetBill.grandTotal.toLocaleString()}.00
                      </th>
                    </tr>
                  </tfoot>
                </table>

                <div className="receipt-stamp-row">
                  <div className="stamp-box">
                    <span className="stamp-circle">ชำระแล้ว<br />PAID</span>
                  </div>
                  <div className="sig-box">
                    <div className="sig-line"></div>
                    <div className="sig-label">(นายสมบัติ บริหารทรัพย์)</div>
                    <div className="sig-role">เจ้าหน้าที่การเงิน หอพักนักศึกษา Rmutt Residence</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button 
                className="btn-modal-cancel mr-2"
                onClick={() => window.print()}
              >
                <Download size={15} className="inline mr-1" />
                พิมพ์ / บันทึก PDF
              </button>
              <button className="btn-modal-cancel" onClick={() => setReceiptTargetBill(null)}>
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};