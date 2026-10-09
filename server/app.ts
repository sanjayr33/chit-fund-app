import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, isProd } from './config.ts';
import { errorHandler } from './middleware.ts';
import { authRoutes } from './routes/authRoutes.ts';
import { userRoutes } from './routes/userRoutes.ts';
import { customerRoutes } from './routes/customerRoutes.ts';
import { groupRoutes } from './routes/groupRoutes.ts';
import { paymentRoutes } from './routes/paymentRoutes.ts';
import { auctionRoutes } from './routes/auctionRoutes.ts';
import { reportRoutes } from './routes/reportRoutes.ts';
import { adminRoutes } from './routes/adminRoutes.ts';

/**
 * Builds the Express app WITHOUT starting a listener. Exported so tests
 * (supertest) and the server entrypoint (index.ts) can share one definition.
 */
export const app = express();
app.use(cors());
app.use(express.json());

// ── REST API under /api ─────────────────────────────────────────────────────
const api = express.Router();
api.get('/health', (_req, res) => res.json({ status: 'ok', env: config.env }));
api.use('/auth', authRoutes);
api.use('/users', userRoutes);
api.use('/customers', customerRoutes);
api.use('/groups', groupRoutes);
api.use('/', paymentRoutes);     // /installments, /payments
api.use('/auctions', auctionRoutes);
api.use('/reports', reportRoutes);
api.use('/', adminRoutes);       // /settings, /notifications, /audit
app.use('/api', api);

// ── Serve the built SPA in production ────────────────────────────────────────
if (isProd) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDir = path.resolve(__dirname, '../client');
  app.use(express.static(clientDir));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')));
}

app.use(errorHandler);
