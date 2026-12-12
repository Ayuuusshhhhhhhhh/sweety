import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import * as auth from '../controllers/authController.js';
import * as readings from '../controllers/readingsController.js';
import * as reports from '../controllers/reportsController.js';
import { requireAuth } from '../middleware/auth.js';

// Limits brute-force attempts on login/register per client IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isTest ? 1000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again in a few minutes.' } },
});

export const router = Router();

router.get('/health', (_req, res) => {
  res.json({ data: { status: 'ok' } });
});

router.post('/auth/register', authLimiter, auth.register);
router.post('/auth/login', authLimiter, auth.login);
router.get('/auth/me', requireAuth, auth.me);

router.get('/readings', requireAuth, readings.list);
router.get('/readings/:id', requireAuth, readings.getOne);
router.post('/readings', requireAuth, readings.create);
router.patch('/readings/:id', requireAuth, readings.update);
router.delete('/readings/:id', requireAuth, readings.remove);

router.get('/reports', requireAuth, reports.reports);
