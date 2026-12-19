import React from 'react';
import { Printer, X, FileText } from 'lucide-react';
import type { DormBooking } from '../types';
import { assetUrl } from '../api';

interface BookingDocumentModalProps {
  booking: DormBooking | null;
  onClose: () => void;
}

export const BookingDocumentModal: React.FC<BookingDocumentModalProps> = ({ booking, onClose }) => {
  if (!booking) return null;

  const slipSrc = assetUrl(booking.slipUrl);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-container"
        style={{ maxWidth: '820px', width: '95%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-badge">
              <FileText size={20} />
            </div>
            <div>
              <h3 className="modal-title">เอกสารใบจองหอพักนักศึกษา ({booking.bookingNo || `#${booking.id}`})</h3>
              <p className="modal-sub">มหาวิทยาลัยเทคโนโลยีราชมงคลธัญบุรี · รูปแบบเอกสารทางการ</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="add-room-btn secondary"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              <span>พิมพ์ใบจอง</span>
            </button>
            <button type="button" className="modal-close-btn" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ maxHeight: '76vh', overflowY: 'auto', background: '#f8fafc' }}>
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '28px 32px',
              color: '#0f172a',
              fontSize: '14px',
              lineHeight: 1.85,
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '18px' }}>
              <div style={{ fontSize: '18px', fontWeight: 700 }}>ใบจองหอพักนักศึกษา</div>
              <div style={{ fontSize: '16px', fontWeight: 700 }}>มหาวิทยาลัยเทคโนโลยีราชมงคลธัญบุรี</div>
              <div style={{ fontSize: '13px', color: '#475569' }}>
                (โปรดกรอกรายละเอียดให้ครบถ้วนทุกช่องและชัดเจนถูกต้อง)
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                เลขที่ใบจอง: <strong>{booking.bookingNo || '-'}</strong>
                {booking.studentId ? ` · รหัสนักศึกษา: ${booking.studentId}` : ''}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                ข้าพเจ้า <strong>{booking.prefix} {booking.firstName}</strong>{' '}
                นามสกุล <strong>{booking.lastName}</strong>{' '}
                อายุ <strong>{booking.age}</strong> ปี{' '}
                ศาสนา <strong>{booking.religion}</strong>
              </div>
              <div>
                เป็นนักศึกษาชั้นปีที่ <strong>{booking.yearLevel}</strong>{' '}
                หลักสูตร <strong>{booking.programYears}</strong> ปี{' '}
                คณะ <strong>{booking.faculty}</strong>{' '}
                สาขาวิชา <strong>{booking.department || '-'}</strong>{' '}
                วิชาเอก <strong>{booking.major || '-'}</strong>{' '}
                โทรศัพท์มือถือ <strong>{booking.phone}</strong>
              </div>
              <div>
                ที่อยู่ตามบัตรประชาชน บ้านเลขที่ <strong>{booking.houseNo || '-'}</strong>{' '}
                หมู่ที่ <strong>{booking.moo || '-'}</strong>{' '}
                หมู่บ้าน <strong>{booking.village || '-'}</strong>{' '}
                ซอย <strong>{booking.soi || '-'}</strong>{' '}
                ถนน <strong>{booking.road || '-'}</strong>{' '}
                ตำบล/แขวง <strong>{booking.subdistrict || '-'}</strong>{' '}
                อำเภอ/เขต <strong>{booking.district || '-'}</strong>{' '}
                จังหวัด <strong>{booking.province || '-'}</strong>{' '}
                รหัสไปรษณีย์ <strong>{booking.postalCode || '-'}</strong>
              </div>

              <div style={{ marginTop: '4px' }}>
                <span>( {booking.occupancyType === 'single' ? '✓' : ' '} ) พักคนเดียว</span>
                <span style={{ marginLeft: '24px' }}>
                  ( {booking.occupancyType === 'shared' ? '✓' : ' '} ) มีผู้ร่วมอาศัย 1 คน
                  {booking.occupancyType === 'shared' && booking.roommateName ? ` : ${booking.roommateName}` : ''}
                </span>
              </div>

              <div>
                หมายเลขห้อง (เดิม) <strong>{booking.isRenewal ? (booking.previousRoomNumber || '-') : '-'}</strong>{' '}
                <span style={{ color: '#64748b', fontSize: '12px' }}>(กรอกเฉพาะกรณีต่อสัญญาห้องเดิม)</span>
                {booking.preferredRoomNumber && (
                  <span style={{ marginLeft: '16px' }}>
                    ห้องที่ประสงค์เข้าพัก: <strong>{booking.preferredRoomNumber}</strong>
                  </span>
                )}
              </div>

              <div style={{ marginTop: '8px' }}>
                <div style={{ fontWeight: 600 }}>ประเภทห้องพักที่มีความประสงค์เข้าพัก</div>
                <div>( ✓ ) {booking.preferredRoomType || 'ห้องปรับอากาศ'}</div>
              </div>

              <div style={{ marginTop: '6px' }}>
                <div style={{ fontWeight: 600 }}>ข้าพเจ้าได้ชำระเงิน ค่าจองห้องพัก</div>
                <div>
                  ( ✓ ) {booking.preferredRoomType || 'ห้องปรับอากาศ'} {booking.bookingFee.toLocaleString()}.- บาท (สองพันแปดร้อยบาทถ้วน)
                </div>
                <div style={{ textIndent: '24px', marginTop: '4px' }}>
                  และข้าพเจ้ายินดีจะปฏิบัติตามระเบียบข้อบังคับหรือประกาศต่างๆ ของมหาวิทยาลัยฯ โดยเคร่งครัดทุกประการในการเข้าพัก
                  เอกสารนี้ถือเป็นพันธะระหว่างนักศึกษากับมหาวิทยาลัยฯ
                </div>
              </div>

              <div style={{ textAlign: 'center', fontWeight: 700, fontStyle: 'italic', margin: '10px 0' }}>
                ***นักศึกษาต้องพักภายในหอพัก 1 ปีการศึกษา และพักได้ไม่เกิน 2 ท่านต่อห้อง***
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '24px',
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px dashed #cbd5e1',
                }}
              >
                <div>
                  <div>ลงชื่อ: <strong>{booking.prefix}{booking.firstName} {booking.lastName}</strong> (ผู้จอง)</div>
                  <div>วันที่: <strong>{booking.createdAt || '-'}</strong></div>
                </div>
                <div>
                  <div>
                    ลงชื่อ: <strong>{booking.receivedBy || 'รอเจ้าหน้าที่รับจอง'}</strong> (ผู้รับจอง)
                  </div>
                  <div>วันที่: <strong>{booking.receivedAt || '-'}</strong></div>
                  {booking.assignedRoomNumber && (
                    <div>จัดสรรห้องพัก: <strong style={{ color: '#1d4ed8' }}>ห้อง {booking.assignedRoomNumber}</strong></div>
                  )}
                  {booking.adminNote && (
                    <div style={{ fontSize: '12px', color: '#475569' }}>หมายเหตุเจ้าหน้าที่: {booking.adminNote}</div>
                  )}
                </div>
              </div>

              <div
                style={{
                  marginTop: '14px',
                  border: '1.5px solid #0f172a',
                  padding: '8px 12px',
                  fontSize: '13px',
                  fontWeight: 600,
                  textAlign: 'center',
                }}
              >
                หมายเหตุ : สำนักงานหอพักนักศึกษาขอสงวนสิทธิ์ไม่คืนเงินค่าบำรุงหอพักล่วงหน้าไม่ว่ากรณีใดๆ ทั้งสิ้น
              </div>

              {slipSrc && (
                <div style={{ marginTop: '14px', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: '#475569', marginBottom: '6px' }}>
                    หลักฐานการชำระค่าจองห้องพัก (2,800.- บาท)
                  </div>
                  <img
                    src={slipSrc}
                    alt="สลิปค่าจองหอพัก"
                    onClick={() => window.open(slipSrc, '_blank')}
                    style={{
                      maxHeight: '220px',
                      margin: '0 auto',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      cursor: 'pointer',
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-modal-cancel" onClick={onClose}>
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
