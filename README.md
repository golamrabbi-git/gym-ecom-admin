# adminpanel-react-starterkit

Admin panel for the [express-app](../express-app) API: sign in as an admin, manage users and admins, change your password.

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · React Router · TanStack Query · react-hook-form + Zod

## Setup

```bash
yarn install
cp .env.example .env.local   # VITE_API_URL=http://localhost:5050
yarn dev                      # http://localhost:5173
```

Start the API first (`yarn dev` in `../express-app`). Sign in with the super admin from the API's `.env`
(default `superadmin@email.com` / `secret123`; change it under **Settings**).

| Script | What it does |
| --- | --- |
| `yarn dev` | Dev server with hot reload |
| `yarn build` | Type-check (`tsc -b`) and build to `dist/` |
| `yarn preview` | Serve the built `dist/` |
| `yarn lint` | Lint with oxlint |

## Features

- **Login** against `POST /api/admin/auth/login`. The refresh token is an **httpOnly cookie** set by the API (scripts cannot read it); the access token lives in memory only. The session survives reloads.
- **Automatic token refresh**: on a 401 the client exchanges the refresh token once and retries the request. Refreshes are serialized (also across tabs, via the Web Locks API), because the API treats a reused refresh token as theft and ends every session.
- **Permission-aware UI**: sidebar items, pages and actions only appear when the admin has the permission (`users:read`, `admins:create`, ...). The API enforces the same rules.
- **Dashboard**: user / suspended / admin counts and your permissions.
- **Users**: search (name, phone, email), status filter, pagination; suspend / activate, remove avatar, delete.
- **Admins**: search, create (role admin or support), suspend / activate, switch role, delete. The super admin and your own account are protected.
- **Settings**: account details and change password (other sessions are signed out).
- Light / dark theme, responsive layout with a mobile menu, toasts for every action.

## Structure

```
src/
  main.tsx                 providers: theme, React Query, auth, toasts
  App.tsx                  routes
  lib/
    api.ts                 fetch client, token storage, refresh-on-401
    endpoints.ts           typed API calls (authApi, usersApi, adminsApi)
    auth.tsx               <AuthProvider>: session restore, login, logout
    auth-context.ts        useAuth() — status, admin, can(...permissions)
    types.ts               API response types
    format.ts              dates, initials, error messages
  components/
    layout/                app layout (sidebar, header), nav items, route guards
    ui/                    shadcn/ui components (add more: npx shadcn@latest add <name>)
  pages/                   one file per page
```

**Add a page:** create it in `src/pages/`, add a route in `App.tsx` (wrap it in `<RequirePermission>` if needed),
and add a sidebar entry in `components/layout/nav.ts`.

## Security notes

- **Refresh token:** an httpOnly cookie (`admin_rt`, path `/api/admin/auth`) set by the API when the panel sends
  `X-Auth-Mode: cookie`. Page scripts can't read it, so an injected script can't steal a long-lived session.
- **Access token:** memory only (10 min), sent as `Authorization: Bearer`. Nothing secret is in `localStorage`
  (only a "was signed in" flag).
- **CORS:** the API must list this app's origin in `CORS_ORIGINS` (default `http://localhost:5173`).
  In production, serve the panel and API on the same site (e.g. `admin.example.com` + `api.example.com`) to keep
  `SameSite=Strict`; otherwise set `ADMIN_COOKIE_SAMESITE=none` and use HTTPS.
- Hiding a button is not access control: every rule is enforced by the API.
