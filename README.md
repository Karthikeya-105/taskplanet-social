# TaskSpace — Mini Social Feed

A responsive full-stack social posting application for the 3W internship assignment. Built with React + Vite, basic CSS, Node.js + Express and MongoDB/Mongoose. The design is an original community-feed layout; it is not an exact replica of TaskPlanet.

## Features
- Signup and login with unique username/email, bcrypt password hashing and expiring JWT authentication.
- Public feed; authenticated users can publish text, an image, or both.
- Like/unlike and comment; counts update immediately after a successful API response. Usernames are stored with each like and comment.
- Cursor-based pagination, responsive layout, image preview and validation, error states.
- Exactly two MongoDB collections: `users` and `posts`. Likes and comments are embedded in posts.
- Images are stored as base64 data URLs in posts (PNG/JPEG/WebP, maximum 2 MB). This keeps the assignment self-contained; use object storage and bounded comments for a production-scale app.

## Run locally
Requirements: Node.js 20.19+ or 22.12+ and MongoDB Atlas (or local MongoDB).

1. Create an Atlas project and database user. Add your IP to Network Access. Obtain the connection string; use database name `taskplanet` and URL-encode special characters in the password.
2. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI`, `JWT_SECRET` (random, at least 32 characters), and `CLIENT_URL=http://localhost:5173`.
3. Copy `frontend/.env.example` to `frontend/.env`.
4. In two terminals:

```sh
cd backend
npm install
npm run dev
```

```sh
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The API health endpoint is http://localhost:5000/api/health.

## Deploy
1. Push this entire folder to a public GitHub repository. Never commit `.env` files or credentials.
2. Render: create a Web Service from the repository, root directory `backend`, build command `npm install`, start command `npm start`. Set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` (your deployed frontend origin, no trailing slash). Render supplies `PORT`. In Atlas Network Access, allow the backend's outbound IPs; if you use an open network rule for a demo, restrict it when possible and use strong credentials.
3. Vercel: import the same repository, root directory `frontend`, framework Vite, build `npm run build`, output `dist`. Set `VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api` before building. For Netlify use base `frontend`, build `npm run build`, publish `dist`, and the same environment variable.
4. Update Render `CLIENT_URL` to the exact frontend origin and redeploy. If supporting multiple origins, separate them with commas. Test the live site in two browser sessions with two accounts.
5. Submit the public repository and deployed frontend URL in the assignment form.

## API
| Method | Endpoint | Authentication | Body |
|---|---|---|---|
| GET | `/api/health` | No | — |
| POST | `/api/auth/signup` | No | `{username,email,password}` |
| POST | `/api/auth/login` | No | `{email,password}` |
| GET | `/api/auth/me` | Bearer token | — |
| GET | `/api/posts?limit=10&cursor=...` | No | — |
| POST | `/api/posts` | Bearer token | `{text,image}` |
| POST | `/api/posts/:id/like` | Bearer token | `{}` |
| POST | `/api/posts/:id/comments` | Bearer token | `{text}` |

The API returns `nextCursor` when more posts exist. The frontend stores the JWT in localStorage for this demo. For production, add rate limiting, CSRF/XSS hardening, secure cookie-based sessions, moderation, and image processing.

## Manual verification checklist
- Register two accounts, log in and log out; duplicate email/username and incorrect passwords should fail.
- Publish text-only, image-only and combined posts; empty posts should fail.
- View feed logged out; log in as the second user and like/unlike and comment.
- Refresh and verify persisted counts and usernames; load more after creating over ten posts.
- Test mobile width and deployed frontend/backend CORS.
