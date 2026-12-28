import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import ProjectsPage from './pages/ProjectsPage';

import NotFoundPage from './pages/NotFoundPage';
import ProtectedRoute from './components/ProtectedRoute';

const WorkspacePage = lazy(() => import('./pages/WorkspacePage'));

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 1. Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* 2. Login / Register Page (Google OAuth only) */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<LoginPage />} />

        {/* 3. Projects Page (Protected: if logged in go here, if not redirect to login) */}
        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <ProjectsPage />
            </ProtectedRoute>
          }
        />

        {/* Workspace IDE for active sandbox */}
        <Route
          path="/workspace/:sandboxId"
          element={
            <ProtectedRoute>
              <Suspense fallback={<main className="session-screen" role="status">Opening workspace…</main>}><WorkspacePage /></Suspense>
            </ProtectedRoute>
          }
        />

        {/* 404 & Fallback */}
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
