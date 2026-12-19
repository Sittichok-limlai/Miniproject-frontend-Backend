import React from 'react';
import { Printer, X, FileText } from 'lucide-react';
import type { RepairTicket } from '../types';
import { assetUrl } from '../api';

interface RepairDocumentModalProps {
  ticket: RepairTicket | null;
  onClose: () => void;
}

export const RepairDocumentModal: React.FC<RepairDocumentModalProps> = ({ ticket, onClose }) => {
  if (!ticket) return null;

  const cleanDescription = ticket.description.replace(/\[รูปประกอบ:\s*\/uploads\/[^\]]+\]/g, '').trim();
  const imgMatch = ticket.description.match(/\[รูปประกอบ:\s*(\/uploads\/[^\]]+)\]/);
  const imageUrl = imgMatch ? assetUrl(imgMatch[1]) : undefined;

  const items =
    ticket.items && ticket.items.length > 0
      ? ticket.items
      : [ticket.title, cleanDescription].filter(Boolean);

  const entryPermission = ticket.entryPermission ?? 'owner_open';
  const result =
    ticket.repairResult ?? (ticket.status === 'completed' ? 'completed' : undefined);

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
              <h3 className="modal-title">
                ใบแจ้งซ่อม ห้องพักนักศึกษา มทร.ธัญบุรี ({ticket.ticketNo || `#${ticket.id}`})
              </h3>
              <p className="modal-sub">เล่มที่ {ticket.bookNo || '121'} · รูปแบบเอกสารทางการ</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="add-room-btn secondary"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              <span>พิมพ์ใบแจ้งซ่อม</span>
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
              lineHeight: 1.8,
            }}
          >
            {/* Header เอกสาร */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <div>เล่มที่ <strong>{ticket.bookNo || '121'}</strong></div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '18px', fontWeight: 700 }}>ใบแจ้งซ่อม</div>
                <div style={{ fontSize: '15px', fontWeight: 700 }}>ห้องพักนักศึกษา มทร.ธัญบุรี</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div>เลขที่ <strong>{ticket.ticketNo || ticket.id}</strong></div>
                <div style={{ fontSize: '13px' }}>วันที่ {ticket.reportedAt || '-'}</div>
              </div>
            </div>

            <div style={{ marginBottom: '10px', fontSize: '13px' }}>
              เรียน ผู้จัดการหอพักนักศึกษา ผ่าน ฝ่ายซ่อมบำรุงหอพักนักศึกษา
            </div>

            {/* ส่วนที่ 1 */}
            <div style={{ background: '#94a3b8', color: '#0f172a', fontWeight: 700, padding: '2px 10px', marginBottom: '6px' }}>
              ส่วนที่ 1 ข้อมูลผู้แจ้ง
            </div>
            <div style={{ marginBottom: '12px', paddingLeft: '6px' }}>
              <div>ข้าพเจ้า <strong>{ticket.residentName}</strong></div>
              <div>
                ผู้พักอาศัย ห้อง <strong>{ticket.roomNumber}</strong>
                <span style={{ marginLeft: '28px' }}>
                  (มือถือ) <strong>{ticket.contactPhone || '-'}</strong>
                </span>
              </div>
            </div>

            {/* ส่วนที่ 2 */}
            <div style={{ background: '#94a3b8', color: '#0f172a', fontWeight: 700, padding: '2px 10px', marginBottom: '6px' }}>
              ส่วนที่ 2 แจ้งซ่อม
            </div>
            <div style={{ marginBottom: '12px', paddingLeft: '6px' }}>
              <div style={{ fontWeight: 600 }}>
                รายการที่แจ้งซ่อม <span style={{ fontWeight: 400, color: '#475569' }}>({ticket.category} · {ticket.priority})</span>
              </div>
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} style={{ borderBottom: '1px dotted #94a3b8', minHeight: '24px' }}>
                  {idx + 1}. {items[idx] || ''}
                </div>
              ))}
              {cleanDescription && (
                <div style={{ marginTop: '6px', fontSize: '13px', color: '#334155' }}>
                  รายละเอียดเพิ่มเติม: {cleanDescription}
                </div>
              )}
              {imageUrl && (
                <div style={{ marginTop: '10px' }}>
                  <img
                    src={imageUrl}
                    alt="รูปจุดที่ชำรุด"
                    onClick={() => window.open(imageUrl, '_blank')}
                    style={{ maxHeight: '160px', borderRadius: '6px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                  />
                </div>
              )}
            </div>

            {/* ส่วนที่ 3 */}
            <div style={{ background: '#94a3b8', color: '#0f172a', fontWeight: 700, padding: '2px 10px', marginBottom: '6px' }}>
              ส่วนที่ 3 วันและเวลาที่สามารถเข้าซ่อมได้
            </div>
            <div style={{ marginBottom: '14px', paddingLeft: '6px' }}>
              <div>
                วัน/เวลา ที่สามารถเข้าซ่อมได้วันที่ <strong>{ticket.preferredDate || '-'}</strong>
                <span style={{ marginLeft: '28px' }}>เวลา <strong>{ticket.preferredTime || '-'}</strong></span>
              </div>
              <div>
                การเปิดห้องให้ช่างเข้าซ่อม{' '}
                <span style={{ marginLeft: '12px' }}>
                  ({entryPermission === 'owner_open' ? '✓' : ' '}) 1. เจ้าของรับผิดชอบเปิดให้เอง
                </span>
                <span style={{ marginLeft: '18px' }}>
                  ({entryPermission === 'staff_allowed' ? '✓' : ' '}) 2. ให้สิทธิเจ้าหน้าที่ซ่อมบำรุง เข้าซ่อมได้เลย
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '10px' }}>
                <div>ลงชื่อ <strong>{ticket.residentName}</strong> ผู้แจ้ง</div>
                <div>ลงชื่อ <strong>{ticket.receivedBy || '....................'}</strong> ผู้รับแจ้ง</div>
              </div>
            </div>

            {/* ส่วนที่ 4 */}
            <div style={{ background: '#94a3b8', color: '#0f172a', fontWeight: 700, padding: '2px 10px', marginBottom: '6px' }}>
              ส่วนที่ 4 รายงานการเข้าซ่อมห้องพักนักศึกษา (สำหรับเจ้าหน้าที่สำนักงานหอพักฯ)
            </div>
            <div style={{ paddingLeft: '6px' }}>
              <div>
                วันที่เข้าซ่อม <strong>{ticket.repairVisitDate || '-'}</strong>
                <span style={{ marginLeft: '28px' }}>
                  ({result === 'completed' ? '✓' : ' '}) เรียบร้อย
                </span>
                <span style={{ marginLeft: '16px' }}>
                  ({result === 'incomplete' ? '✓' : ' '}) ไม่เรียบร้อย
                </span>
              </div>
              <div>
                หากไม่เรียบร้อยสาเหตุ:{' '}
                <span style={{ marginLeft: '8px' }}>
                  ({ticket.incompleteReason === 'ห้องล็อคกุญแจไม่สามารถเข้าซ่อมได้' ? '✓' : ' '}) 1. ห้องล็อคกุญแจไม่สามารถเข้าซ่อมได้
                </span>
                <span style={{ marginLeft: '14px' }}>
                  ({ticket.incompleteReason === 'เจ้าของห้องไม่อยู่ตามเวลานัด' ? '✓' : ' '}) 2. เจ้าของห้องไม่อยู่ตามเวลานัด
                </span>
              </div>
              <div style={{ textAlign: 'right', marginTop: '10px' }}>
                ลงชื่อ <strong>{ticket.technician || '....................'}</strong> เจ้าหน้าที่ผู้ซ่อม
              </div>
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
