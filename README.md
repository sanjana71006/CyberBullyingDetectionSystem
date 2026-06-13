# CyberShield: AI-Powered Cyberbullying Detection Platform

CyberShield is a full-stack moderation platform that detects toxic and abusive communication across text, voice, social posts, comments, and direct messages.

It combines:
- React frontend for user/admin dashboards and moderation workflows.
- Node.js/Express backend for auth, social features, analytics, and real-time messaging.
- FastAPI ML service for NLP + voice-based toxicity inference.
- MongoDB persistence for users, messages, violations, logs, posts, and comments.

## 1. Core Features

- Text cyberbullying detection (public demo route).
- Voice cyberbullying detection with two input modes:
- Browser transcript mode (Web Speech API -> ML analysis).
- Raw audio upload mode (server Whisper STT -> ML analysis).
- AI-generated respectful rewrite suggestions when toxicity is detected.
- Language-aware detection (English and Hindi support with fallback heuristics).
- Emotion and aggression scoring for voice transcripts.
- Auth system with role-based access (`user`, `admin`).
- Auto moderation with credibility score logic.
- Real-time private chat over Socket.IO with live moderation warnings.
- Social feed with AI-moderated posts and comments.
- User analytics dashboard and platform-wide admin analytics.
- Admin tools for user suspension and moderation-log review.

## 2. High-Level Architecture

```mermaid
flowchart LR
	U[Browser Client - React/Vite] -->|REST /api| B[Express Backend]
	U -->|Socket.IO| S[Socket Server - same Node process]
	B -->|HTTP /predict /predict_voice /predict_voice_text| M[FastAPI ML Service]
	B -->|Mongoose| D[(MongoDB)]
	S -->|ML check + persistence| M
	S --> D
```

## 3. Tech Stack

Frontend:
- React 18
- Vite 6
- Tailwind CSS 3
- Framer Motion
- Recharts
- Axios
- Socket.IO Client
- Tesseract.js (OCR in detection flow)

Backend:
- Node.js (ES modules)
- Express 4
- MongoDB + Mongoose
- JWT auth (`jsonwebtoken`)
- Bcrypt password hashing
- Socket.IO
- Multer (voice file upload)
- Axios (ML API calls)

ML API:
- Python 3.11
- FastAPI + Uvicorn
- scikit-learn + joblib
- Whisper (`openai-whisper`) for server STT
- HuggingFace `transformers` emotion classification

## 4. Repository Structure

```text
.
|- backend/
|  |- check_user.js
|  |- package.json
|  |- src/
|     |- app.js
|     |- server.js
|     |- config/db.js
|     |- controllers/
|     |- middleware/
|     |- models/
|     |- routes/
|     |- services/
|- frontend/
|  |- package.json
|  |- vite.config.js
|  |- src/
|     |- App.jsx
|     |- context/
|     |- pages/
|     |- components/
|     |- utils/api.js
|- ml_api/
|  |- main.py
|  |- requirements.txt
|  |- runtime.txt
|- README.md
```

## 5. Prerequisites

- Node.js 18+ recommended.
- npm 9+ recommended.
- Python 3.11.x (project has `ml_api/runtime.txt` = `python-3.11.11`).
- MongoDB (local instance or Atlas cluster).

Optional but useful:
- A GPU/strong CPU if you plan to run larger Whisper models later.

## 6. Environment Configuration

This project expects service-level `.env` files.

### 6.1 Backend env (`backend/.env`)

Create from `backend/.env.example`.

| Variable | Required | Default/Fallback | Purpose |
|---|---|---|---|
| `PORT` | No | `5000` | Backend listen port |
| `MONGODB_URI` | Yes for DB features | none | MongoDB connection string |
| `ML_API_URL` | No | `http://localhost:8000` (mlClient) and `http://localhost:8000/predict` (some controllers) | Base URL/endpoint for ML service |
| `JWT_SECRET` | Strongly recommended | `fallback_secret` | JWT sign/verify secret |

Important:
- If `MONGODB_URI` is missing, backend starts but DB-backed features fail.
- `JWT_SECRET` is not listed in `.env.example` but should be set in real deployments.

### 6.2 Frontend env (`frontend/.env`)

Create from `frontend/.env.example`.

| Variable | Required | Default/Fallback | Purpose |
|---|---|---|---|
| `VITE_API_URL` | Recommended | `http://localhost:5000/api` in utility client | API base URL used by `src/utils/api.js` |

Important limitation:
- Several page components use hardcoded `http://localhost:5000` URLs directly via Axios and Socket.IO.
- That means changing `VITE_API_URL` alone does not fully re-point all frontend traffic.

### 6.3 ML API artifacts

Place model artifacts in `ml_api/`:
- `model.pkl`
- `vectorizer.pkl`

Optional Hindi artifacts:
- `hindi_abuse_model.pkl`
- `hindi_vectorizer.pkl`

If model files are missing, service falls back to heuristic toxicity logic.

## 7. Local Development Setup

Run all three services in separate terminals.

### 7.1 Install dependencies

Backend:

```bash
cd backend
npm install
```

Frontend:

```bash
cd frontend
npm install
```

ML API:

```bash
cd ml_api
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 7.2 Start services

ML API (port 8000):

```bash
cd ml_api
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Backend (port 5000):

```bash
cd backend
npm run dev
```

Frontend (port 5173):

```bash
cd frontend
npm run dev
```

Open:
- Frontend: `http://localhost:5173`
- Backend health: `http://localhost:5000/health`
- ML health: `http://localhost:8000/health`

## 8. Service Scripts

Backend `package.json`:
- `npm run dev` -> `node --watch src/server.js`
- `npm start` -> `node src/server.js`

Frontend `package.json`:
- `npm run dev` -> Vite dev server
- `npm run build` -> production build
- `npm run preview` -> preview built app

No automated test scripts are currently defined in backend/frontend package manifests.

## 9. API Reference (Backend)

Base URL: `http://localhost:5000/api`

Auth header for protected routes:
- `Authorization: Bearer <jwt_token>`

### 9.1 Health

- `GET /health` (non-`/api` route)
- Response: `{ "status": "ok", "service": "cybershield-backend" }`

### 9.2 Auth routes (`/api/auth`)

1. `POST /register`
- Body: `{ username, email, password, role? }`
- Success: user payload + JWT token

2. `POST /login`
- Body: `{ email, password }`
- Suspended account returns `403` with:
- `{ error: "account_suspended", message: "..." }`

3. `GET /profile` (protected)
- Returns user profile + computed `violationsCount`

### 9.3 Analysis routes

1. `POST /analyze` (public)
- Body: `{ text }`
- Returns prediction, confidence, toxicity score, abusive words, language, optional rewrite

2. `POST /analyzeVoice` (public)
- `multipart/form-data` with `audio` file (10 MB limit on backend upload middleware)
- Returns voice analysis payload including transcription, emotion, aggression score, STT source

3. `POST /analyzeVoiceText` (public)
- Body: `{ transcription }`
- Returns same shape as voice analysis

4. `POST /save` (protected)
- Body: `{ text, prediction, confidence, toxicityScore?, abusiveWords? }`
- Persists analysis as `Message`

### 9.4 Analytics routes

1. `GET /analytics` (protected)
- User-scoped analytics (senderId = logged in user)

2. `GET /analytics/admin` (protected)
- Platform-wide analytics
- Backend route is authenticated but not strictly admin-guarded in middleware.

### 9.5 Social routes (`/api/social`)

1. `POST /posts` (protected)
- Creates post after ML moderation check

2. `GET /posts` (protected)
- Retrieves feed posts

3. `POST /posts/:id/comments` (protected)
- Adds comment after ML moderation check

4. `GET /posts/:id/comments` (protected)
- Retrieves post comments

5. `GET /users` (protected)
- Active users (excluding current user) for chat contacts

6. `GET /messages/:userId` (protected)
- Conversation history with another user

7. `GET /stats` (protected)
- Personal dashboard metrics

### 9.6 Admin routes (`/api/admin`)

All require `protect` + `admin` middleware:

1. `GET /users`
- Returns all users with aggregated stats (`postsCount`, `commentsCount`, `violationsCount`)

2. `GET /logs`
- Returns moderation logs with populated user/message refs

3. `GET /users/:id/violations`
- Returns violations for one user

4. `POST /users/:id/suspend`
- Body: `{ reason? }`

## 10. API Reference (ML Service)

Base URL: `http://localhost:8000`

1. `GET /health`
- Returns model/pipeline availability flags:
- `ml_model`, `hindi_model`, `whisper`, `emotion`

2. `POST /predict`
- Body: `{ text: string }`
- Response:
- `prediction` (`0|1`)
- `confidence` (`0..1`)
- `toxicity_score` (`0..1`)
- `abusive_words` (`string[]`)
- `language` (`english|hindi`)
- `suggested_rewrite` (`string|null`)

3. `POST /predict_voice`
- Multipart file upload
- Performs Whisper transcription (if available) + emotion + toxicity analysis

4. `POST /predict_voice_text`
- Body: `{ transcription }`
- Skips Whisper and analyzes provided transcript

## 11. Real-Time Chat Event Flow

Socket server initializes on backend HTTP server.

Auth:
- Client connects with `auth.token`.
- Backend verifies JWT and attaches `socket.user`.

Core event:
- Client emits `send_message` with `{ receiverId, text }`.
- Server analyzes text via ML endpoint.
- Safe message -> saved and emitted via `receive_message`.
- Toxic message -> blocked delivery, violation tracked, warning may be emitted.

Moderation outcomes:
- Credibility score updates (+1 for safe, penalties for violations).
- Violation and moderation log entries generated when required.
- Auto suspension can occur when credibility drops below threshold.

## 12. Moderation and Credibility Rules

Default user credibility starts at `100`.

Current logic highlights:
- Safe post/comment/message typically increases credibility slightly.
- Toxic post/comment/message attempts reduce credibility and may create `Violation` entries.
- Auto-suspension threshold is `20` in middleware/controllers.
- Suspended users are blocked from protected actions and get explicit `account_suspended` responses.
- Manual suspension is available from admin panel.

## 13. Data Model Summary (MongoDB)

### `User`
- `username`, `email` (unique), `password` (bcrypt hash), `role`, `credibilityScore`, `isSuspended`, `suspensionReason`, timestamps.

### `Message`
- `senderId`, `receiverId`, `text`, `prediction`, `confidence`, `toxicityScore`, `abusiveWords`, `violationFlag`, `isDelivered`, `timestamp`.

### `Post`
- `author`, `content`, `likes[]`, timestamps.

### `Comment`
- `author`, `post`, `content`, timestamps.

### `Violation`
- `user`, `type`, `severity`, `description`, `relatedMessage`, timestamps.

### `ModerationLog`
- `user`, `actionTaken`, `reason`, `relatedMessage`, `admin`, timestamps.

## 14. Frontend Route Map

Public routes:
- `/` landing
- `/detect` detection console
- `/about` project/ML explanation page
- `/login`, `/signup`

Protected routes:
- `/dashboard`
- `/feed`
- `/chat`
- `/profile`

Admin-only route:
- `/admin`

## 15. Known Issues and Important Notes

1. Hardcoded localhost URLs
- Multiple frontend pages call `http://localhost:5000` directly instead of using a centralized API client.

2. Secret handling
- Local files may contain plain connection strings/credentials during development.
- Ensure production secrets are rotated and injected securely (never committed).

3. CORS policy
- Backend and ML service currently allow all origins (`*`) for development convenience.

4. Admin analytics access control
- `/api/analytics/admin` is protected but not explicitly admin-middleware guarded.

5. Missing tests
- There are no standardized automated tests configured in package scripts yet.

## 16. Troubleshooting

### Backend starts but features fail
- Check `MONGODB_URI` and Mongo connectivity.
- Check backend logs for mongoose connection errors.

### Detection returns ML unavailable
- Verify ML API is running on expected URL/port.
- Confirm backend `ML_API_URL` matches ML service.

### Voice analysis fails
- Confirm upload field name is `audio`.
- Ensure file size is <= 10 MB.
- If Whisper is unavailable, transcript quality or source may affect results.

### Login fails with `account_suspended`
- User credibility dropped below threshold or was manually suspended.
- Use admin panel to review user logs/violations.

### Frontend cannot reach backend in non-localhost setup
- Update hardcoded URLs in page components and Socket.IO connection.

## 17. Utility Script

`backend/check_user.js` is a manual diagnostic script that:
- Connects to MongoDB.
- Prints message counts and recent messages.
- Lists users and roles.

Use it only for local diagnostics. Do not keep real credentials hardcoded.

## 18. Suggested Next Improvements

- Centralize frontend API base URL usage across all Axios and Socket.IO calls.
- Add schema validation and request validation layers for backend routes.
- Add unit/integration/E2E test suites.
- Tighten CORS and production security headers.
- Enforce stricter admin authorization on platform-wide analytics route.
- Add Docker and compose files for one-command local spin-up.

---

If you want, I can next generate:
- a hardened production README section (deployment, reverse proxy, PM2/systemd),
- an API Postman collection,
- and a one-command local startup script for Windows.
