import React, { useState } from 'react';
import {
  Wrench,
  AlertTriangle,
  Clock,
  CheckCircle2,
  User,
  Search,
  Check,
  Image as ImageIcon,
  FileText,
  Calendar,
  KeyRound,
  X,
} from 'lucide-react';
import type { RepairTicket, RepairStatus, RepairPriority } from '../../types';
import { assetUrl, type RepairReportInput } from '../../api';
import { RepairDocumentModal } from '../RepairDocumentModal';

interface RepairsViewProps {
  repairs: RepairTicket[];
  onAssignTechnician: (ticketId: string, techName: string) => void;
  onSubmitRepairReport: (ticketId: string, report: RepairReportInput) => Promise<void> | void;
}

const TECHNICIANS = [
  'ช่างสมชาย (ช่างประจำอาคาร)',
  'ช่างวิชัย (ช่างระบบไฟฟ้า-แอร์)',
  'ช่างประเสริฐ (ช่างประปา-สุขภัณฑ์)',
];

const INCOMPLETE_REASONS = [
  'ห้องล็อคกุญแจไม่สามารถเข้าซ่อมได้',
  'เจ้าของห้องไม่อยู่ตามเวลานัด',
];

export const RepairsView: React.FC<RepairsViewProps> = ({
  repairs,
  onAssignTechnician,
  onSubmitRepairReport,
}) => {
  const [statusFilter, setStatusFilter] = useState<RepairStatus | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTechMap, setSelectedTechMap] = useState<Record<string, string>>({});
  const [docPreviewTicket, setDocPreviewTicket] = useState<RepairTicket | null>(null);

  // ส่วนที่ 4: Modal รายงานการเข้าซ่อม
  const [reportTarget, setReportTarget] = useState<RepairTicket | null>(null);
  const [visitDate, setVisitDate] = useState(new Date().toISOString().slice(0, 10));
  const [repairResult, setRepairResult] = useState<'completed' | 'incomplete'>('completed');
  const [incompleteReason, setIncompleteReason] = useState(INCOMPLETE_REASONS[0]);
  const [reportTechnician, setReportTechnician] = useState(TECHNICIANS[0]);
  const [isSavingReport, setIsSavingReport] = useState(false);

  const filteredTickets = repairs.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchRoom = r.roomNumber.toLowerCase().includes(term);
      const matchTitle = r.title.toLowerCase().includes(term);
      const matchNo = r.ticketNo.toLowerCase().includes(term);
      const matchTech = r.technician?.toLowerCase().includes(term);
      if (!matchRoom && !matchTitle && !matchTech && !matchNo) return false;
    }
    return true;
  });

  // แยกรูปภาพที่นักศึกษาแนบมาออกจากข้อความรายละเอียด
  const parseTicketDescription = (desc: string) => {
    const match = desc.match(/\[รูปประกอบ:\s*(\/uploads\/[^\]]+)\]/);
    if (!match) return { cleanText: desc, imageUrl: undefined };
    return {
      cleanText: desc.replace(match[0], '').trim(),
      imageUrl: assetUrl(match[1]),
    };
  };

  const openReportModal = (ticket: RepairTicket) => {
    setReportTarget(ticket);
    setVisitDate(ticket.repairVisitDate || new Date().toISOString().slice(0, 10));
    setRepairResult(ticket.repairResult || 'completed');
    setIncompleteReason(ticket.incompleteReason || INCOMPLETE_REASONS[0]);
    setReportTechnician(ticket.technician || TECHNICIANS[0]);
  };

  const handleConfirmReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || isSavingReport) return;
    setIsSavingReport(true);
    try {
      await onSubmitRepairReport(reportTarget.id, {
        repairVisitDate: visitDate || undefined,
        repairResult,
        incompleteReason: repairResult === 'incomplete' ? incompleteReason : undefined,
        technician: reportTechnician || undefined,
      });
      setReportTarget(null);
    } finally {
      setIsSavingReport(false);
    }
  };

  const getPriorityBadge = (p: RepairPriority) => {
    switch (p) {
      case 'ด่วนมาก':
        return <span className="priority-badge urgent"><AlertTriangle size={12} /> ด่วนมาก</span>;
      case 'ปกติ':
        return <span className="priority-badge normal">ปกติ</span>;
      case 'รอได้':
        return <span className="priority-badge low">รอได้</span>;
    }
  };

  const getStatusBadge = (s: RepairStatus) => {
    switch (s) {
      case 'pending':
        return <span className="repair-status-pill pending"><Clock size={13} /> รอดำเนินการ</span>;
      case 'in_progress':
        return <span className="repair-status-pill in_progress"><Wrench size={13} /> กำลังดำเนินการ</span>;
      case 'completed':
        return <span className="repair-status-pill completed"><CheckCircle2 size={13} /> เรียบร้อย</span>;
      case 'cancelled':
        return <span className="repair-status-pill cancelled">ยกเลิก</span>;
    }
  };

  return (
    <div className="repairs-view-container">
      {/* Header */}
      <div className="view-header-row">
        <div>
          <h2 className="view-title">รายการแจ้งซ่อมบำรุง (ใบแจ้งซ่อม มทร.ธัญบุรี)</h2>
          <p className="view-subtitle">ตรวจสอบข้อมูลผู้แจ้ง วันเวลานัด สิทธิ์การเปิดห้อง มอบหมายช่าง และบันทึกรายงานผลเข้าซ่อม</p>
        </div>
      </div>

      {/* FILTERS */}
      <div className="table-filter-bar">
        <div className="status-chips-group">
          <button
            className={`status-chip ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            ทั้งหมด ({repairs.length})
          </button>
          <button
            className={`status-chip urgent ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            <Clock size={14} className="inline mr-1" />
            รอดำเนินการ ({repairs.filter((r) => r.status === 'pending').length})
          </button>
          <button
            className={`status-chip in_progress ${statusFilter === 'in_progress' ? 'active' : ''}`}
            onClick={() => setStatusFilter('in_progress')}
          >
            <Wrench size={14} className="inline mr-1" />
            กำลังซ่อม ({repairs.filter((r) => r.status === 'in_progress').length})
          </button>
          <button
            className={`status-chip completed ${statusFilter === 'completed' ? 'active' : ''}`}
            onClick={() => setStatusFilter('completed')}
          >
            <CheckCircle2 size={14} className="inline mr-1" />
            เรียบร้อย ({repairs.filter((r) => r.status === 'completed').length})
          </button>
        </div>

        <div className="search-input-group">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="ค้นหาเลขที่ใบงาน, เลขห้อง, อาการ, ช่าง..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="table-search-input"
          />
        </div>
      </div>

      {/* TICKETS LIST */}
      <div className="repair-tickets-grid">
        {filteredTickets.map((ticket) => {
          const { cleanText, imageUrl } = parseTicketDescription(ticket.description);
          const chosenTech = selectedTechMap[ticket.id] || TECHNICIANS[0];
          const items = ticket.items && ticket.items.length > 0 ? ticket.items : [ticket.title];

          return (
            <div key={ticket.id} className={`repair-ticket-card status-${ticket.status}`}>
              <div className="ticket-card-header">
                <div className="ticket-left-info">
                  <span className="ticket-room-pill">ห้อง {ticket.roomNumber}</span>
                  <span className="ticket-cat-tag">{ticket.category}</span>
                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
                    เล่มที่ {ticket.bookNo || '121'} · {ticket.ticketNo || `#${ticket.id}`}
                  </span>
                </div>
                <div className="ticket-right-info">
                  {getPriorityBadge(ticket.priority)}
                  {getStatusBadge(ticket.status)}
                </div>
              </div>

              <h3 className="ticket-title">{ticket.title}</h3>
              {items.length > 1 && (
                <ol style={{ margin: '0 0 8px 18px', fontSize: '13px', color: '#334155' }}>
                  {items.map((it, idx) => (
                    <li key={idx}>{it}</li>
                  ))}
                </ol>
              )}
              {cleanText && <p className="ticket-description">{cleanText}</p>}

              {/* แสดงรูปภาพจุดที่ชำรุดที่นักศึกษาแนบมา */}
              {imageUrl && (
                <div
                  style={{
                    margin: '10px 0 12px',
                    padding: '8px',
                    background: '#f8fafc',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div style={{ fontSize: '12px', color: '#475569', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <ImageIcon size={13} className="text-blue-600" />
                    <span>รูปภาพจุดที่ชำรุด (คลิกเพื่อขยาย)</span>
                  </div>
                  <img
                    src={imageUrl}
                    alt="รูปจุดที่ชำรุด"
                    onClick={() => window.open(imageUrl, '_blank')}
                    style={{
                      width: '100%',
                      maxHeight: '180px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                      cursor: 'pointer',
                    }}
                  />
                </div>
              )}

              <div className="ticket-meta-box">
                <div className="meta-line">
                  <span className="meta-lbl">ผู้แจ้ง (มือถือ):</span>
                  <span className="meta-val">
                    {ticket.residentName} {ticket.contactPhone ? `(${ticket.contactPhone})` : ''}
                  </span>
                </div>
                <div className="meta-line">
                  <span className="meta-lbl"><Calendar size={12} className="inline mr-1" />วันเวลานัด:</span>
                  <span className="meta-val">
                    {ticket.preferredDate || '-'} {ticket.preferredTime ? `(${ticket.preferredTime})` : ''}
                  </span>
                </div>
                <div className="meta-line">
                  <span className="meta-lbl"><KeyRound size={12} className="inline mr-1" />เปิดห้องซ่อม:</span>
                  <span className="meta-val">
                    {ticket.entryPermission === 'staff_allowed'
                      ? 'ให้สิทธิเจ้าหน้าที่เข้าซ่อมได้เลย'
                      : 'เจ้าของรับผิดชอบเปิดให้เอง'}
                  </span>
                </div>
                <div className="meta-line">
                  <span className="meta-lbl">ผู้รับแจ้ง / ช่าง:</span>
                  <span className="meta-val text-blue-800 font-semibold">
                    {ticket.receivedBy || '-'} · {ticket.technician || 'ยังไม่ได้มอบหมายช่าง'}
                  </span>
                </div>
                {ticket.repairResult === 'incomplete' && ticket.incompleteReason && (
                  <div className="meta-line">
                    <span className="meta-lbl text-amber-700">ผลเข้าซ่อมล่าสุด:</span>
                    <span className="meta-val text-amber-700 font-semibold">
                      ไม่เรียบร้อย ({ticket.incompleteReason})
                    </span>
                  </div>
                )}
              </div>

              <div className="ticket-card-actions" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  className="add-room-btn secondary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => setDocPreviewTicket(ticket)}
                >
                  <FileText size={15} />
                  <span>ดูใบแจ้งซ่อม (แบบฟอร์มทางการ)</span>
                </button>

                {ticket.status === 'pending' && (
                  <>
                    <select
                      className="month-selector-dropdown"
                      style={{ width: '100%' }}
                      value={chosenTech}
                      onChange={(e) =>
                        setSelectedTechMap((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                      }
                    >
                      {TECHNICIANS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    <button
                      className="btn-assign-tech"
                      onClick={() => onAssignTechnician(ticket.id, chosenTech)}
                    >
                      <User size={15} />
                      <span>ลงชื่อรับแจ้ง &amp; มอบหมายช่าง</span>
                    </button>
                  </>
                )}
                {ticket.status === 'in_progress' && (
                  <button
                    className="btn-complete-repair"
                    onClick={() => openReportModal(ticket)}
                  >
                    <Check size={15} />
                    <span>บันทึกรายงานผลเข้าซ่อม (ส่วนที่ 4)</span>
                  </button>
                )}
                {ticket.status === 'completed' && (
                  <div className="completed-check-tag">
                    <CheckCircle2 size={15} className="text-emerald-600 inline mr-1" />
                    <span>เข้าซ่อมเรียบร้อยแล้ว ({ticket.repairVisitDate || ticket.completedAt || 'ล่าสุด'})</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal ส่วนที่ 4: รายงานการเข้าซ่อมห้องพักนักศึกษา */}
      {reportTarget && (
        <div className="modal-backdrop" onClick={() => setReportTarget(null)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <Wrench size={20} />
                </div>
                <div>
                  <h3 className="modal-title">ส่วนที่ 4 รายงานการเข้าซ่อม ({reportTarget.ticketNo})</h3>
                  <p className="modal-sub">ห้อง {reportTarget.roomNumber} · {reportTarget.residentName}</p>
                </div>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setReportTarget(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmReport}>
              <div className="modal-body">
                <div className="form-group mb-3">
                  <label>วันที่เข้าซ่อม:</label>
                  <input
                    type="date"
                    className="form-input"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group mb-3">
                  <label>เจ้าหน้าที่ผู้ซ่อม:</label>
                  <select
                    className="form-input"
                    value={reportTechnician}
                    onChange={(e) => setReportTechnician(e.target.value)}
                  >
                    {TECHNICIANS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group mb-3">
                  <label>ผลการเข้าซ่อม:</label>
                  <div style={{ display: 'flex', gap: '20px', marginTop: '4px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 400 }}>
                      <input
                        type="radio"
                        name="repairResult"
                        checked={repairResult === 'completed'}
                        onChange={() => setRepairResult('completed')}
                      />
                      <span>เรียบร้อย (ปิดงานซ่อม)</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 400 }}>
                      <input
                        type="radio"
                        name="repairResult"
                        checked={repairResult === 'incomplete'}
                        onChange={() => setRepairResult('incomplete')}
                      />
                      <span>ไม่เรียบร้อย</span>
                    </label>
                  </div>
                </div>

                {repairResult === 'incomplete' && (
                  <div className="form-group">
                    <label>หากไม่เรียบร้อย สาเหตุ:</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
                      {INCOMPLETE_REASONS.map((reason, idx) => (
                        <label key={reason} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 400 }}>
                          <input
                            type="radio"
                            name="incompleteReason"
                            checked={incompleteReason === reason}
                            onChange={() => setIncompleteReason(reason)}
                          />
                          <span>{idx + 1}. {reason}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-modal-cancel mr-2"
                  onClick={() => setReportTarget(null)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="add-room-btn" disabled={isSavingReport}>
                  <Check size={15} />
                  <span>{isSavingReport ? 'กำลังบันทึก...' : 'บันทึกรายงานผล'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <RepairDocumentModal ticket={docPreviewTicket} onClose={() => setDocPreviewTicket(null)} />
    </div>
  );
};
