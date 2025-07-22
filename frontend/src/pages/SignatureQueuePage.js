/**
 * Signature Queue Page Component
 * İmza sırası yönetim sayfası
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { signFlowAPI } from '../services/api';
import toast from 'react-hot-toast';

const SignatureQueuePage = () => {
  const { user } = useAuth();
  const [pendingDocuments, setPendingDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSignModal, setShowSignModal] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [signAction, setSignAction] = useState({ type: '', comment: '' });

  // İmza bekleyen belgeleri yükle
  useEffect(() => {
    loadPendingDocuments();
  }, []);

  const loadPendingDocuments = async () => {
    try {
      setIsLoading(true);
      const response = await signFlowAPI.getPendingSignatures();
      
      if (response.success) {
        setPendingDocuments(response.data.documents || []);
      } else {
        throw new Error(response.message || 'İmza bekleyen belgeler yüklenemedi');
      }
    } catch (error) {
      console.error('Pending documents load error:', error);
      // Backend yoksa hata mesajı gösterme, sadece konsola yazdır
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignAction = async (action) => {
    try {
      const response = await signFlowAPI.signDocument(selectedDocument.id, {
        action: action.type,
        comment: action.comment || undefined
      });
      
      if (response.success) {
        toast.success(
          action.type === 'sign' ? 'Belge başarıyla imzalandı' : 
          action.type === 'reject' ? 'Belge reddedildi' : 'İşlem tamamlandı'
        );
        
        // Liste güncelle
        loadPendingDocuments();
        setShowSignModal(false);
        setSelectedDocument(null);
        setSignAction({ type: '', comment: '' });
      } else {
        throw new Error(response.message || 'İmza işlemi başarısız');
      }
    } catch (error) {
      console.error('Sign action error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'İmza işlemi başarısız';
      toast.error(errorMessage);
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent': return 'text-red-600 bg-red-50 border-red-200';
      case 'high': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'medium': return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'low': return 'text-gray-600 bg-gray-50 border-gray-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getDeadlineColor = (deadline) => {
    const now = new Date();
    const deadlineDate = new Date(deadline);
    const timeDiff = deadlineDate - now;
    const daysDiff = timeDiff / (1000 * 60 * 60 * 24);

    if (daysDiff < 0) return 'text-red-600'; // Geçmiş
    if (daysDiff < 1) return 'text-orange-600'; // 1 gün kaldı
    if (daysDiff < 3) return 'text-yellow-600'; // 3 gün kaldı
    return 'text-green-600'; // Normal
  };

  const formatDeadline = (deadline) => {
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const timeDiff = deadlineDate - now;
    const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));

    if (daysDiff < 0) return `${Math.abs(daysDiff)} gün geçmiş`;
    if (daysDiff === 0) return 'Bugün';
    if (daysDiff === 1) return 'Yarın';
    return `${daysDiff} gün kaldı`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">İmza Sırası</h1>
          <p className="text-gray-600 mt-1">
            İmzanızı bekleyen belgeler ({pendingDocuments.length})
          </p>
        </div>
        <div className="text-sm text-gray-500">
          Son güncelleme: {new Date().toLocaleTimeString('tr-TR')}
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <svg className="h-5 w-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-red-600">Acil</p>
              <p className="text-lg font-semibold text-red-900">
                {pendingDocuments.filter(doc => doc.priority === 'urgent').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <svg className="h-5 w-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-orange-600">Yüksek</p>
              <p className="text-lg font-semibold text-orange-900">
                {pendingDocuments.filter(doc => doc.priority === 'high').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <svg className="h-5 w-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-yellow-600">Süresi Dolacak</p>
              <p className="text-lg font-semibold text-yellow-900">
                {pendingDocuments.filter(doc => {
                  const deadlineDate = new Date(doc.deadline);
                  const now = new Date();
                  const daysDiff = (deadlineDate - now) / (1000 * 60 * 60 * 24);
                  return daysDiff <= 2 && daysDiff > 0;
                }).length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-blue-600">Toplam</p>
              <p className="text-lg font-semibold text-blue-900">{pendingDocuments.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Documents List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">İmza bekleyen belgeler yükleniyor...</p>
            </div>
          </div>
        ) : pendingDocuments.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">Tebrikler!</h3>
            <p className="mt-1 text-sm text-gray-500">İmzanızı bekleyen belge bulunmuyor.</p>
          </div>
        ) : (
          pendingDocuments.map((doc) => (
            <div key={doc.id} className={`bg-white rounded-lg shadow-sm border-l-4 ${getPriorityColor(doc.priority)}`}>
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-medium text-gray-900">{doc.title}</h3>
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${getPriorityColor(doc.priority)}`}>
                        {doc.priority === 'urgent' ? 'Acil' : 
                         doc.priority === 'high' ? 'Yüksek' :
                         doc.priority === 'medium' ? 'Orta' : 'Düşük'}
                      </span>
                    </div>
                    
                    <p className="text-gray-600 mb-4">{doc.description}</p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Oluşturan:</span>
                        <span className="ml-1 font-medium">
                          {doc.createdBy.firstName} {doc.createdBy.lastName}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">İmza Sırası:</span>
                        <span className="ml-1 font-medium">
                          {doc.currentStep}/{doc.totalSteps} (Sıra: {doc.myOrder})
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">Son Tarih:</span>
                        <span className={`ml-1 font-medium ${getDeadlineColor(doc.deadline)}`}>
                          {formatDeadline(doc.deadline)}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex flex-col space-y-2 ml-6">
                    <button
                      onClick={() => window.open(doc.fileUrl, '_blank')}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center"
                    >
                      <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      Görüntüle
                    </button>
                    
                    <button
                      onClick={() => {
                        setSelectedDocument(doc);
                        setSignAction({ type: 'sign', comment: '' });
                        setShowSignModal(true);
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center"
                    >
                      <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      İmzala
                    </button>
                    
                    <button
                      onClick={() => {
                        setSelectedDocument(doc);
                        setSignAction({ type: 'reject', comment: '' });
                        setShowSignModal(true);
                      }}
                      className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center"
                    >
                      <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Reddet
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Sign Modal */}
      {showSignModal && selectedDocument && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">
                {signAction.type === 'sign' ? 'Belgeyi İmzala' : 'Belgeyi Reddet'}
              </h3>
            </div>
            
            <div className="p-6">
              <div className="mb-4">
                <h4 className="font-medium text-gray-900">{selectedDocument.title}</h4>
                <p className="text-sm text-gray-600">{selectedDocument.description}</p>
              </div>
              
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {signAction.type === 'sign' ? 'Onay Notu (İsteğe bağlı)' : 'Red Nedeni'}
                </label>
                <textarea
                  value={signAction.comment}
                  onChange={(e) => setSignAction(prev => ({ ...prev, comment: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder={
                    signAction.type === 'sign' 
                      ? 'Onay notunuzu buraya yazabilirsiniz...' 
                      : 'Red nedeninizi açıklayın...'
                  }
                />
              </div>
              
              <div className="flex space-x-3">
                <button
                  onClick={() => {
                    setShowSignModal(false);
                    setSelectedDocument(null);
                    setSignAction({ type: '', comment: '' });
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-medium"
                >
                  İptal
                </button>
                <button
                  onClick={() => handleSignAction(signAction)}
                  className={`flex-1 px-4 py-2 rounded-lg text-white font-medium ${
                    signAction.type === 'sign' 
                      ? 'bg-green-600 hover:bg-green-700' 
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {signAction.type === 'sign' ? 'İmzala' : 'Reddet'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SignatureQueuePage; 