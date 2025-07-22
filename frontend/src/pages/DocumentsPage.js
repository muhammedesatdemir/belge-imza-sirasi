/**
 * Documents Page Component
 * Belgeler listesi ve yönetim sayfası
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { documentAPI } from '../services/api';
import DocumentDetailModal from '../components/modals/DocumentDetailModal';
import EditDocumentModal from '../components/modals/EditDocumentModal';
import toast from 'react-hot-toast';

const DocumentsPage = () => {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    search: '',
    dateRange: 'all'
  });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingDocument, setEditingDocument] = useState(null);

  // Belgeleri yükle
  useEffect(() => {
    loadDocuments();
  }, [filters]);

  const loadDocuments = async () => {
    try {
      setIsLoading(true);
      const response = await documentAPI.getDocuments({
        status: filters.status !== 'all' ? filters.status : undefined,
        search: filters.search || undefined,
        dateRange: filters.dateRange !== 'all' ? filters.dateRange : undefined
      });
      
      if (response.success) {
        setDocuments(response.data.documents || []);
      } else {
        throw new Error(response.message || 'Belgeler yüklenemedi');
      }
    } catch (error) {
      console.error('Documents load error:', error);
      
      // Mock data fallback
      setDocuments([
        {
          id: 1,
          title: "2024 Bütçe Onay Belgesi",
          description: "Yıllık bütçe planlaması onay belgesi",
          status: "pending",
          createdAt: "2024-01-10T10:00:00Z",
          updatedAt: "2024-01-10T10:00:00Z",
          createdBy: { firstName: "Ahmet", lastName: "Hazırlayan" },
          documentType: "approval",
          priority: "high",
          currentSigners: ["mehmet.imzalayan@kurum.gov.tr"]
        },
        {
          id: 2,
          title: "Personel Atama Talebi - Ahmet Yılmaz",
          description: "Yeni personel atama işlemleri",
          status: "signed",
          createdAt: "2024-01-09T14:30:00Z",
          updatedAt: "2024-01-09T16:45:00Z",
          createdBy: { firstName: "Ayşe", lastName: "İnceleyici" },
          documentType: "personnel",
          priority: "medium",
          currentSigners: []
        },
        {
          id: 3,
          title: "Satın Alma İhalesi Sonuçları",
          description: "Q1 satın alma ihale değerlendirme raporu",
          status: "in_progress",
          createdAt: "2024-01-08T09:15:00Z",
          updatedAt: "2024-01-08T11:20:00Z",
          createdBy: { firstName: "Mehmet", lastName: "İmzalayan" },
          documentType: "procurement",
          priority: "high",
          currentSigners: ["ayse.inceleyici@kurum.gov.tr", "sistem.yoneticisi@kurum.gov.tr"]
        }
      ]);
      
      if (error.code !== 'ECONNREFUSED' && !error.message.includes('ECONNREFUSED')) {
        console.warn('Backend bağlantısı yok, mock belgeler kullanılıyor');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      draft: { label: 'Taslak', color: 'bg-gray-100 text-gray-800' },
      pending: { label: 'İmza Bekliyor', color: 'bg-yellow-100 text-yellow-800' },
      in_progress: { label: 'Süreçte', color: 'bg-blue-100 text-blue-800' },
      signed: { label: 'İmzalandı', color: 'bg-green-100 text-green-800' },
      rejected: { label: 'Reddedildi', color: 'bg-red-100 text-red-800' },
      completed: { label: 'Tamamlandı', color: 'bg-green-100 text-green-800' }
    };
    
    const config = statusConfig[status] || statusConfig.draft;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  const getPriorityBadge = (priority) => {
    const priorityConfig = {
      low: { label: 'Düşük', color: 'bg-gray-100 text-gray-600' },
      medium: { label: 'Orta', color: 'bg-blue-100 text-blue-600' },
      high: { label: 'Yüksek', color: 'bg-red-100 text-red-600' },
      urgent: { label: 'Acil', color: 'bg-red-200 text-red-800' }
    };
    
    const config = priorityConfig[priority] || priorityConfig.medium;
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadDocuments();
  };

  const handleViewDocument = async (documentId) => {
    try {
      const response = await documentAPI.getDocument(documentId);
      
      if (response.success) {
        setSelectedDocument(response.data.document);
        setShowViewModal(true);
      } else {
        toast.error('Belge detayları yüklenemedi');
      }
    } catch (error) {
      console.error('Document view error:', error);
      toast.error('Belge görüntülenirken hata oluştu');
    }
  };

  const handleEditClick = (doc) => {
    setEditingDocument(doc);
    setShowEditModal(true);
  };

  const handleDocumentUpdated = () => {
    setShowEditModal(false);
    loadDocuments();
  };

  const handleDownloadDocument = async (documentId, title) => {
    try {
      const response = await documentAPI.downloadDocument(documentId);
      
      if (response.success) {
        const blob = response.data;
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${title}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        toast.success('Dosya indirme işlemi başlatıldı.');
      } else {
        toast.error('Belge indirilemedi');
      }
    } catch (error) {
      console.error('Document download error:', error);
      toast.error('Belge indirilirken hata oluştu');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Belgeler</h1>
          <p className="text-gray-600 mt-1">
            Tüm belgeleri görüntüleyin ve yönetin
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center"
        >
          <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Yeni Belge
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <form onSubmit={handleSearchSubmit} className="col-span-2">
            <div className="relative">
              <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Belge ara..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </form>

          {/* Status Filter */}
          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Tüm Durumlar</option>
            <option value="draft">Taslak</option>
            <option value="pending">İmza Bekliyor</option>
            <option value="in_progress">Süreçte</option>
            <option value="signed">İmzalandı</option>
            <option value="rejected">Reddedildi</option>
            <option value="completed">Tamamlandı</option>
          </select>

          {/* Date Range Filter */}
          <select
            value={filters.dateRange}
            onChange={(e) => handleFilterChange('dateRange', e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Tüm Tarihler</option>
            <option value="today">Bugün</option>
            <option value="week">Bu Hafta</option>
            <option value="month">Bu Ay</option>
            <option value="quarter">Bu Çeyrek</option>
          </select>
        </div>
      </div>

      {/* Documents List */}
      <div className="bg-white rounded-lg shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Belgeler yükleniyor...</p>
            </div>
          </div>
        ) : documents.length === 0 ? (
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">Belge bulunamadı</h3>
            <p className="mt-1 text-sm text-gray-500">Aradığınız kriterlere uygun belge bulunmuyor.</p>
          </div>
        ) : (
          <div className="overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Belge</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Durum</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Öncelik</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Oluşturan</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tarih</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">İşlemler</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{doc.title}</div>
                      <div className="text-sm text-gray-500">{doc.documentType}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(doc.status)}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{getPriorityBadge(doc.priority)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {doc.createdBy?.firstName || 'Sistem'} {doc.createdBy?.lastName || ''}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {new Date(doc.createdAt).toLocaleDateString('tr-TR')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                      <button onClick={() => handleViewDocument(doc.id)} className="text-blue-600 hover:text-blue-900">Görüntüle</button>
                      <button onClick={() => handleDownloadDocument(doc.id, doc.title)} className="text-green-600 hover:text-green-900">İndir</button>
                      <button onClick={() => handleEditClick(doc)} className="text-gray-600 hover:text-gray-900">Düzenle</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DocumentDetailModal
        document={selectedDocument}
        onClose={() => {
          setShowViewModal(false);
          setSelectedDocument(null);
        }}
      />

      {showEditModal && (
        <EditDocumentModal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          onDocumentUpdated={handleDocumentUpdated}
          document={editingDocument}
        />
      )}
    </div>
  );
};

export default DocumentsPage; 