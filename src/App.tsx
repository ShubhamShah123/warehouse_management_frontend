import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { getSession } from "./services/auth";

import Home from "./pages/Home";
import Login from "./pages/Login";

function RequireAuth({ children }: { children: ReactNode }){
  return getSession() ? children : <Navigate to="/" replace />;
}

// Logged in users -> Home page
function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  return getSession() ? <Navigate to="/home" replace /> : children;
}

function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <RedirectIfLoggedIn>
            <Login />
          </RedirectIfLoggedIn>
        } />
      <Route
        path="/home"
        element={
          <RequireAuth>
            <Home />
          </RequireAuth>
        } />
    </Routes>
  )
}

export default App;