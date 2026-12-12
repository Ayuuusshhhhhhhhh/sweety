import type { Request, Response } from 'express';
import { authUserId } from '../middleware/auth.js';
import { parse } from '../middleware/validate.js';
import * as readingsService from '../services/readingsService.js';
import {
  createReadingSchema,
  idParamSchema,
  listReadingsSchema,
  updateReadingSchema,
} from '../validation/schemas.js';

export async function list(req: Request, res: Response) {
  const q = parse(listReadingsSchema, req.query);
  res.json(await readingsService.listReadings(authUserId(req), q));
}

export async function getOne(req: Request, res: Response) {
  const { id } = parse(idParamSchema, req.params);
  res.json({ data: await readingsService.getReading(authUserId(req), id) });
}

export async function create(req: Request, res: Response) {
  const input = parse(createReadingSchema, req.body);
  res.status(201).json({ data: await readingsService.createReading(authUserId(req), input) });
}

export async function update(req: Request, res: Response) {
  const { id } = parse(idParamSchema, req.params);
  const input = parse(updateReadingSchema, req.body);
  res.json({ data: await readingsService.updateReading(authUserId(req), id, input) });
}

export async function remove(req: Request, res: Response) {
  const { id } = parse(idParamSchema, req.params);
  await readingsService.deleteReading(authUserId(req), id);
  res.status(204).end();
}
