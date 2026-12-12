# Vastra • Indian occasion wear

## View the design

Open the supplied Vastra-Preview.html in Chrome or Edge. It runs offline and uses sample prices and a separate local bag. No credentials are needed. For the normal, code-split site use Node 22.12+ or 24 and run the following in the frontend directory without an .env file.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Search for red lehenga, choose a size, add to the bag, refresh and check the quantity. Scroll to Silk in motion for the WebGL fabric. The section uses a static background with reduced motion or no WebGL2. Preview mode contains 20 editorial looks. Stock photos do not establish actual materials, garment quality, stock or availability. See PHOTOGRAPHY.md for credits and review releases before public commercial use.

## Connect your catalogue

1. Back up MongoDB. Use a staging replica set or Atlas cluster supporting transactions. The database name in backend/constants.js is vastra_ecommerce. Existing IDs, four image fields, orders and sizes remain compatible. Check stock for legacy products before enabling payments. Inventory is shared across sizes per product. List different colours separately.
2. Copy backend/.env.example to backend/.env and fill in the database URI, a strong random JWT secret, the exact frontend origin and Cloudinary settings. Set SMTP and contact values to enable mail. Use the same Google OAuth web client ID in both environments and register your frontend origin with Google. Keep all private keys on the server.
3. In backend run npm ci, npm test and npm run dev. The health endpoint is http://localhost:5001/health.
4. Set VITE_API_URL=http://localhost:5001 in frontend/.env, set the public Google and Razorpay test IDs and restart Vite. This switches off the sample catalogue. The production frontend needs the HTTPS API origin at build time.
5. Existing database admins retain access. For a new store register an account, verify ownership independently and grant that specific user the admin role in MongoDB. Email matching alone no longer grants privileges. Use /admin/add to upload four accurate photographs, select style and sizes, and set stock. Use /admin/lists to adjust stock. Enter Wedding, Festive or Everyday for the respective occasion links. No sample items are imported into MongoDB.
6. Set Razorpay test credentials and a separate webhook secret. Register the HTTPS backend path /api/order/webhook for payment.captured. Test capture, callback retries, payment failure and COD. Old pending payments without gatewayOrder require manual reconciliation. Captured payments that exceed available stock are flagged Stock review. Resolve them manually before shipping or refund through your provider. Stock is deducted at capture, not reserved during payment.
7. Use npm run build in frontend. Serve dist with a fallback to index.html for application routes. Deploy backend separately with npm start, NODE_ENV=production and FRONTEND_URL set to your exact store origin. Test sign-in, admin, uploads, checkout, delivery charges and account history on staging before accepting payments.

## Verification and scope

The frontend build succeeded. ESLint reported 10 warnings and zero errors. The main bundle is about 102 KB gzipped. The optional 3D bundle is about 252 KB gzipped and loads separately near the section. The portable HTML embeds media and code and is intended only for review. Rebuild it with node preview.mjs from frontend after building. Screenshots are in screenshots/.

Chromium preview checks covered 1440 × 980 and 390 × 844, search, saved looks, detail pages, size selection, quantity changes, refresh, removal and WebGL canvas rendering. Eight backend tests cover quote validation and webhook signatures. No production connections, real payments, end-to-end external service tests or Lighthouse scores are claimed.

This upgrade focuses on the storefront and core checkout. The remaining larger roadmap includes garment-specific 360° assets, variant-level inventory, coupon and return workflows, automatic refunds, expanded CMS and reporting, verified reviews, shipping integration, idempotent checkout initiation and production load testing. Original account and admin layouts remain partly in place. Replace sample photography and review all merchant policies and contact details before launch.
