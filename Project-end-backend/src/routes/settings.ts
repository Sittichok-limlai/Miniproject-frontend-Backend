import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, run } from '../db';
import { parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

export const mapSettings = (s: Record<string, any>) => ({
  elecRate: s.elec_rate,
  waterRate: s.water_rate,
  commonFee: s.common_fee,
  dormName: s.dorm_name,
  promptPayId: s.promptpay_id,
  contactPhone: s.contact_phone,
});

router.get('/', async (_req, res) => {
  res.json(mapSettings((await one('SELECT * FROM settings WHERE id = 1'))!));
});

const schema = z.object({
  elecRate: z.number().min(0),
  waterRate: z.number().min(0),
  commonFee: z.number().min(0),
  dormName: z.string().trim().min(1).max(200),
  promptPayId: z.string().trim().min(1).max(30),
  contactPhone: z.string().trim().max(30).default(''),
});

/** อัตราใหม่มีผลกับบิลที่สร้างหลังจากนี้ (บิลเก่าเก็บอัตราของตัวเองไว้) */
router.put('/', async (req, res) => {
  const d = parse(schema, req.body);
  await run(
    'UPDATE settings SET elec_rate = ?, water_rate = ?, common_fee = ?, dorm_name = ?, promptpay_id = ?, contact_phone = ? WHERE id = 1',
    [d.elecRate, d.waterRate, d.commonFee, d.dormName, d.promptPayId, d.contactPhone],
  );
  res.json(mapSettings((await one('SELECT * FROM settings WHERE id = 1'))!));
});

export default router;
