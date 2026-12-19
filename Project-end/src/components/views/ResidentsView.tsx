import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Phone, 
  UserPlus, 
  Download,
  Eye,
  Users,
  X,
  Check
} from 'lucide-react';
import type { Resident, Room } from '../../types';
import { admin, ApiError } from '../../api';

interface ResidentsViewProps {
  residents: Resident[];
}

export const ResidentsView: React.FC<ResidentsViewProps> = ({ residents }) => {
  const [localResidents, setLocalResidents] = useState<Resident[]>(residents);
  const [vacantRooms, setVacantRooms] = useState<Room[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);

  // State สำหรับ Modal เพิ่มผู้พักใหม่
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [newForm, setNewForm] = useState({
    roomId: '',
    studentId: '',
    residentName: '',
    phone: '',
    checkInDate: new Date().toISOString().slice(0, 10),
  });

  useEffect(() => {
    setLocalResidents(residents);
  }, [residents]);

  const openAddModal = async () => {
    setFormError('');
    try {
      const allRooms = await admin.rooms();
      const available = allRooms.filter((r) => r.status === 'vacant');
      setVacantRooms(available);
      setNewForm({
        roomId: available[0]?.id || '',
        studentId: '',
        residentName: '',
        phone: '',
        checkInDate: new Date().toISOString().slice(0, 10),
      });
      setShowAddModal(true);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'โหลดรายการห้องว่างไม่สำเร็จ');
    }
  };

  const handleCreateResident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.roomId) return setFormError('ไม่มีห้องว่างหรือยังไม่ได้เลือกห้องพัก');
    if (!newForm.studentId.trim()) return setFormError('กรุณากรอกรหัสนักศึกษา');
    if (!newForm.residentName.trim()) return setFormError('กรุณากรอกชื่อ-นามสกุลนักศึกษา');
    if (!newForm.phone.trim()) return setFormError('กรุณากรอกเบอร์โทรศัพท์');

    setIsSaving(true);
    setFormError('');
    try {
      await admin.assignResident(newForm.roomId, {
        studentId: newForm.studentId.trim(),
        residentName: newForm.residentName.trim(),
        phone: newForm.phone.trim(),
        checkInDate: newForm.checkInDate,
      });

      const updatedList = await admin.residents();
      setLocalResidents(updatedList);
      setShowAddModal(false);
      alert(`ลงทะเบียนผู้พักอาศัย ${newForm.residentName} เรียบร้อยแล้ว (รหัสผ่านเริ่มต้น = รหัสนักศึกษา)`);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'เพิ่มผู้พักอาศัยไม่สำเร็จ');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['ห้องพัก', 'รหัสนักศึกษา', 'ชื่อ-สกุล', 'เพศ', 'คณะวิชา', 'เบอร์โทรศัพท์', 'อีเมล', 'วันเริ่มสัญญา', 'วันสิ้นสุดสัญญา', 'ผู้ติดต่อฉุกเฉิน'];
    const rows = filteredResidents.map((r) => [
      r.roomNumber,
      r.studentId,
      r.name,
      r.gender,
      r.faculty,
      r.phone,
      r.email,
      r.checkInDate,
      r.contractEndDate,
      r.emergencyContact,
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `residents-rmutt-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const faculties = Array.from(new Set(localResidents.map(r => r.faculty)));

  const filteredResidents = localResidents.filter(r => {
    if (facultyFilter !== 'all' && r.faculty !== facultyFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchName = r.name.toLowerCase().includes(term);
      const matchId = r.studentId.includes(term);
      const matchRoom = r.roomNumber.includes(term);
      if (!matchName && !matchId && !matchRoom) return false;
    }
    return true;
  });

  return (
    <div className="residents-view-container">
      {/* Title & Actions */}
      <div className="view-header-row">
        <div>
          <h2 className="view-title">ทะเบียนข้อมูลผู้พักอาศัย (Residents Directory)</h2>
          <p className="view-subtitle">รายชื่อนักศึกษาหอพัก Rmutt Residence ทั้งหมด {localResidents.length} คน ประจำอาคาร A</p>
        </div>
        <div className="view-header-actions">
          <button className="add-room-btn secondary" onClick={handleExportCSV}>
            <Download size={16} />
            <span>ส่งออก Excel</span>
          </button>
          <button className="add-room-btn" onClick={openAddModal}>
            <UserPlus size={16} />
            <span>เพิ่มผู้พักใหม่</span>
          </button>
        </div>
      </div>

      {/* FILTER CONTROLS */}
      <div className="table-filter-bar">
        <div className="search-input-group">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="ค้นหาด้วยรหัสนักศึกษา, ชื่อ-นามสกุล หรือเลขห้อง..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="table-search-input"
          />
        </div>

        <div className="filter-select-group">
          <label>คณะ:</label>
          <select 
            value={facultyFilter} 
            onChange={(e) => setFacultyFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">ทุกคณะวิชา</option>
            {faculties.map(fac => (
              <option key={fac} value={fac}>{fac}</option>
            ))}
          </select>
        </div>
      </div>

      {/* RESIDENTS TABLE */}
      <div className="table-responsive-wrapper">
        <table className="styled-data-table">
          <thead>
            <tr>
              <th>ห้องพัก</th>
              <th>รหัสนักศึกษา / ชื่อ-สกุล</th>
              <th>คณะวิชา</th>
              <th>เบอร์โทรศัพท์</th>
              <th>อีเมลติดต่อ</th>
              <th>ระยะสัญญา</th>
              <th style={{ textAlign: 'center' }}>การดำเนินการ</th>
            </tr>
          </thead>
          <tbody>
            {filteredResidents.map((res) => (
              <tr key={res.id}>
                <td>
                  <span className="room-badge-table">ห้อง {res.roomNumber}</span>
                </td>
                <td>
                  <div className="resident-identity">
                    <div className="res-name">{res.name}</div>
                    <div className="res-id">{res.studentId}</div>
                  </div>
                </td>
                <td>
                  <span className="faculty-badge">{res.faculty}</span>
                </td>
                <td>
                  <div className="contact-cell">
                    <Phone size={13} className="text-gray-400" />
                    <span>{res.phone}</span>
                  </div>
                </td>
                <td>
                  <span className="text-slate-600 text-xs font-mono">{res.email}</span>
                </td>
                <td>
                  <div className="contract-dates">
                    <span>{res.checkInDate} ถึง {res.contractEndDate}</span>
                  </div>
                </td>
                <td style={{ textAlign: 'center' }}>
                  <div className="table-action-btns">
                    <button
                      className="btn-action-view"
                      title="ดูข้อมูลรายละเอียด"
                      onClick={() => setSelectedResident(res)}
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* MODAL ADD NEW RESIDENT */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <UserPlus size={22} />
                </div>
                <div>
                  <h3 className="modal-title">ลงทะเบียนผู้พักอาศัยใหม่</h3>
                  <p className="modal-sub">เลือกห้องว่างและกรอกข้อมูลนักศึกษา (รหัสผ่านเริ่มต้น = รหัสนักศึกษา)</p>
                </div>
              </div>
              <button className="modal-close-btn" onClick={() => setShowAddModal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateResident}>
              <div className="modal-body">
                {formError && (
                  <div style={{ background: '#fef2f2', color: '#dc2626', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '12px' }}>
                    {formError}
                  </div>
                )}

                <div className="detail-item-grid">
                  <div className="detail-cell">
                    <label className="cell-label">เลือกห้องพักว่าง *</label>
                    <select
                      className="month-selector-dropdown"
                      style={{ width: '100%' }}
                      value={newForm.roomId}
                      onChange={(e) => setNewForm({ ...newForm, roomId: e.target.value })}
                      required
                    >
                      {vacantRooms.length === 0 && <option value="">ไม่มีห้องว่าง</option>}
                      {vacantRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          ห้อง {r.roomNumber} (ชั้น {r.floor} · {r.type} · ฿{r.price.toLocaleString()})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">รหัสนักศึกษา *</label>
                    <input
                      type="text"
                      className="table-search-input"
                      placeholder="เช่น 660000000099"
                      value={newForm.studentId}
                      onChange={(e) => setNewForm({ ...newForm, studentId: e.target.value })}
                      required
                    />
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">ชื่อ-นามสกุล *</label>
                    <input
                      type="text"
                      className="table-search-input"
                      placeholder="เช่น นายสมชาย ใจดี"
                      value={newForm.residentName}
                      onChange={(e) => setNewForm({ ...newForm, residentName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">เบอร์โทรศัพท์ *</label>
                    <input
                      type="text"
                      className="table-search-input"
                      placeholder="08X-XXX-XXXX"
                      value={newForm.phone}
                      onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })}
                      required
                    />
                  </div>

                  <div className="detail-cell">
                    <label className="cell-label">วันเริ่มสัญญา</label>
                    <input
                      type="date"
                      className="table-search-input"
                      value={newForm.checkInDate}
                      onChange={(e) => setNewForm({ ...newForm, checkInDate: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-modal-cancel" onClick={() => setShowAddModal(false)}>
                  ยกเลิก
                </button>
                <button type="submit" className="btn-approve" disabled={isSaving || vacantRooms.length === 0}>
                  <Check size={18} />
                  <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกผู้พักอาศัย'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL VIEW RESIDENT */}
      {selectedResident && (
        <div className="modal-backdrop" onClick={() => setSelectedResident(null)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <Users size={24} />
                </div>
                <div>
                  <h3 className="modal-title">{selectedResident.name}</h3>
                  <p className="modal-sub">รหัส {selectedResident.studentId} · ห้องพัก {selectedResident.roomNumber}</p>
                </div>
              </div>
              <button 
                className="modal-close-btn"
                onClick={() => setSelectedResident(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="detail-item-grid">
                <div className="detail-cell">
                  <div className="cell-label">คณะวิชา</div>
                  <div className="cell-value">{selectedResident.faculty}</div>
                </div>
                <div className="detail-cell">
                  <div className="cell-label">อีเมลมหาวิทยาลัย</div>
                  <div className="cell-value">{selectedResident.email}</div>
                </div>
                <div className="detail-cell">
                  <div className="cell-label">เบอร์โทรศัพท์ติดต่อ</div>
                  <div className="cell-value">{selectedResident.phone}</div>
                </div>
                <div className="detail-cell">
                  <div className="cell-label">ผู้ติดต่อฉุกเฉิน</div>
                  <div className="cell-value">{selectedResident.emergencyContact}</div>
                </div>
                <div className="detail-cell">
                  <div className="cell-label">วันเริ่มเข้าพัก</div>
                  <div className="cell-value">{selectedResident.checkInDate}</div>
                </div>
                <div className="detail-cell">
                  <div className="cell-label">วันสิ้นสุดสัญญา</div>
                  <div className="cell-value">{selectedResident.contractEndDate}</div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button 
                className="btn-modal-cancel"
                onClick={() => setSelectedResident(null)}
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};