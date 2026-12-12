import type { Request, Response } from 'express';
import { authUserId } from '../middleware/auth.js';
import { parse } from '../middleware/validate.js';
import * as authService from '../services/authService.js';
import { loginSchema, registerSchema } from '../validation/schemas.js';

export async function register(req: Request, res: Response) {
  const input = parse(registerSchema, req.body);
  res.status(201).json({ data: await authService.registerUser(input) });
}

export async function login(req: Request, res: Response) {
  const input = parse(loginSchema, req.body);
  res.json({ data: await authService.loginUser(input) });
}

export async function me(req: Request, res: Response) {
  res.json({ data: { user: await authService.getUserById(authUserId(req)) } });
}
