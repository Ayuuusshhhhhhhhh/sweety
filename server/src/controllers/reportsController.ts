import type { Request, Response } from 'express';
import { authUserId } from '../middleware/auth.js';
import { parse } from '../middleware/validate.js';
import { getReports } from '../services/reportsService.js';
import { reportQuerySchema } from '../validation/schemas.js';

export async function reports(req: Request, res: Response) {
  const { date } = parse(reportQuerySchema, req.query);
  res.json({ data: await getReports(authUserId(req), date) });
}
