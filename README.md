<div align="center">

# Vastra · Indian Traditional Wear E-Commerce

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19.x-61DAFB?logo=react)](https://react.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Express.js](https://img.shields.io/badge/Express.js-5.x-000000?logo=express)](https://expressjs.com/)

**A full-stack MERN e-commerce platform for luxury Indian traditional clothing — sarees, lehengas, sherwanis, and kurtas**

[Report Bug](https://github.com/Sarth00718/Vastra-cloth-shop/issues)

</div>

---

## Overview

**Vastra** is a full-stack MERN e-commerce platform built for Indian occasion and traditional wear. It combines a boutique storefront (maroon, antique gold, and warm ivory aesthetic), a CMS-driven Storefront Editor, saved delivery addresses, Razorpay & Cash on Delivery checkout, interactive order tracking, and an integrated admin dashboard.

### Why Vastra?

- **End-to-End Shopping Flow** — Curated collections, mega-menu navigation, filtering, wishlist, shopping bag, and checkout
- **Secure Payments** — Razorpay order creation, signature verification, and `payment.captured` webhook handling alongside Cash on Delivery
- **CMS-Managed Storefront** — Edit banners, menus, sections, stories, tickers, and Our Story content directly from the admin Storefront Editor
- **Order & Address Management** — Saved address book, order tracking timeline, printable/downloadable invoices, cancellations with stock restoration, and return requests
- **Admin Dashboard** — Analytics charts, product inventory management, order status updates, and Cloudinary media uploads

---

## Features Overview

### Customer Features

#### Authentication & Security
- User registration and login with JWT HTTP-only cookies
- Google OAuth integration (`@react-oauth/google` + `google-auth-library`)
- Password hashing with `bcryptjs`
- Protected customer and admin routes

#### Shopping Experience
- Browse by department, style, colour, fabric, occasion, and size (`/collections`)
- Live search suggestions with recent search history
- Product detail pages with multi-image gallery, size selection, stock checks, and related pieces
- Persistent shopping bag (MongoDB for signed-in users, `localStorage` for guests) and wishlist
- **Our Story** (`/about`) editorial experience with scroll-linked timeline, craftsmanship tabs, and interactive silk & zari `<canvas>`
- **Privacy Policy** (`/privacy-policy`) and **Contact** (`/contact`) pages

#### Checkout & Payments
- Two-column checkout (`/placeorder`) with saved address selection, add/edit/delete address book, and inline validation
- Server-side price, stock, and shipping calculation (`backend/utils/quote.js`) — free shipping on orders `>= ₹999`, `₹10` below
- Razorpay checkout (UPI, Cards, Netbanking, Wallets) and Cash on Delivery

#### Order Management
- View order history (`/order`) with search and status filters
- Interactive 5-step delivery timeline (`Order Placed` → `Packing` → `Shipped` → `Out for delivery` → `Delivered`)
- Expandable delivery address and price breakdown
- **Track Order** live refresh, printable **Invoice**, **Cancel Order** (before shipping, with transactional stock restoration), and **Return** requests (for delivered orders)

### Admin Features (`/admin`)

- **Dashboard (`/admin`)** — Sales analytics, monthly revenue series, and order status breakdown
- **Storefront Editor (`/admin/storefront`)** — Manage banners, menus, links, categories, subcategories, collections, sections, tickers, stories, and Our Story (`aboutStory`, `milestones`, `craftsmanship`, `storyValues`)
- **Product Management (`/admin/add`, `/admin/lists`)** — Add products with 4 Cloudinary images, manage stock, sizes, and attributes
- **Order Management (`/admin/orders`)** — View all orders and update fulfillment status

---

## Tech Stack

<table>
<tr>
<td valign="top" width="33%">

### Frontend
- **React 19** & **Vite 6**
- **Tailwind CSS v4** + custom boutique CSS (`house.css`, `style.css`, `checkout.css`, `story.css`)
- **Framer Motion** — Animations & scroll parallax
- **React Router v7** — Client routing & lazy code-splitting
- **Recharts** — Admin analytics charts
- **Axios** & **React Hot Toast**
- **Lucide Icons** (`react-icons/lu`)

</td>
<td valign="top" width="33%">

### Backend
- **Node.js** & **Express 5**
- **MongoDB** & **Mongoose 8** (with transactions)
- **JWT** (`jsonwebtoken`) & `cookie-parser`
- **bcryptjs** — Password hashing
- **Razorpay** — Orders, verification & webhooks
- **Nodemailer** — Contact & transactional email
- **Multer** — Multipart file uploads

</td>
<td valign="top" width="33%">

### Cloud & Testing
- **Cloudinary** — Product & storefront media storage
- **MongoDB Atlas** — Replica set database (required for transactions)
- **Google OAuth 2.0** — Sign in with Google
- **Node Test Runner** (`node --test`) — Quote, storefront & webhook tests

</td>
</tr>
</table>

---

## Project Architecture

```text
e-commerce/
├── backend/
│   ├── config/
│   │   ├── cloudinary.js         # Cloudinary upload configuration
│   │   ├── db.js                 # MongoDB connection
│   │   └── token.js              # JWT signing helpers
│   ├── controllers/
│   │   ├── authController.js     # Register, login, Google OAuth, logout
│   │   ├── cartController.js     # Cart CRUD
│   │   ├── contactController.js  # Contact form & email dispatch
│   │   ├── orderController.js    # COD, Razorpay, webhook, cancel, return, analytics
│   │   ├── productController.js  # Product CRUD, search, facets, pagination
│   │   ├── storefront.js         # Public storefront & admin CMS endpoints
│   │   ├── userController.js     # Current user & saved address book
│   │   └── wishlistController.js # Wishlist toggle & fetch
│   ├── middlewares/
│   │   ├── adminAuth.js          # Admin role authorization
│   │   ├── errorHandler.js       # asyncHandler & global error middleware
│   │   ├── isAuth.js             # User JWT authentication
│   │   └── multer.js             # Upload handling
│   ├── models/
│   │   ├── orderModel.js         # Order schema
│   │   ├── productModel.js       # Product schema
│   │   ├── storefront.js         # Storefront CMS schema
│   │   └── userModel.js          # User & embedded address schema
│   ├── routes/                   # Express route definitions
│   ├── scripts/                  # Storefront import & seeding scripts
│   ├── services/storefront.js    # Storefront caching, facets & publishing
│   ├── utils/                    # apiResponse, quote, sendEmail, tests
│   ├── constants.js
│   ├── index.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   │   ├── looks/                # Editorial photography assets
│   │   └── vastra-bloom.svg      # Brand emblem
│   ├── src/
│   │   ├── assets/               # Fonts, images, brand visuals
│   │   ├── boutique/             # Campaign, Showroom, UI & luxury CSS
│   │   ├── components/           # Nav, Footer, CollectionMenu, SilkCanvas, loaders
│   │   ├── context/              # AuthContext, ShopContext, UserContext
│   │   ├── hooks/                # Custom React hooks
│   │   ├── pages/                # Home, Collections, ProductDetails, Cart, PlaceOrder, Order, About, PrivacyPolicy, admin/*
│   │   ├── services/             # Axios API modules (api, orderService, addressService, productService, storefront, etc.)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
│
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (22.12+ or 24 recommended)
- **MongoDB Atlas** cluster (or local replica set supporting transactions)
- **Cloudinary** account
- **Razorpay** account (Test Mode keys for local development)
- **Google OAuth** Client ID (for Google Sign-In)

### 1. Clone the Repository

```bash
git clone https://github.com/Sarth00718/Vastra-cloth-shop.git
cd Vastra-cloth-shop
```

### 2. Backend Setup

```bash
cd backend
npm ci
```

Copy `backend/.env.example` to `backend/.env` and configure your credentials:

```env
PORT=5001
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/vastra_ecommerce
JWT_SECRET_KEY=your_super_secret_jwt_key
CLOUDINARY_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
GOOGLE_CLIENT_ID=your_google_client_id
FRONTEND_URL=http://localhost:5173
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_specific_password
CONTACT_EMAIL=support@vastra.in
```

Run backend tests and start the development server:

```bash
npm test
npm run dev
```

Health check: `http://localhost:5001/health`

### 3. Frontend Setup

Open a new terminal:

```bash
cd frontend
npm ci
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5001
VITE_RAZORPAY_KEY_ID=your_razorpay_key_id
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

Start the Vite development server:

```bash
npm run dev
```

---

## API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/registration` — Register a new user
- `POST /api/auth/login` — User sign-in
- `POST /api/auth/googlelogin` — Google OAuth sign-in
- `POST /api/auth/logout` — Clear session cookie

### User & Addresses (`/api/user`)
- `POST /api/user/getcurrentuser` — Fetch signed-in user profile (protected)
- `GET /api/user/addresses` — List saved delivery addresses (protected)
- `POST /api/user/addresses` — Add a delivery address (protected)
- `PUT /api/user/addresses/:addressId` — Update a saved address (protected)
- `DELETE /api/user/addresses/:addressId` — Delete a saved address (protected)

### Products (`/api/product`)
- `GET /api/product/list` — List products with filtering, search, sort, pagination, and facets (`live=yes` excludes sample items)
- `GET /api/product/:id` — Get single product details
- `POST /api/product/addproduct` — Add product with 4 images (admin)
- `POST /api/product/remove/:id` — Remove product (admin)

### Storefront CMS (`/api/storefront`)
- `GET /api/storefront` — Public visible storefront content and featured products
- `GET /api/storefront/admin` — Read full draft and catalogue facets (admin)
- `PUT /api/storefront/admin` — Publish storefront updates (admin)
- `POST /api/storefront/media` — Upload storefront image or video to Cloudinary (admin)

### Cart & Wishlist (`/api/cart`, `/api/wishlist`)
- `POST /api/cart/get` | `POST /api/cart/add` | `POST /api/cart/update` (protected)
- `GET /api/wishlist` | `POST /api/wishlist/toggle` (protected)

### Orders & Payments (`/api/order`)
- `POST /api/order/place` — Place Cash on Delivery order (protected)
- `POST /api/order/razorpay` — Create Razorpay order (protected)
- `POST /api/order/verifyrazorpay` — Verify Razorpay signature and capture payment (protected)
- `POST /api/order/webhook` — Razorpay `payment.captured` webhook (raw body signature verified)
- `GET /api/order/userorders` — List signed-in user's orders (protected)
- `GET /api/order/:orderId` — Fetch single order status (protected)
- `POST /api/order/:orderId/cancel` — Cancel order before shipping & restore stock (protected)
- `POST /api/order/:orderId/return` — Request return on delivered order (protected)
- `POST /api/order/allorder` | `POST /api/order/updatestatus` | `GET /api/order/analytics` (admin)

---

## Razorpay Payment Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    participant Razorpay

    User->>Frontend: Click "Proceed to Pay"
    Frontend->>Backend: POST /api/order/razorpay
    Backend->>Razorpay: Create order (INR)
    Razorpay-->>Backend: Order ID
    Backend-->>Frontend: Razorpay order payload
    Frontend->>User: Open Razorpay Checkout modal
    User->>Razorpay: Complete payment
    Razorpay-->>Frontend: Payment response (order_id, payment_id, signature)
    Frontend->>Backend: POST /api/order/verifyrazorpay
    Backend->>Backend: Verify HMAC-SHA256 signature & deduct stock
    Backend-->>Frontend: Payment verified
    Frontend-->>User: Redirect to /order
```

---

## Troubleshooting

<details>
<summary><b>Razorpay Payment Issues</b></summary>

- Confirm `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `backend/.env`, and `VITE_RAZORPAY_KEY_ID` in `frontend/.env`.
- Use Test Mode keys for local development.
- Ensure `/api/order/webhook` receives the raw JSON body (mounted before `express.json()` in `backend/index.js`).

</details>

<details>
<summary><b>MongoDB Transaction Errors</b></summary>

- Order placement, payment capture, and order cancellations use MongoDB transactions (`Order.db.transaction(...)`).
- Ensure your MongoDB URI points to a replica set or MongoDB Atlas cluster.

</details>

<details>
<summary><b>CORS & Cookies</b></summary>

- Set `FRONTEND_URL` in `backend/.env` to match your exact frontend origin.
- In development, `localhost` ports `5173`, `5174`, and `5175` are allowed automatically.

</details>

---

## Deployment

- **Backend:** Deploy `backend/` as a Node web service (`npm ci`, `npm start`) with `NODE_ENV=production` and `FRONTEND_URL` set to your deployed store URL.
- **Frontend (including `/admin`):** Build `frontend/` with `npm ci && npm run build` and serve `dist/` with SPA fallback to `index.html`, ensuring `VITE_API_URL`, `VITE_RAZORPAY_KEY_ID`, and `VITE_GOOGLE_CLIENT_ID` are set at build time.

---

## Developer

<table>
<tr>
<td align="center">
<img src="https://github.com/Sarth00718.png" width="140px;" alt="Sarth Narola"/>
<br />
<br />
<sub><b>Sarth Narola</b></sub>
<br />
<sub>Full Stack Developer</sub>
<br />
<br />
<a href="https://github.com/Sarth00718" title="GitHub">
<img src="https://img.shields.io/badge/-GitHub-181717?style=flat-square&logo=github" alt="GitHub" />
</a>
<a href="https://www.linkedin.com/in/sarth-narola-223002323/" title="LinkedIn">
<img src="https://img.shields.io/badge/-LinkedIn-0A66C2?style=flat-square&logo=linkedin" alt="LinkedIn" />
</a>
<a href="mailto:sarthnarola007@gmail.com" title="Email">
<img src="https://img.shields.io/badge/-Email-EA4335?style=flat-square&logo=gmail&logoColor=white" alt="Email" />
</a>
<br />
<br />
Surat, Gujarat, India
</td>
</tr>
</table>

---

## License

This project is licensed under the **MIT License**.

```text
MIT License

Copyright (c) 2026 Sarth Narola

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.
```

---

<div align="center">

**Made by [Sarth Narola](https://github.com/Sarth00718)**

[Back to Top](#vastra--indian-traditional-wear-e-commerce)

</div>
