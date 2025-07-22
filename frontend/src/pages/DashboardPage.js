/**
 * Dashboard Page Component
 * Ana dashboard sayfası
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { documentAPI } from '../services/api';
import CreateDocumentModal from '../components/modals/CreateDocumentModal';
import DocumentDetailModal from '../components/modals/DocumentDetailModal';
import StatCard from '../components/StatCard';
import toast from 'react-hot-toast';

// Tarih formatlama yardımcısı
const formatDate = (dateString) => {
  if (!dateString) return 'Tarih Yok';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    return 'Geçersiz Tarih';
  }
  return date.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

// Belge durumları için renk ve etiketler
const statusColors = {
  pending: 'bg-yellow-100 text-yellow-800',
  signed: 'bg-green-100 text-green-800',
  processing: 'bg-blue-100 text-blue-800',
  draft: 'bg-gray-200 text-gray-800',
  overdue: 'bg-red-100 text-red-800',
  rejected: 'bg-red-200 text-red-900',
  default: 'bg-gray-100 text-gray-800',
};

const statusLabels = {
  pending: 'İmza Bekliyor',
  signed: 'İmzalandı',
  processing: 'Süreçte',
  draft: 'Taslak',
  overdue: 'Gecikmiş',
  rejected: 'Reddedildi',
};

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);

  // Dashboard verilerini yükle
  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      // documentAPI.getDashboardData() zaten hem istatistikleri hem de son belgeleri içeriyor
      const response = await documentAPI.getDashboardData();
      if (response.success) {
        setDashboardData(response.data);
      } else {
        toast.error('Dashboard verileri yüklenemedi.');
      }
    } catch (error) {
      console.error('Dashboard data fetch error:', error);
      toast.error('Dashboard verileri yüklenirken bir hata oluştu.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Mock data fallback
  const stats = dashboardData?.stats || {
    totalDocuments: 156,
    pendingSignatures: 12,
    completedToday: 8,
    overdue: 3
  };

  const recentDocuments = dashboardData?.recentDocuments || [
    {
      id: 1,
      title: "2024 Bütçe Onay Belgesi",
      status: "pending",
      createdDate: "2024-01-10",
      type: "Onay"
    },
    {
      id: 2,
      title: "Personel Atama Talebi - Ahmet Yılmaz",
      status: "signed",
      createdDate: "2024-01-09",
      type: "Personel"
    },
    {
      id: 3,
      title: "Satın Alma İhalesi Sonuçları",
      status: "in_progress",
      createdDate: "2024-01-08",
      type: "İhale"
    },
    {
      id: 4,
      title: "Proje Değerlendirme Raporu",
      status: "draft",
      createdDate: "2024-01-07",
      type: "Rapor"
    }
  ];

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: { label: 'İmza Bekliyor', color: 'bg-yellow-100 text-yellow-800' },
      signed: { label: 'İmzalandı', color: 'bg-green-100 text-green-800' },
      in_progress: { label: 'Süreçte', color: 'bg-blue-100 text-blue-800' },
      draft: { label: 'Taslak', color: 'bg-gray-100 text-gray-800' }
    };
    
    const config = statusConfig[status] || statusConfig.draft;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  // Navigation handlers
  const handleViewAllDocuments = () => {
    navigate('/documents');
  };

  const handleNewDocument = () => {
    setShowCreateModal(true);
  };

  const handlePendingSignatures = () => {
    navigate('/signature-queue');
  };

  const handleReports = () => {
    navigate('/reports');
  };

  const handleDocumentCreated = (newDocument) => {
    // Refresh dashboard data or add to recent documents
    loadDashboardData();
    toast.success('Belge başarıyla oluşturuldu!');
  };

  const handleDocumentClick = (documentId) => {
    const document = dashboardData?.recentDocuments?.find(doc => doc.id === documentId);
    if (document) {
      setSelectedDocument(document);
      setShowDetailModal(true);
    } else {
      toast.error('Belge detayı bulunamadı.');
      console.error(`Document with id ${documentId} not found in recent documents.`);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Günaydın';
    if (hour < 18) return 'İyi öğleden sonra';
    return 'İyi akşamlar';
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Dashboard verileri yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {getGreeting()}, {user?.firstName || 'Kullanıcı'}! 👋
            </h1>
            <p className="text-gray-600 mt-1">
              Bugün {stats.pendingSignatures} belge imzanızı bekliyor.
            </p>
          </div>
          <div className="hidden md:block">
            <div className="text-right">
              <p className="text-sm text-gray-500">
                {new Date().toLocaleDateString('tr-TR', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Toplam Belge" 
          value={dashboardData?.totalDocuments ?? 0}
          icon={<svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>}
          color="blue" 
        />
        <StatCard 
          title="İmza Bekleyen" 
          value={dashboardData?.pendingSignatures ?? 0}
          icon={<svg className="h-6 w-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>}
          color="yellow"
        />
        <StatCard 
          title="Bugün Tamamlanan" 
          value={dashboardData?.completedToday ?? 0}
          icon={<svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>}
          color="green"
        />
        <StatCard 
          title="Geciken" 
          value={dashboardData?.overdueDocuments ?? 0}
          icon={<svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>}
          color="red"
        />
      </div>

      {/* Recent Documents and Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Documents */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm">
            <div className="p-6 border-b flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">Son Belgeler</h3>
              <button onClick={handleViewAllDocuments} className="text-sm font-medium text-blue-600 hover:text-blue-800">
                Tümünü Gör
              </button>
            </div>
            <div className="divide-y divide-gray-200">
              {(dashboardData?.recentDocuments || []).map((doc) => (
                <div key={doc.id} onClick={() => handleDocumentClick(doc.id)} className="p-4 hover:bg-gray-50 cursor-pointer">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-gray-800">{doc.title}</p>
                      <p className="text-sm text-gray-500">
                        {doc.createdBy.firstName} {doc.createdBy.lastName} tarafından oluşturuldu - {formatDate(doc.createdAt)}
                      </p>
                    </div>
                    {getStatusBadge(doc.status)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Hızlı İşlemler</h3>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                <button 
                  onClick={handleNewDocument}
                  className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 transition-colors"
                >
                  <div className="p-2 bg-blue-100 rounded-lg mr-3">
                    <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Yeni Belge</p>
                    <p className="text-xs text-gray-500">Belge oluştur ve imza sürecini başlat</p>
                  </div>
                </button>

                <button 
                  onClick={handlePendingSignatures}
                  className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-yellow-50 hover:border-yellow-300 transition-colors"
                >
                  <div className="p-2 bg-yellow-100 rounded-lg mr-3">
                    <svg className="h-5 w-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">İmza Bekleyenler</p>
                    <p className="text-xs text-gray-500">İmzalanması gereken belgeleri gör</p>
                  </div>
                </button>

                <button 
                  onClick={handleReports}
                  className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-colors"
                >
                  <div className="p-2 bg-green-100 rounded-lg mr-3">
                    <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Raporlar</p>
                    <p className="text-xs text-gray-500">İstatistikler ve analiz raporları</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <CreateDocumentModal 
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onDocumentCreated={handleDocumentCreated}
      />

      <DocumentDetailModal
        document={selectedDocument}
        onClose={() => {
          setShowDetailModal(false);
          setSelectedDocument(null);
        }}
      />
    </div>
  );
};

export default DashboardPage; 