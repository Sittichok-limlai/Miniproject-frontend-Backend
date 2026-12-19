import React, { useState, useRef, useEffect } from "react";
import {
  Wrench,
  Plus,
  Clock,
  CheckCircle2,
  Camera,
  Send,
  User,
  X,
  Image as ImageIcon,
  FileText,
  Calendar,
  KeyRound,
  AlertTriangle,
} from "lucide-react";
import type { RepairTicket, Resident, RepairPriority } from "../../types";
import { upload, assetUrl, ApiError } from "../../api";
import { RepairDocumentModal } from "../RepairDocumentModal";

interface UserRepairsViewProps {
  resident: Resident;
  repairs: RepairTicket[];
  onSubmitTicket: (ticket: Partial<RepairTicket>) => Promise<void> | void;
}

const TIME_SLOTS = [
  "09:00 - 12:00 น.",
  "13:00 - 16:00 น.",
  "16:00 - 17:30 น.",
  "ตลอดเวลาทำการ (08:30 - 17:30 น.)",
];

export const UserRepairsView: React.FC<UserRepairsViewProps> = ({
  resident,
  repairs,
  onSubmitTicket,
}) => {
  const [showNewModal, setShowNewModal] = useState(false);
  const [docPreviewTicket, setDocPreviewTicket] = useState<RepairTicket | null>(null);

  const [contactPhone, setContactPhone] = useState(resident.phone !== "-" ? resident.phone : "");
  const [category, setCategory] =
    useState<RepairTicket["category"]>("เครื่องปรับอากาศ");
  const [priority, setPriority] = useState<RepairPriority>("ปกติ");
  const [repairItems, setRepairItems] = useState<string[]>([""]);
  const [description, setDescription] = useState("");
  const [preferredDate, setPreferredDate] = useState(new Date().toISOString().slice(0, 10));
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[1]);
  const [entryPermission, setEntryPermission] = useState<"owner_open" | "staff_allowed">("owner_open");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (resident.phone && resident.phone !== "-") {
      setContactPhone((prev) => prev || resident.phone);
    }
  }, [resident.phone]);

  const roomRepairs = repairs.filter(
    (r) => r.roomNumber === resident.roomNumber,
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    setSelectedFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleItemChange = (index: number, value: string) => {
    setRepairItems((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const addItemRow = () => {
    setRepairItems((prev) => (prev.length < 5 ? [...prev, ""] : prev));
  };

  const removeItemRow = (index: number) => {
    setRepairItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanItems = repairItems.map((x) => x.trim()).filter(Boolean).slice(0, 5);
    if (cleanItems.length === 0 || isSubmitting) return;

    setIsSubmitting(true);
    try {
      let uploadedPath: string | undefined = undefined;
      if (selectedFile) {
        uploadedPath = await upload(selectedFile, "resident");
      }

      // แนบพาธรูปภาพไว้ในรายละเอียดเพื่อให้แอดมินเปิดดูรูปจริงได้ทันที
      const finalDescription = uploadedPath
        ? `${description.trim()}\n[รูปประกอบ: ${uploadedPath}]`.trim()
        : description.trim();

      await onSubmitTicket({
        bookNo: "121",
        roomNumber: resident.roomNumber,
        residentName: resident.name,
        contactPhone: contactPhone.trim() || resident.phone,
        category,
        priority,
        title: cleanItems[0],
        items: cleanItems,
        description: finalDescription,
        preferredDate: preferredDate || undefined,
        preferredTime: preferredTime.trim() || undefined,
        entryPermission,
        status: "pending",
        reportedAt: "เมื่อสักครู่",
      });

      setRepairItems([""]);
      setDescription("");
      setEntryPermission("owner_open");
      clearPhoto();
      setShowNewModal(false);
      alert(
        "ส่งใบแจ้งซ่อมเรียบร้อยแล้ว! เจ้าหน้าที่จะตรวจสอบและมอบหมายช่างตามวันเวลาที่นัดหมาย",
      );
    } catch (err) {
      alert(
        err instanceof ApiError
          ? err.message
          : "ส่งเรื่องแจ้งซ่อมหรืออัปโหลดรูปภาพไม่สำเร็จ",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // แยกข้อความรายละเอียดกับลิงก์รูปภาพ (ถ้ามี) เพื่อนำมาแสดงเป็นรูปจริงในการ์ด
  const parseTicketDescription = (desc: string) => {
    const match = desc.match(/\[รูปประกอบ:\s*(\/uploads\/[^\]]+)\]/);
    if (!match) return { cleanText: desc, imageUrl: undefined };
    return {
      cleanText: desc.replace(match[0], "").trim(),
      imageUrl: assetUrl(match[1]),
    };
  };

  return (
    <div className="user-repairs-container">
      {/* Header Row */}
      <div className="user-view-header-row">
        <div>
          <h3 className="section-heading">ใบแจ้งซ่อมบำรุงห้องพัก มทร.ธัญบุรี</h3>
          <p className="section-subheading">
            ห้อง {resident.roomNumber} · แจ้งซ่อมได้สูงสุด 5 รายการต่อใบงาน พร้อมระบุวันเวลาและสิทธิ์เปิดห้อง
          </p>
        </div>
        <button
          className="btn-create-repair-user"
          onClick={() => setShowNewModal(true)}
        >
          <Plus size={16} />
          <span>เขียนใบแจ้งซ่อม</span>
        </button>
      </div>

      {/* REPAIRS LIST */}
      <div className="user-repairs-list">
        {roomRepairs.length === 0 ? (
          <div className="user-empty-state">
            <Wrench size={40} className="text-gray-300 mb-2" />
            <div className="font-semibold text-slate-700">
              ไม่มีรายการแจ้งซ่อมในห้องพักนี้
            </div>
            <div className="text-sm text-gray-500">
              หากมีอุปกรณ์ชำรุด สามารถกดปุ่ม "เขียนใบแจ้งซ่อม" ด้านบนได้เลย
            </div>
          </div>
        ) : (
          roomRepairs.map((ticket) => {
            const { cleanText, imageUrl } = parseTicketDescription(
              ticket.description,
            );
            const items = ticket.items && ticket.items.length > 0 ? ticket.items : [ticket.title];
            return (
              <div
                key={ticket.id}
                className={`user-ticket-card status-${ticket.status}`}
              >
                <div className="user-ticket-top">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span className="user-ticket-cat">{ticket.category}</span>
                    <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                      เล่มที่ {ticket.bookNo || "121"} · เลขที่ {ticket.ticketNo || ticket.id}
                    </span>
                  </div>
                  <span className={`user-ticket-status-pill ${ticket.status}`}>
                    {ticket.status === "pending" && (
                      <Clock size={12} className="inline mr-1" />
                    )}
                    {ticket.status === "in_progress" && (
                      <Wrench size={12} className="inline mr-1" />
                    )}
                    {ticket.status === "completed" && (
                      <CheckCircle2 size={12} className="inline mr-1" />
                    )}
                    {ticket.status === "pending" && "รอดำเนินการ"}
                    {ticket.status === "in_progress" && "กำลังเข้าซ่อม"}
                    {ticket.status === "completed" && "เรียบร้อย"}
                    {ticket.status === "cancelled" && "ยกเลิก"}
                  </span>
                </div>

                <div className="user-ticket-title">{ticket.title}</div>

                {/* รายการที่แจ้งซ่อม 1-5 */}
                {items.length > 1 && (
                  <ol style={{ margin: "4px 0 6px 18px", fontSize: "13px", color: "#334155" }}>
                    {items.map((it, idx) => (
                      <li key={idx}>{it}</li>
                    ))}
                  </ol>
                )}

                {cleanText && <div className="user-ticket-desc">{cleanText}</div>}

                {/* วันเวลาและสิทธิ์เข้าซ่อม */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "10px",
                    margin: "8px 0",
                    fontSize: "12px",
                    color: "#475569",
                  }}
                >
                  {(ticket.preferredDate || ticket.preferredTime) && (
                    <span style={{ background: "#f1f5f9", padding: "4px 10px", borderRadius: "999px" }}>
                      <Calendar size={12} className="inline mr-1 text-blue-600" />
                      วันนัด: {ticket.preferredDate || "-"} {ticket.preferredTime ? `(${ticket.preferredTime})` : ""}
                    </span>
                  )}
                  <span style={{ background: "#f1f5f9", padding: "4px 10px", borderRadius: "999px" }}>
                    <KeyRound size={12} className="inline mr-1 text-amber-600" />
                    {ticket.entryPermission === "staff_allowed"
                      ? "ให้สิทธิเจ้าหน้าที่เข้าซ่อมได้เลย"
                      : "เจ้าของห้องเปิดให้เอง"}
                  </span>
                </div>

                {ticket.repairResult === "incomplete" && ticket.incompleteReason && (
                  <div
                    style={{
                      background: "#fffbeb",
                      border: "1px solid #fde68a",
                      color: "#92400e",
                      borderRadius: "8px",
                      padding: "8px 12px",
                      fontSize: "12px",
                      marginBottom: "8px",
                    }}
                  >
                    <AlertTriangle size={13} className="inline mr-1" />
                    ผลการเข้าซ่อม: ไม่เรียบร้อย ({ticket.incompleteReason})
                  </div>
                )}

                {imageUrl && (
                  <div style={{ margin: "10px 0" }}>
                    <img
                      src={imageUrl}
                      alt="รูปจุดที่ชำรุด"
                      onClick={() => window.open(imageUrl, "_blank")}
                      style={{
                        maxHeight: "160px",
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        cursor: "pointer",
                        objectFit: "cover",
                      }}
                    />
                  </div>
                )}

                {/* Step Tracking Line */}
                <div className="repair-timeline-stepper">
                  <div className={`step-node ${ticket.status ? "active" : ""}`}>
                    <div className="node-dot">1</div>
                    <span className="node-label">แจ้งเรื่อง</span>
                  </div>
                  <div
                    className={`step-line ${ticket.status !== "pending" ? "active" : ""}`}
                  ></div>
                  <div
                    className={`step-node ${ticket.status === "in_progress" || ticket.status === "completed" ? "active" : ""}`}
                  >
                    <div className="node-dot">2</div>
                    <span className="node-label">มอบหมายช่าง</span>
                  </div>
                  <div
                    className={`step-line ${ticket.status === "completed" ? "active" : ""}`}
                  ></div>
                  <div
                    className={`step-node ${ticket.status === "completed" ? "active" : ""}`}
                  >
                    <div className="node-dot">3</div>
                    <span className="node-label">ซ่อมเสร็จสิ้น</span>
                  </div>
                </div>

                <div className="user-ticket-footer">
                  <span className="ticket-time">
                    แจ้งเมื่อ {ticket.reportedAt}
                    {ticket.receivedBy ? ` · ผู้รับแจ้ง: ${ticket.receivedBy}` : ""}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    {ticket.technician && (
                      <span className="ticket-tech">
                        <User size={13} className="inline mr-1 text-blue-600" />
                        {ticket.technician}
                      </span>
                    )}
                    <button
                      type="button"
                      className="add-room-btn secondary"
                      style={{ padding: "5px 10px", fontSize: "12px" }}
                      onClick={() => setDocPreviewTicket(ticket)}
                    >
                      <FileText size={13} />
                      <span>ดูใบแจ้งซ่อม</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* NEW REPAIR MODAL (ตามแบบฟอร์มใบแจ้งซ่อม มทร.ธัญบุรี) */}
      {showNewModal && (
        <div className="modal-backdrop" onClick={() => setShowNewModal(false)}>
          <div className="modal-container" style={{ maxWidth: "680px", width: "95%" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <Wrench size={22} />
                </div>
                <div>
                  <h3 className="modal-title">
                    ใบแจ้งซ่อม ห้องพักนักศึกษา มทร.ธัญบุรี
                  </h3>
                  <p className="modal-sub">ส่วนที่ 1 ผู้แจ้ง: {resident.name} · ห้อง {resident.roomNumber}</p>
                </div>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setShowNewModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ maxHeight: "74vh", overflowY: "auto" }}>
                {/* ส่วนที่ 1: ข้อมูลผู้แจ้ง */}
                <div style={{ marginBottom: "14px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
                  <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a", marginBottom: "8px" }}>
                    ส่วนที่ 1 ข้อมูลผู้แจ้ง
                  </div>
                  <div className="profile-info-grid" style={{ gap: "10px" }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label>ผู้แจ้ง / ห้องพัก:</label>
                      <input
                        type="text"
                        className="form-input"
                        value={`${resident.name} (ห้อง ${resident.roomNumber})`}
                        disabled
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label>เบอร์โทรศัพท์มือถือ *:</label>
                      <input
                        type="tel"
                        className="form-input"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="08x-xxx-xxxx"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* ส่วนที่ 2: แจ้งซ่อม */}
                <div style={{ marginBottom: "14px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
                  <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a", marginBottom: "8px" }}>
                    ส่วนที่ 2 แจ้งซ่อม
                  </div>

                  <div className="form-group mb-3">
                    <label>หมวดหมู่งานซ่อม:</label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as RepairTicket["category"])
                      }
                      className="form-input"
                    >
                      <option value="เครื่องปรับอากาศ">
                        เครื่องปรับอากาศ (แอร์ไม่เย็น, น้ำหยด, มีเสียง)
                      </option>
                      <option value="ระบบประปา/ห้องน้ำ">
                        ระบบประปา/ห้องน้ำ (ก๊อกน้ำ, ชักโครก, ท่อน้ำทิ้ง)
                      </option>
                      <option value="ระบบไฟฟ้า/ไฟส่องสว่าง">
                        ระบบไฟฟ้า/ไฟส่องสว่าง (หลอดไฟ, ปลั๊กไฟ, สวิตช์)
                      </option>
                      <option value="เฟอร์นิเจอร์/ประตูหน้าต่าง">
                        เฟอร์นิเจอร์/ประตูหน้าต่าง (ตู้เสื้อผ้า, ลูกบิด, กลอน)
                      </option>
                      <option value="อินเทอร์เน็ต">
                        อินเทอร์เน็ต (Wi-Fi, สาย LAN)
                      </option>
                    </select>
                  </div>

                  <div className="form-group mb-3">
                    <label>ระดับความเร่งด่วน:</label>
                    <div className="priority-select-row">
                      {(
                        [
                          { value: "รอได้", tone: "low", hint: "ไม่เร่งด่วน" },
                          { value: "ปกติ", tone: "normal", hint: "1-3 วัน" },
                          {
                            value: "ด่วนมาก",
                            tone: "urgent",
                            hint: "กระทบการใช้ชีวิต",
                          },
                        ] as {
                          value: RepairPriority;
                          tone: string;
                          hint: string;
                        }[]
                      ).map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          className={`priority-chip-btn ${p.tone} ${priority === p.value ? "active" : ""}`}
                          onClick={() => setPriority(p.value)}
                        >
                          <span className="priority-chip-title">{p.value}</span>
                          <span className="priority-chip-hint">{p.hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="form-group mb-3">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <label style={{ margin: 0 }}>รายการที่แจ้งซ่อม (ระบุได้สูงสุด 5 รายการ) *:</label>
                      {repairItems.length < 5 && (
                        <button
                          type="button"
                          onClick={addItemRow}
                          style={{ fontSize: "12px", color: "#2563eb", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}
                        >
                          + เพิ่มรายการ ({repairItems.length}/5)
                        </button>
                      )}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {repairItems.map((item, idx) => (
                        <div key={idx} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, minWidth: "20px" }}>{idx + 1}.</span>
                          <input
                            type="text"
                            value={item}
                            onChange={(e) => handleItemChange(idx, e.target.value)}
                            placeholder={idx === 0 ? "เช่น แอร์มีน้ำหยด, ก๊อกน้ำรั่ว..." : `รายการที่ ${idx + 1} (ถ้ามี)`}
                            className="form-input"
                            required={idx === 0}
                          />
                          {repairItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItemRow(idx)}
                              style={{ color: "#dc2626", background: "none", border: "none", cursor: "pointer" }}
                              title="ลบรายการนี้"
                            >
                              <X size={16} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="form-group mb-3">
                    <label>รายละเอียดเพิ่มเติม:</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="อธิบายตำแหน่งและอาการเพิ่มเติม (ถ้ามี)..."
                      className="form-input textarea"
                    />
                  </div>
                </div>

                {/* ส่วนที่ 3: วันและเวลาที่สามารถเข้าซ่อมได้ */}
                <div style={{ marginBottom: "14px", paddingBottom: "12px", borderBottom: "1px solid #e2e8f0" }}>
                  <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a", marginBottom: "8px" }}>
                    ส่วนที่ 3 วันและเวลาที่สามารถเข้าซ่อมได้
                  </div>
                  <div className="profile-info-grid" style={{ gap: "10px", marginBottom: "10px" }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label>วันที่สามารถเข้าซ่อมได้ *:</label>
                      <input
                        type="date"
                        className="form-input"
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label>เวลาที่สามารถเข้าซ่อมได้ *:</label>
                      <select
                        className="form-input"
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>{slot}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label>การเปิดห้องให้ช่างเข้าซ่อม *:</label>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px", fontSize: "13px" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontWeight: 400 }}>
                        <input
                          type="radio"
                          name="entryPermission"
                          checked={entryPermission === "owner_open"}
                          onChange={() => setEntryPermission("owner_open")}
                        />
                        <span>1. เจ้าของรับผิดชอบเปิดให้เอง</span>
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontWeight: 400 }}>
                        <input
                          type="radio"
                          name="entryPermission"
                          checked={entryPermission === "staff_allowed"}
                          onChange={() => setEntryPermission("staff_allowed")}
                        />
                        <span>2. ให้สิทธิเจ้าหน้าที่ซ่อมบำรุง เข้าซ่อมได้เลย</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Real Photo Upload */}
                <div className="form-group">
                  <label>แนบรูปภาพจุดที่ชำรุด (ถ้ามี):</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />

                  {!photoPreview ? (
                    <div
                      className="photo-upload-placeholder"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Camera size={24} className="text-blue-500 mb-1" />
                      <span className="text-xs text-slate-600">
                        แตะเพื่อถ่ายรูป หรือเลือกรูปจุดที่ชำรุดจากเครื่อง
                      </span>
                    </div>
                  ) : (
                    <div
                      style={{
                        border: "1px solid #cbd5e1",
                        borderRadius: "10px",
                        padding: "10px",
                        textAlign: "center",
                        background: "#f8fafc",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "8px",
                          fontSize: "12px",
                        }}
                      >
                        <span className="text-emerald-700 font-medium">
                          <ImageIcon size={14} className="inline mr-1" />
                          {selectedFile?.name}
                        </span>
                        <button
                          type="button"
                          onClick={clearPhoto}
                          style={{
                            color: "#dc2626",
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          ลบรูป
                        </button>
                      </div>
                      <img
                        src={photoPreview}
                        alt="ตัวอย่างรูปแจ้งซ่อม"
                        style={{
                          maxHeight: "160px",
                          borderRadius: "8px",
                          margin: "0 auto",
                          objectFit: "contain",
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-modal-cancel mr-2"
                  onClick={() => setShowNewModal(false)}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="add-room-btn"
                  disabled={isSubmitting}
                >
                  <Send size={15} />
                  <span>
                    {isSubmitting ? "กำลังส่งข้อมูล..." : "ส่งใบแจ้งซ่อม"}
                  </span>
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
