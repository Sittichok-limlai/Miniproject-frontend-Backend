import { z } from 'zod';
import { one, run } from '../db';
import { BOOKING_SELECT } from '../mappers';
import { uploadUrl } from './chat';

export const BOOKING_FEE_THB = 2800;

export const newBookingSchema = z
  .object({
    studentId: z.string().trim().max(20).optional().default(''),
    prefix: z.enum(['นาย', 'นางสาว']),
    firstName: z.string().trim().min(1, 'กรุณากรอกชื่อ').max(100),
    lastName: z.string().trim().min(1, 'กรุณากรอกนามสกุล').max(100),
    age: z.coerce.number().int().min(15, 'อายุไม่ถูกต้อง').max(80),
    religion: z.string().trim().min(1, 'กรุณากรอกศาสนา').max(50),
    yearLevel: z.coerce.number().int().min(1).max(8),
    programYears: z.coerce.number().int().min(1).max(8),
    faculty: z.string().trim().min(1, 'กรุณากรอกคณะ').max(150),
    department: z.string().trim().min(1, 'กรุณากรอกสาขาวิชา').max(150),
    major: z.string().trim().max(150).default(''),
    phone: z.string().trim().min(9, 'กรุณากรอกเบอร์โทรศัพท์มือถือ').max(30),
    houseNo: z.string().trim().min(1, 'กรุณากรอกบ้านเลขที่').max(50),
    moo: z.string().trim().max(20).default(''),
    village: z.string().trim().max(100).default(''),
    soi: z.string().trim().max(100).default(''),
    road: z.string().trim().max(100).default(''),
    subdistrict: z.string().trim().min(1, 'กรุณากรอกตำบล/แขวง').max(100),
    district: z.string().trim().min(1, 'กรุณากรอกอำเภอ/เขต').max(100),
    province: z.string().trim().min(1, 'กรุณากรอกจังหวัด').max(100),
    postalCode: z.string().trim().regex(/^\d{5}$/, 'รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก'),
    occupancyType: z.enum(['single', 'shared']),
    roommateName: z.string().trim().max(150).default(''),
    isRenewal: z.boolean().default(false),
    previousRoomNumber: z.string().trim().max(10).default(''),
    preferredRoomType: z.string().trim().max(100).default('ห้องปรับอากาศ'),
    preferredRoomNumber: z.string().trim().max(10).default(''),
    slipUrl: uploadUrl.optional(),
    agreedTerms: z.literal(true, { message: 'กรุณายอมรับเงื่อนไขและระเบียบหอพักก่อนส่งใบจอง' }),
  })
  .refine((d) => !d.isRenewal || d.previousRoomNumber.length > 0, {
    message: 'กรณีต่อสัญญาห้องเดิม กรุณาระบุหมายเลขห้องเดิม',
    path: ['previousRoomNumber'],
  });

export type NewBooking = z.infer<typeof newBookingSchema>;

export async function createBooking(residentId: number | null, fallbackStudentId: string, data: NewBooking) {
  const studentId = data.studentId || fallbackStudentId;
  const res = await run(
    `INSERT INTO dorm_bookings (
       resident_id, student_id, prefix, first_name, last_name, age, religion, year_level, program_years,
       faculty, department, major, phone, house_no, moo, village, soi, road, subdistrict, district, province, postal_code,
       occupancy_type, roommate_name, is_renewal, previous_room_number, preferred_room_type, preferred_room_number,
       booking_fee, slip_url, agreed_terms
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      residentId,
      studentId,
      data.prefix,
      data.firstName,
      data.lastName,
      data.age,
      data.religion,
      data.yearLevel,
      data.programYears,
      data.faculty,
      data.department,
      data.major,
      data.phone,
      data.houseNo,
      data.moo,
      data.village,
      data.soi,
      data.road,
      data.subdistrict,
      data.district,
      data.province,
      data.postalCode,
      data.occupancyType,
      data.occupancyType === 'shared' ? data.roommateName : '',
      data.isRenewal ? 1 : 0,
      data.isRenewal ? data.previousRoomNumber : '',
      data.preferredRoomType || 'ห้องปรับอากาศ',
      data.preferredRoomNumber,
      BOOKING_FEE_THB,
      data.slipUrl ?? null,
    ],
  );
  await run('UPDATE dorm_bookings SET booking_no = ? WHERE id = ?', [`BK-${String(res.insertId).padStart(5, '0')}`, res.insertId]);
  return (await one(`${BOOKING_SELECT} WHERE b.id = ?`, [res.insertId]))!;
}
