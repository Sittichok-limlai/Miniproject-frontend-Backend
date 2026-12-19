import React, { useState } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Check,
  X,
} from 'lucide-react';
import type { BookingStatus, DormBooking, Room } from '../../types';
import { BookingDocumentModal } from '../BookingDocumentModal';

interface BookingsViewProps {
  bookings: DormBooking[];
  rooms: Room[];
  onApproveBooking: (id: string, body: { assignedRoomNumber?: string; adminNote?: string }) => Promise<void> | void;
  onRejectBooking: (id: string, adminNote?: string) => Promise<void> | void;
}

export const BookingsView: React.FC<BookingsViewProps> = ({
  bookings,
  rooms,
  onApproveBooking,
  onRejectBooking,
}) => {
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [docPreview, setDocPreview] = useState<DormBooking | null>(null);

  const [approveTarget, setApproveTarget] = useState<DormBooking | null>(null);
  const [assignedRoom, setAssignedRoom] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const vacantRooms = rooms.filter((r) => r.status === 'vacant');

  const filtered = bookings.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const fullName = `${b.prefix}${b.firstName} ${b.lastName}`.toLowerCase();
      const match =
        b.bookingNo.toLowerCase().includes(q) ||
        fullName.includes(q) ||
        b.studentId.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.faculty.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const openApproveModal = (b: DormBooking) => {
    setApproveTarget(b);
    setAssignedRoom(b.preferredRoomNumber || (b.isRenewal ? b.previousRoomNumber || '' : '') || vacantRooms[0]?.roomNumber || '');
    setAdminNote('');
  };

  const handleConfirmApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget || isProcessing) return;
    setIsProcessing(true);
    try {
      await onApproveBooking(approveTarget.id, {
        assignedRoomNumber: assignedRoom.trim() || undefined,
        adminNote: adminNote.trim() || undefined,
      });
      setApproveTarget(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (b: DormBooking) => {
    const reason = window.prompt(`ระบุเหตุผลที่ไม่อนุมัติใบจอง ${b.bookingNo}:`, 'หลักฐานการชำระเงินไม่ครบถ้วน');
    if (reason === null) return;
    await onRejectBooking(b.id, reason.trim() || undefined);
  };

  return (
    <div className="repairs-view-container">
      <div className="view-header-row">
        <div>
          <h2 className="view-title">ใบจองหอพักนักศึกษา (Dormitory Bookings)</h2>
          <p className="view-subtitle">
            ตรวจสอบแบบฟอร์มใบจองหอพัก มทร.ธัญบุรี, สลิปค่าจอง 2,800.- บาท และลงนามผู้รับจอง
          </p>
        </div>
      </div>

      <div className="table-filter-bar">
        <div className="status-chips-group">
          <button
            className={`status-chip ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            ทั้งหมด ({bookings.length})
          </button>
          <button
            className={`status-chip urgent ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            <Clock size={14} className="inline mr-1" />
            รอรับจอง ({bookings.filter((b) => b.status === 'pending').length})
          </button>
          <button
            className={`status-chip completed ${statusFilter === 'approved' ? 'active' : ''}`}
            onClick={() => setStatusFilter('approved')}
          >
            <CheckCircle2 size={14} className="inline mr-1" />
            รับจองแล้ว ({bookings.filter((b) => b.status === 'approved').length})
          </button>
          <button
            className={`status-chip ${statusFilter === 'rejected' ? 'active' : ''}`}
            onClick={() => setStatusFilter('rejected')}
          >
            <XCircle size={14} className="inline mr-1" />
            ไม่อนุมัติ ({bookings.filter((b) => b.status === 'rejected').length})
          </button>
        </div>

        <div className="search-input-group">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="ค้นหาเลขที่ใบจอง, ชื่อ, รหัสนักศึกษา, คณะ..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="table-search-input"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="content-box" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
          ไม่พบรายการใบจองหอพักในเงื่อนไขที่เลือก
        </div>
      ) : (
        <div className="repair-tickets-grid">
          {filtered.map((b) => (
            <div key={b.id} className="repair-ticket-card">
              <div className="ticket-card-header">
                <div className="ticket-left-info">
                  <span className="ticket-room-pill">{b.bookingNo || `#${b.id}`}</span>
                  <span className="ticket-cat-tag">
                    {b.isRenewal ? `ต่อสัญญาห้อง ${b.previousRoomNumber || '-'}` : 'ผู้จองใหม่'}
                  </span>
                </div>
                <div className="ticket-right-info">
                  <span className={`repair-status-pill ${b.status === 'approved' ? 'completed' : b.status === 'rejected' ? 'cancelled' : 'pending'}`}>
                    {b.status === 'pending' && 'รอรับจอง'}
                    {b.status === 'approved' && 'รับจองแล้ว'}
                    {b.status === 'rejected' && 'ไม่อนุมัติ'}
                  </span>
                </div>
              </div>

              <h3 className="ticket-title">
                {b.prefix}{b.firstName} {b.lastName}
              </h3>
              <p className="ticket-description">
                รหัส: {b.studentId || '-'} · ชั้นปีที่ {b.yearLevel} (หลักสูตร {b.programYears} ปี) · คณะ{b.faculty}
                {b.department ? ` (${b.department})` : ''}
              </p>

              <div className="ticket-meta-box">
                <div className="meta-line">
                  <span className="meta-lbl">รูปแบบการพัก:</span>
                  <span className="meta-val">
                    {b.occupancyType === 'shared'
                      ? `มีผู้ร่วมอาศัย 1 คน${b.roommateName ? ` (${b.roommateName})` : ''}`
                      : 'พักคนเดียว'}
                  </span>
                </div>
                <div className="meta-line">
                  <span className="meta-lbl">ห้องที่ต้องการ/ได้จัดสรร:</span>
                  <span className="meta-val">
                    {b.assignedRoomNumber
                      ? `จัดสรรห้อง ${b.assignedRoomNumber}`
                      : b.preferredRoomNumber
                      ? `ประสงค์ห้อง ${b.preferredRoomNumber}`
                      : 'ให้เจ้าหน้าที่จัดสรร'}
                  </span>
                </div>
                <div className="meta-line">
                  <span className="meta-lbl">ค่าจองห้องพัก:</span>
                  <span className="meta-val text-blue-800 font-semibold">
                    ฿{b.bookingFee.toLocaleString()} {b.slipUrl ? '(แนบสลิปแล้ว)' : '(ยังไม่แนบสลิป)'}
                  </span>
                </div>
                <div className="meta-line">
                  <span className="meta-lbl">วันที่จอง / เบอร์โทร:</span>
                  <span className="meta-val">{b.createdAt} · {b.phone}</span>
                </div>
                {b.receivedBy && (
                  <div className="meta-line">
                    <span className="meta-lbl">ผู้รับจอง:</span>
                    <span className="meta-val">{b.receivedBy} ({b.receivedAt || '-'})</span>
                  </div>
                )}
              </div>

              <div className="ticket-card-actions" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  className="add-room-btn secondary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => setDocPreview(b)}
                >
                  <FileText size={15} />
                  <span>เปิดดูเอกสารใบจองฉบับเต็ม</span>
                </button>

                {b.status === 'pending' && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn-complete-repair"
                      style={{ flex: 1 }}
                      onClick={() => openApproveModal(b)}
                    >
                      <Check size={15} />
                      <span>ลงชื่อรับจอง</span>
                    </button>
                    <button
                      type="button"
                      className="btn-modal-cancel"
                      style={{ color: '#dc2626', borderColor: '#fecaca' }}
                      onClick={() => handleReject(b)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal ยืนยันรับจองและจัดสรรห้อง */}
      {approveTarget && (
        <div className="modal-backdrop" onClick={() => setApproveTarget(null)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <h3 className="modal-title">รับจองหอพัก ({approveTarget.bookingNo})</h3>
                  <p className="modal-sub">
                    ผู้จอง: {approveTarget.prefix}{approveTarget.firstName} {approveTarget.lastName}
                  </p>
                </div>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setApproveTarget(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmApprove}>
              <div className="modal-body">
                <div className="form-group mb-3">
                  <label>หมายเลขห้องพักที่จัดสรรให้:</label>
                  <input
                    type="text"
                    className="form-input"
                    list="booking-vacant-rooms"
                    value={assignedRoom}
                    onChange={(e) => setAssignedRoom(e.target.value)}
                    placeholder="เช่น 104 หรือเลือกจากห้องว่าง"
                  />
                  <datalist id="booking-vacant-rooms">
                    {vacantRooms.map((r) => (
                      <option key={r.id} value={r.roomNumber}>
                        ห้อง {r.roomNumber} (ชั้น {r.floor} · {r.type})
                      </option>
                    ))}
                  </datalist>
                </div>

                <div className="form-group">
                  <label>หมายเหตุผู้รับจอง (ถ้ามี):</label>
                  <input
                    type="text"
                    className="form-input"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="เช่น ชำระค่าจองครบ 2,800 บาทแล้ว"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-modal-cancel mr-2"
                  onClick={() => setApproveTarget(null)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="add-room-btn" disabled={isProcessing}>
                  <Check size={15} />
                  <span>{isProcessing ? 'กำลังบันทึก...' : 'ยืนยันลงชื่อผู้รับจอง'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BookingDocumentModal booking={docPreview} onClose={() => setDocPreview(null)} />
    </div>
  );
};
