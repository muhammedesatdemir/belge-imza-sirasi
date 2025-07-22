/**
 * App Layout Component
 * Ana uygulama layout bileşeni
 */

import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Link } from 'react-router-dom';

const AppLayout = ({ children }) => {
  const { isAuthenticated, user } = useAuth();

  // Giriş yapılmamışsa basit layout
  if (!isAuthenticated) {
    return children;
  }

  // Authenticated layout
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center">
              <Link to="/dashboard" className="flex items-center space-x-2">
                <img src="/document-icon.svg" alt="Logo" className="h-8 w-8" />
                <h1 className="text-xl font-bold text-white">Belge İmza Sistemi</h1>
              </Link>
            </div>

            {/* User Info */}
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-700">
                Hoşgeldiniz, {user?.firstName} {user?.lastName}
              </span>
              <span className="badge badge-primary">
                {user?.role}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            <a
              href="/dashboard"
              className="py-3 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              📊 Dashboard
            </a>
            <a
              href="/documents"
              className="py-3 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              📄 Belgeler
            </a>
            <a
              href="/signature-queue"
              className="py-3 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              ✍️ İmza Sırası
            </a>
            <a
              href="/profile"
              className="py-3 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              👤 Profil
            </a>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="text-center text-sm text-gray-500">
            © 2024 Belge İmza Yönetim Sistemi. Tüm hakları saklıdır.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default AppLayout; 