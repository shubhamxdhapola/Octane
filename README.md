# ⛽ Octane — AI-Powered Fuel Station Management Platform

An **AI-powered, multi-tenant SaaS platform** for modern petrol pump management and retail station operations. Octane enables multiple petrol pump owners to register and manage their fuel retail business with strict tenant data isolation, transactional shift and inventory workflows, Redis-backed caching and rate limiting, asynchronous email verification via BullMQ, Nginx load balancing, and a context-aware **AI assistant powered by Google Gemini**.

---

## ✨ Features

### 🏢 Multi-Tenant SaaS Architecture
- **Tenant Data Isolation:** Query-level scoping via `petrolPumpId` ensures Owner A never accesses Owner B's tanks, machines, nozzles, shifts, employees, refills, reports, or AI insights.
- **Owner Self-Registration with Email OTP:** Two-step onboarding verifying phone and email uniqueness, sending a **6-digit email OTP** (stored in Redis with a 5-minute TTL, 2-minute resend cooldown, max 5 resends, and max 5 incorrect attempts), and dispatching a welcome email asynchronously.
- **Petrol Pump Profile Management:** Dynamically update station name, address, city, state, pincode, and contact details.

### 🔐 Security, Performance & Scalability
- **JWT + HTTP-Only Cookies:** Stateless JWT authentication with token versioning (`tokenVersion`) and role-based middleware (`admin` and `employee`).
- **Nginx Load Balancing:** Reverse-proxy round-robin load balancing across 3 stateless Express API containers (`server1`, `server2`, `server3`) with client IP forwarding (`X-Forwarded-For` + `trust proxy`).
- **Distributed Redis Rate Limiting:** Shared fixed-window rate limiting across all API replicas for `/api`, `/api/auth/*`, and `/api/ai/chat`.
- **Redis Caching:** Shared `ioredis` caching for heavy aggregations and slow-changing reads (`dashboard`, `machine sales summary`, preset `reports`, and `fuel prices`) with deterministic invalidation on writes.
- **Database Read Scaling & High Availability:** 3-node MongoDB replica set (`rs0` across `mongo1`, `mongo2`, `mongo3`) using `secondaryPreferred` read preference to offload read queries onto secondary nodes with automatic primary failover.
- **ACID MongoDB Transactions:** Multi-document transactions (`register`, `startShift`, `endShift`, tank refills) enforcing `primary` read preference inside transactions for strict consistency.

### 👨‍💼 Owner / Admin Features
- **Dashboard & Analytics:** Overview cards, revenue/fuel-sold charts, tank stock status, and recent shifts scoped to the owner's pump.
- **Employee Management:** CRUD management for station staff accounts and activation status.
- **Tank & Refill Management:** Monitor storage tank levels, capacity limits, and supplier refills with atomic stock updates.
- **Dispenser & Nozzle Configuration:** Map machines to nozzles and fuel tanks with occupancy checks.
- **Fuel Price Management:** Track historical and active prices per fuel type (`PETROL`, `DIESEL`, `PREMIUM`).
- **Shift Auditing & Reports:** Review ongoing/completed shifts and export sales and refill reports as Excel (`.xlsx`) spreadsheets via ExcelJS.
- **Tenant-Aware AI Assistant:** Conversational assistant powered by Google Gemini with user-isolated chat history in the browser and tenant-scoped database queries on the backend:
  - *"What is today's revenue?"*
  - *"Show today's sales report."*
  - *"Show performance for employee [Name]."*
  - *"Which tanks are running low?"*

### 🧑‍🔧 Employee Features
- **Shift Lifecycle Management:** Start shifts by selecting available machines and nozzles with automatic opening meter readings.
- **Closing Readings:** Submit closing readings to automatically compute fuel sold, revenue, and tank inventory deductions.
- **Profile & Password:** View station profile and securely update passwords (invalidating older sessions via `tokenVersion`).

---

## 🏗️ System Architecture

```
React Frontend (client/ — Vite + Redux)
        │
        ▼ (HTTP / JWT Cookie + Bearer Token)
Nginx Load Balancer (nginx/nginx.conf — Port 5001)
        │
        ├──► server1 (Express API)
        ├──► server2 (Express API)
        └──► server3 (Express API)
                │
                ├──► Redis (Cache, Rate Limiting, OTPs, BullMQ Queue)
                │         │
                │         └──► Email Worker (workers/email.worker.js → Nodemailer SMTP)
                │
                ├──► MongoDB Replica Set rs0 (Primary writes/txns + Secondary reads across mongo1–mongo3)
                │
                └──► Google Gemini API (Intent Detection + Response Synthesis)
```

---

## 📂 Project Structure

```
Octane/
├── client/                         # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   │   ├── Chat.jsx
│   │   │   │   ├── Dashboard.jsx
│   │   │   │   ├── Employees.jsx
│   │   │   │   ├── FuelPrices.jsx
│   │   │   │   ├── MachineDetails.jsx
│   │   │   │   ├── Machines.jsx
│   │   │   │   ├── Refills.jsx
│   │   │   │   ├── Reports.jsx
│   │   │   │   ├── Settings.jsx
│   │   │   │   ├── Shifts.jsx
│   │   │   │   └── Tanks.jsx
│   │   │   ├── employee/
│   │   │   │   ├── ChangePassword.jsx
│   │   │   │   ├── EmployeeShifts.jsx
│   │   │   │   └── Profile.jsx
│   │   │   ├── Login.jsx
│   │   │   └── Register.jsx
│   │   ├── redux/
│   │   ├── routes/
│   │   └── utils/
│   ├── Dockerfile
│   └── package.json
├── server/                         # Express backend + BullMQ worker
│   ├── configs/                    # MongoDB, Redis (ioredis), Gemini, Nodemailer
│   ├── controllers/
│   ├── middlewares/                # authenticate, validate, rateLimit
│   ├── models/
│   ├── queues/                     # BullMQ email queue
│   ├── routes/
│   ├── services/
│   ├── utils/                      # cache, prompt builder, Excel export, date range
│   ├── validations/                # Zod schemas
│   ├── workers/                    # BullMQ email worker (OTP & welcome emails)
│   ├── Dockerfile
│   ├── index.js
│   └── package.json
├── nginx/
│   └── nginx.conf                  # Upstream load balancer config
├── docker-compose.yaml             # Full multi-container stack
└── README.md
```

---

## ⚙️ Tech Stack

### Frontend
- **React (v18)** with **Vite (v6)**
- **Tailwind CSS** & **PostCSS**
- **Redux Toolkit** & **React Router (v7)**
- **Axios**, **Recharts**, **Framer Motion**, **React Markdown**

### Backend & Worker
- **Node.js (v20)** with **Express (v5)**
- **Mongoose (v9)** on **MongoDB (v8) Replica Set (`rs0`)**
- **Redis (v7)** with **`ioredis`** & **BullMQ** (caching, rate limiting, OTPs, background email queue)
- **Nodemailer** (SMTP email delivery for OTP & welcome emails)
- **JWT**, **bcryptjs**, **Zod**, **ExcelJS**

### Infrastructure & AI
- **Nginx (`nginx:alpine`)** load balancer
- **Docker & Docker Compose**
- **Google Gemini API** (`@google/genai`)

---

## 🔑 Environment Variables

Create a `.env` file in the project root (`Octane/.env`) for Docker Compose:

```env
# Backend
PORT=5001
DATABASE_URL=mongodb://mongo1:27017,mongo2:27017,mongo3:27017/octane?replicaSet=rs0
REDIS_URL=redis://redis:6379
CLIENT_URL=http://localhost:5173
JWT_SECRET=your_jwt_signing_key
GEMINI_API_KEY=your_google_gemini_api_key
GEMINI_MODEL=gemini-3.1-flash-lite
EMAIL_USER=your_smtp_email@gmail.com
EMAIL_PASSWORD=your_gmail_app_password

# Frontend
VITE_API_BASE_URL=http://localhost:5001
```

*(For local non-Docker execution, point `DATABASE_URL` to a MongoDB replica set URI and `REDIS_URL` to `redis://localhost:6379`.)*

---

## 🚀 Running the Project

### Option A: Docker Compose (Recommended)
Starts `client` (`5173`), `nginx` (`5001`), `server1`–`server3` (`7001`–`7003`), `worker`, `redis` (`6379`), and `mongo1`–`mongo3` (`27017`–`27019` initialized as `rs0`):

```bash
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Load-Balanced API (Nginx):** `http://localhost:5001/api`

### Option B: Local Development (Without Docker)
Make sure a MongoDB replica set and Redis server are running locally, then start the API, email worker, and frontend in separate terminals:

```bash
# 1. Backend API
cd server
npm install
npm run dev

# 2. Email Worker (in another terminal)
cd server
node workers/email.worker.js

# 3. Frontend (in another terminal)
cd client
npm install
npm run dev
```

---

## 🤝 Contributing

Contributions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/NewFeature`)
3. Commit your changes (`git commit -m 'Add NewFeature'`)
4. Push to your branch (`git push origin feature/NewFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License.

---

## 👨‍💻 Author

**Shubham Dhapola**  
MERN Stack Developer  

*If you found this project useful, consider giving it a ⭐ on GitHub!*
