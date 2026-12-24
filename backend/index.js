import storefrontRoutes from './routes/storefront.js';
import { paymentWebhook } from './controllers/orderController.js';
import express from 'express';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import productRoutes from './routes/productRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import afterSalesRoutes from './routes/afterSalesRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import { globalErrorHandler } from './middlewares/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ─── CORS ────────────────────────────────────────────────────────────────────
const allowedOrigins = new Set([
  process.env.FRONTEND_URL,
  ...(process.env.NODE_ENV === 'production' ? [] :
    [5173, 5174, 5175].flatMap(port => ['http://localhost:' + port, 'http://127.0.0.1:' + port]))
].filter(Boolean));
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  credentials: true,
}));

// ─── MIDDLEWARE ─────────────────────────────────────────────────────────────--
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.post('/api/order/webhook', express.raw({ type: 'application/json' }), paymentWebhook);
app.use(express.json());

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ─── ROUTES ───────────────────────────────────────────────────────────────────
app.use('/api/storefront', storefrontRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/product', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/order', orderRoutes);
app.use('/api/aftersales', afterSalesRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/contact', contactRoutes);

// ─── 404 HANDLER ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── GLOBAL ERROR HANDLER (must be last) ─────────────────────────────────────
app.use(globalErrorHandler);

// ─── START ────────────────────────────────────────────────────────────────────
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

startServer();
