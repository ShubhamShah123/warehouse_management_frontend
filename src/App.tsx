
import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { getSession } from "./services/auth";

import Auditor from "./pages/Auditor";
import Admin from "./pages/Admin";
import Technician from "./pages/Technician";
import Login from "./pages/Login";
import UserProfile from "./pages/UserProfile";

function getRolePath(role: string) {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "AUDITOR":
      return "/auditor";
    case "TECHNICIAN":
      return "/technician";
    default:
      return "/";
  }
}

// Protect routes based on authentication and role
function RequireRole({
  children,
  allowedRole,
}: {
  children: ReactNode;
  allowedRole: string;
}) {
  const session = getSession();

  if (!session) {
    return <Navigate to="/" replace />;
  }

  if (session.user.role !== allowedRole) {
    return <Navigate to={getRolePath(session.user.role)} replace />;
  }

  return children;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const session = getSession();

  if (!session) {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Redirect logged-in users to their respective dashboards
function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  const session = getSession();

  return session
    ? <Navigate to={getRolePath(session.user.role)} replace />
    : children;
}

function App() {
  return (
    <Routes>
      {/* Profile - accessible to all authenticated roles */}
      <Route
        path="/profile"
        element={
          <RequireAuth>
            <UserProfile />
          </RequireAuth>
        }
      />
      <Route
        path="/"
        element={
          <RedirectIfLoggedIn>
            <Login />
          </RedirectIfLoggedIn>
        }
      />

      {/* Auditor */}
      <Route
        path="/auditor"
        element={
          <RequireRole allowedRole="AUDITOR">
            <Auditor />
          </RequireRole>
        }
      />

      {/* Admin - replace placeholder when Admin dashboard is ready */}
      <Route
        path="/admin"
        element={
          <RequireRole allowedRole="ADMIN">
            <Admin />
          </RequireRole>
        }
      />

      {/* Technician - replace placeholder when Technician dashboard is ready */}
      <Route
        path="/technician"
        element={
          <RequireRole allowedRole="TECHNICIAN">
            <Technician />
          </RequireRole>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
