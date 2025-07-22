/**
 * Application Routes
 * Ana uygulama rotaları ve yönlendirme mantığı
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

// Pages
import LoginPage from '../pages/LoginPage';
import DashboardPage from '../pages/DashboardPage';

// Temporary components for other pages
const Documents = () => <div className="p-6"><h1 className="text-2xl font-bold">Belgeler</h1></div>;
const SignatureQueue = () => <div className="p-6"><h1 className="text-2xl font-bold">İmza Sırası</h1></div>;
const Profile = () => <div className="p-6"><h1 className="text-2xl font-bold">Profil</h1></div>;

// Protected Route Component
const ProtectedRoute = ({ children, requiredRoles = [] }) => {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner spinner-lg"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRoles.length > 0 && !hasPermission(requiredRoles)) {
    return (
      <div className="p-6">
        <div className="alert alert-danger">
          Bu sayfaya erişim yetkiniz bulunmamaktadır.
        </div>
      </div>
    );
  }

  return children;
};

// Public Route Component (sadece giriş yapmamış kullanıcılar)
const PublicRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner spinner-lg"></div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Routes */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />

      {/* Protected Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/documents"
        element={
          <ProtectedRoute>
            <Documents />
          </ProtectedRoute>
        }
      />

      <Route
        path="/signature-queue"
        element={
          <ProtectedRoute>
            <SignatureQueue />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />

      {/* Default Route */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* 404 Route */}
      <Route
        path="*"
        element={
          <div className="p-6">
            <div className="text-center">
              <h1 className="text-4xl font-bold text-gray-900 mb-4">404</h1>
              <p className="text-gray-600 mb-4">Sayfa bulunamadı</p>
              <button
                onClick={() => window.history.back()}
                className="btn btn-primary"
              >
                Geri Dön
              </button>
            </div>
          </div>
        }
      />
    </Routes>
  );
};

export default AppRoutes; 