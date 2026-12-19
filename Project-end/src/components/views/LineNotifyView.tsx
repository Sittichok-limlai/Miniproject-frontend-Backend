import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Send, 
  CheckCircle, 
  Radio
} from 'lucide-react';
import type { DormNotice } from '../../types';
import { admin, ApiError } from '../../api';

export const LineNotifyView: React.FC = () => {
  const [notices, setNotices] = useState<DormNotice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ฟอร์มแจ้งเตือนพัสดุ
  const [parcelRoom, setParcelRoom] = useState('101');
  const [parcelTracking, setParcelTracking] = useState('');
  const [parcelCarrier, setParcelCarrier] = useState('Kerry / Flash / ไปรษณีย์');
  const [isSendingParcel, setIsSendingParcel] = useState(false);
  const [parcelSuccess, setParcelSuccess] = useState(false);

  // ฟอร์มบรอดแคสต์ประกาศข่าวสาร
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastTarget, setBroadcastTarget] = useState<'ทั้งหมด' | 'เฉพาะห้อง' | 'ชั้น 1-4'>('ทั้งหมด');
  const [targetRoomNumber, setTargetRoomNumber] = useState('');
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);

  const loadNotices = async () => {
    try {
      const list = await admin.notices();
      setNotices(list);
    } catch (err) {
      console.error('โหลดประกาศไม่สำเร็จ:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadNotices();
  }, []);

  const handleSendParcelNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parcelRoom.trim() || !parcelTracking.trim()) return;

    setIsSendingParcel(true);
    setParcelSuccess(false);
    try {
      await admin.addParcel(
        parcelRoom.trim(),
        parcelTracking.trim(),
        parcelCarrier.trim() || undefined
      );
      await loadNotices();
      setParcelTracking('');
      setParcelSuccess(true);
      setTimeout(() => setParcelSuccess(false), 4000);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'บันทึกพัสดุไม่สำเร็จ กรุณาตรวจสอบเลขห้อง');
    } finally {
      setIsSendingParcel(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim()) return;
    if (broadcastTarget === 'เฉพาะห้อง' && !targetRoomNumber.trim()) {
      alert('กรุณากรอกเลขห้องเป้าหมาย');
      return;
    }

    setIsSendingBroadcast(true);
    setBroadcastSuccess(false);
    try {
      const created = await admin.broadcast(
        broadcastTitle.trim(),
        broadcastTarget,
        broadcastMessage.trim() || undefined,
        broadcastTarget === 'เฉพาะห้อง' ? targetRoomNumber.trim() : undefined
      );
      setNotices((prev) => [created, ...prev]);
      setBroadcastTitle('');
      setBroadcastMessage('');
      setTargetRoomNumber('');
      setBroadcastSuccess(true);
      setTimeout(() => setBroadcastSuccess(false), 4000);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'เผยแพร่ประกาศไม่สำเร็จ');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  return (
    <div className="linenotify-view-container">
      {/* View Header */}
      <div className="view-header-row">
        <div>
          <h2 className="view-title">ศูนย์ประกาศข่าวสารและแจ้งเตือน (Notices & Parcel Alert)</h2>
          <p className="view-subtitle">บันทึกพัสดุเข้าห้องพัก และเผยแพร่ประกาศข่าวสารไปยังพอร์ทัลของนักศึกษาแบบเรียลไทม์</p>
        </div>
        <div className="line-connection-status-pill">
          <span className="live-dot"></span>
          <span>RMUTT Residence Portal · เชื่อมต่อฐานข้อมูลพร้อมใช้งาน</span>
        </div>
      </div>

      <div className="line-view-split">
        {/* LEFT COLUMN: PARCEL NOTIFIER & BROADCAST COMPOSER */}
        <div className="line-action-forms-col">
          {/* Box 1: Parcel Notification */}
          <div className="content-box">
            <div className="box-header">
              <div className="box-title-with-icon">
                <Package className="text-blue-600" size={20} />
                <h3 className="box-title">บันทึกและแจ้งเตือนพัสดุมาถึง (Smart Parcel Alert)</h3>
              </div>
            </div>
            <p className="box-sub mb-4">บันทึกรายการพัสดุเข้าสู่ระบบของห้องพักเพื่อให้ผู้พักอาศัยมารับที่สำนักงาน</p>

            {parcelSuccess && (
              <div className="success-banner">
                <CheckCircle size={18} />
                <span>บันทึกพัสดุและส่งแจ้งเตือนไปยังห้อง {parcelRoom} เรียบร้อยแล้ว!</span>
              </div>
            )}

            <form onSubmit={handleSendParcelNotice} className="parcel-form">
              <div className="form-row-2">
                <div className="form-group">
                  <label>เลขห้องพักผู้รับ *</label>
                  <input
                    type="text"
                    value={parcelRoom}
                    onChange={(e) => setParcelRoom(e.target.value)}
                    placeholder="เช่น 101, 205..."
                    className="form-input"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>บริษัทขนส่ง</label>
                  <input
                    type="text"
                    value={parcelCarrier}
                    onChange={(e) => setParcelCarrier(e.target.value)}
                    placeholder="เช่น Flash, Kerry, J&T..."
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>หมายเลขพัสดุ (Tracking No.) *</label>
                <input
                  type="text"
                  value={parcelTracking}
                  onChange={(e) => setParcelTracking(e.target.value)}
                  placeholder="กรอกเลขแทร็กกิ้งพัสดุ เช่น TH0492817281..."
                  className="form-input"
                  required
                />
              </div>

              <button type="submit" className="line-send-btn" disabled={isSendingParcel}>
                <Send size={16} />
                <span>{isSendingParcel ? 'กำลังบันทึกพัสดุ...' : 'บันทึกพัสดุและส่งแจ้งเตือน'}</span>
              </button>
            </form>
          </div>

          {/* Box 2: Broadcast Announcement */}
          <div className="content-box">
            <div className="box-header">
              <div className="box-title-with-icon">
                <Radio className="text-blue-600" size={20} />
                <h3 className="box-title">เผยแพร่ประกาศข่าวสารหอพัก (Broadcast Notice)</h3>
              </div>
            </div>
            <p className="box-sub mb-4">ส่งประกาศแจ้งเตือนสำคัญหรือข่าวสารหอพักไปยังนักศึกษา</p>

            {broadcastSuccess && (
              <div className="success-banner">
                <CheckCircle size={18} />
                <span>เผยแพร่ประกาศไปยังกลุ่มเป้าหมาย "{broadcastTarget}" ลงฐานข้อมูลเรียบร้อยแล้ว!</span>
              </div>
            )}

            <form onSubmit={handleSendBroadcast} className="broadcast-form">
              <div className="form-group">
                <label>หัวข้อประกาศ *</label>
                <input
                  type="text"
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="เช่น แจ้งกำหนดการทำความสะอาดถังน้ำประจำเดือน..."
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group">
                <label>เนื้อหารายละเอียดประกาศ</label>
                <textarea
                  rows={3}
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="พิมพ์รายละเอียดประกาศที่จะแสดงในหน้าข่าวสารของนักศึกษา..."
                  className="form-input textarea"
                />
              </div>

              <div className="form-group">
                <label>กลุ่มผู้รับ:</label>
                <div className="target-radio-group">
                  {(['ทั้งหมด', 'ชั้น 1-4', 'เฉพาะห้อง'] as const).map((t) => (
                    <label key={t} className="radio-label">
                      <input
                        type="radio"
                        name="target"
                        checked={broadcastTarget === t}
                        onChange={() => setBroadcastTarget(t)}
                      />
                      <span>{t}</span>
                    </label>
                  ))}
                </div>
              </div>

              {broadcastTarget === 'เฉพาะห้อง' && (
                <div className="form-group">
                  <label>ระบุเลขห้องเป้าหมาย *</label>
                  <input
                    type="text"
                    value={targetRoomNumber}
                    onChange={(e) => setTargetRoomNumber(e.target.value)}
                    placeholder="เช่น 101"
                    className="form-input"
                    required
                  />
                </div>
              )}

              <button type="submit" className="line-send-btn secondary" disabled={isSendingBroadcast}>
                <Send size={16} />
                <span>{isSendingBroadcast ? 'กำลังเผยแพร่ประกาศ...' : 'เผยแพร่ประกาศข่าวสาร'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: NOTIFICATION LOG HISTORY */}
        <div className="line-history-col">
          <div className="content-box">
            <div className="box-header">
              <h3 className="box-title">ประวัติประกาศและแจ้งเตือนทั้งหมด ({notices.length})</h3>
            </div>
            <p className="box-sub mb-4">รายการที่บันทึกในระบบและแสดงผลบนหน้าพอร์ทัลของนักศึกษา</p>

            {isLoading ? (
              <div className="text-sm text-slate-500 py-4 text-center">กำลังโหลดรายการประกาศ...</div>
            ) : notices.length === 0 ? (
              <div className="text-sm text-slate-500 py-4 text-center">ยังไม่มีรายการประกาศในระบบ</div>
            ) : (
              <div className="notice-history-list">
                {notices.map((n) => {
                  const pct = n.totalRecipients > 0 ? Math.round((n.readCount / n.totalRecipients) * 100) : 0;
                  return (
                    <div key={n.id} className="notice-history-item">
                      <div className="notice-item-top">
                        <span className={`notice-type-pill ${n.type}`}>{n.type}</span>
                        <span className="notice-time">{n.sentAt}</span>
                      </div>
                      <div className="notice-item-title">{n.title}</div>
                      <div className="notice-item-footer">
                        <span>กลุ่มเป้าหมาย: <strong>{n.target}</strong></span>
                        <span className="notice-read-stat">
                          เปิดอ่านแล้ว {n.readCount}/{n.totalRecipients} คน ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};