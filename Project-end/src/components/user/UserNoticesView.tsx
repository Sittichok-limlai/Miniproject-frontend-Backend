import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Bell,
  Megaphone,
  Calendar,
  Users,
  CheckCircle2,
  Wrench,
  Receipt,
  Info,
} from 'lucide-react';
import type { DormNotice } from '../../types';
import { me } from '../../api';

interface UserNoticesViewProps {
  notices: DormNotice[];
}

export const UserNoticesView: React.FC<UserNoticesViewProps> = ({ notices }) => {
  const [localNotices, setLocalNotices] = useState<DormNotice[]>(notices);
  const [selectedType, setSelectedType] = useState<string>('ทั้งหมด');
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLocalNotices(notices);
  }, [notices]);

  // ดึงประกาศล่าสุดจากฐานข้อมูลโดยตรง
  useEffect(() => {
    me.notices()
      .then((list) => setLocalNotices(list))
      .catch((err) => console.error('โหลดประกาศไม่สำเร็จ:', err));
  }, []);

  const handleMarkAsRead = (notice: DormNotice) => {
    if (notice.isRead || readIds[notice.id]) return;
    setReadIds((prev) => ({ ...prev, [notice.id]: true }));
    setLocalNotices((prev) =>
      prev.map((item) => (item.id === notice.id ? { ...item, isRead: true } : item))
    );
    // บันทึกสถานะการอ่านลงฐานข้อมูล (notice_reads)
    if (typeof (me as any).readNotice === 'function') {
      (me as any).readNotice(notice.id).catch(() => {});
    }
  };

  const getTypeStyle = (type: string) => {
    if (type.includes('ซ่อม')) {
      return {
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fde68a',
        accent: '#f59e0b',
        icon: <Wrench size={14} />,
      };
    }
    if (type.includes('บิล') || type.includes('ชำระ')) {
      return {
        bg: '#fee2e2',
        color: '#b91c1c',
        border: '#fecaca',
        accent: '#ef4444',
        icon: <Receipt size={14} />,
      };
    }
    return {
      bg: '#dbeafe',
      color: '#1d4ed8',
      border: '#bfdbfe',
      accent: '#2563eb',
      icon: <Info size={14} />,
    };
  };

  const filteredNotices =
    selectedType === 'ทั้งหมด'
      ? localNotices
      : localNotices.filter((n) => n.type === selectedType);

  const unreadCount = localNotices.filter((n) => !n.isRead && !readIds[n.id]).length;

  const dormRules = [
    {
      title: 'เวลาเปิด-ปิด ประตูทางเข้าหอพัก',
      desc: 'เปิด 06:00 น. และปิดประตูอัตโนมัติเวลา 24:00 น. หากเข้าหลังเที่ยงคืนต้องสแกนบัตรนักศึกษาและลงชื่อกับ รปภ.',
    },
    {
      title: 'การพาบุคคลภายนอกเข้าหอพัก',
      desc: 'อนุญาตให้เข้าได้เฉพาะบริเวณล็อบบี้ชั้น 1 ไม่อนุญาตให้ขึ้นชั้นห้องพักโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร',
    },
    {
      title: 'การใช้เสียงและความสงบเรียบร้อย',
      desc: 'งดใช้เสียงดังหลังเวลา 22:00 น. โดยเฉพาะช่วงสัปดาห์สอบกลางภาคและปลายภาค',
    },
    {
      title: 'การประกอบอาหารและการใช้เครื่องใช้ไฟฟ้า',
      desc: 'ห้ามใช้เตาแก๊สหรือเตาปิ้งย่าง อนุญาตเฉพาะไมโครเวฟและกาต้มน้ำร้อนที่ได้รับมาตรฐาน มอก.',
    },
  ];

  return (
    <div className="user-notices-container" style={{ maxWidth: '1040px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* HEADER */}
      <div>
        <h2 className="section-heading mb-1">ประกาศข่าวสาร & ระเบียบหอพัก</h2>
        <p className="section-subheading">
          ติดตามข่าวสาร แจ้งเตือนจากเจ้าหน้าที่หอพัก และข้อปฏิบัติการพักอาศัย
        </p>
      </div>

      {/* =====================================================================
          กล่องที่ 1: ประกาศและข่าวสารจากเจ้าหน้าที่หอพัก (แยกสัดส่วนชัดเจน)
      ===================================================================== */}
      <section
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '20px 24px',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        }}
      >
        {/* หัวกล่องประกาศ + ตัวนับ */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            paddingBottom: '14px',
            marginBottom: '16px',
            borderBottom: '1px solid #f1f5f9',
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
              <Megaphone size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>
                ประกาศข่าวสารจากหอพัก ({localNotices.length})
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                คลิกที่รายการประกาศเพื่อทำเครื่องหมายว่าอ่านแล้ว
              </div>
            </div>
          </div>

          {unreadCount > 0 && (
            <span
              style={{
                background: '#fef2f2',
                color: '#dc2626',
                border: '1px solid #fecaca',
                fontSize: '12px',
                fontWeight: 600,
                padding: '4px 12px',
                borderRadius: '999px',
              }}
            >
              ยังไม่ได้อ่าน {unreadCount} รายการ
            </span>
          )}
        </div>

        {/* แถบตัวกรองหมวดหมู่ประกาศ */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
          {['ทั้งหมด', 'ประกาศซ่อมบำรุง', 'แจ้งเตือนบิล', 'ทั่วไป'].map((tab) => {
            const active = selectedType === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setSelectedType(tab)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '999px',
                  fontSize: '12.5px',
                  fontWeight: active ? 600 : 500,
                  border: active ? '1px solid #1d4ed8' : '1px solid #e2e8f0',
                  background: active ? '#1d4ed8' : '#f8fafc',
                  color: active ? '#ffffff' : '#475569',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* รายการการ์ดประกาศ */}
        {filteredNotices.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '36px 16px',
              background: '#f8fafc',
              borderRadius: '12px',
              border: '1px dashed #cbd5e1',
            }}
          >
            <Bell size={32} style={{ color: '#94a3b8', margin: '0 auto 8px' }} />
            <div style={{ fontWeight: 600, color: '#334155', fontSize: '14px' }}>
              ยังไม่มีประกาศในหมวดหมู่นี้
            </div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              หากมีประกาศใหม่จากทางหอพัก ระบบจะแสดงในกล่องนี้ทันที
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {filteredNotices.map((n) => {
              const style = getTypeStyle(n.type);
              const isRead = Boolean(n.isRead || readIds[n.id]);
              const detailText = n.body || (n as any).message;

              return (
                <div
                  key={n.id}
                  onClick={() => handleMarkAsRead(n)}
                  style={{
                    background: isRead ? '#ffffff' : '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderLeft: `4px solid ${style.accent}`,
                    borderRadius: '12px',
                    padding: '16px 18px',
                    cursor: 'pointer',
                    transition: 'box-shadow 0.15s',
                  }}
                >
                  {/* แถวบน: ประเภท + ป้ายใหม่ + วันที่ */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      marginBottom: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: style.bg,
                          color: style.color,
                          border: `1px solid ${style.border}`,
                          fontSize: '12px',
                          fontWeight: 600,
                          padding: '3px 10px',
                          borderRadius: '999px',
                        }}
                      >
                        {style.icon}
                        {n.type}
                      </span>

                      {!isRead ? (
                        <span
                          style={{
                            background: '#ef4444',
                            color: '#ffffff',
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                          }}
                        >
                          ใหม่
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            color: '#16a34a',
                            fontSize: '11.5px',
                            fontWeight: 500,
                          }}
                        >
                          <CheckCircle2 size={13} />
                          อ่านแล้ว
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '12px',
                        color: '#64748b',
                      }}
                    >
                      <Calendar size={13} />
                      <span>{n.sentAt}</span>
                    </div>
                  </div>

                  {/* หัวข้อประกาศ */}
                  <div
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      color: '#0f172a',
                      lineHeight: 1.5,
                    }}
                  >
                    {n.title}
                  </div>

                  {/* รายละเอียดประกาศ */}
                  {detailText && (
                    <div
                      style={{
                        fontSize: '13.5px',
                        color: '#334155',
                        marginTop: '6px',
                        lineHeight: 1.6,
                        background: '#ffffff',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #f1f5f9',
                      }}
                    >
                      {detailText}
                    </div>
                  )}

                  {/* แถวล่าง: กลุ่มเป้าหมาย */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      marginTop: '10px',
                      fontSize: '12px',
                      color: '#64748b',
                    }}
                  >
                    <Users size={13} />
                    <span>กลุ่มเป้าหมาย: {n.target}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          กล่องที่ 2: กฎระเบียบการพักอาศัย (แยกออกจากประกาศชัดเจน)
      ===================================================================== */}
      <section
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '20px 24px',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            paddingBottom: '14px',
            marginBottom: '14px',
            borderBottom: '1px solid #f1f5f9',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#fef3c7',
              color: '#b45309',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldAlert size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>
              กฎระเบียบการพักอาศัย (Dormitory Rules)
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              ข้อปฏิบัติมาตรฐานสำหรับนักศึกษาผู้พักอาศัยภายในหอพัก
            </div>
          </div>
        </div>

        <div className="rules-items-list">
          {dormRules.map((rule, idx) => (
            <div key={idx} className="rule-item">
              <div className="rule-num">{idx + 1}</div>
              <div className="rule-body">
                <div className="rule-title">{rule.title}</div>
                <div className="rule-desc">{rule.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};