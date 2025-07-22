import React from 'react';

const DocumentDetailModal = ({ document, onClose }) => {
  if (!document) return null;

  const formatDate = (dateString) => new Date(dateString).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b flex justify-between items-start">
          <h2 className="text-xl font-bold text-gray-800">{document.title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-6 space-y-4">
          <p><strong className="font-medium text-gray-600">Açıklama:</strong> {document.description || 'Açıklama yok.'}</p>
          <p><strong className="font-medium text-gray-600">Durum:</strong> {document.status}</p>
          <p><strong className="font-medium text-gray-600">Oluşturan:</strong> {`${document.createdBy?.firstName || ''} ${document.createdBy?.lastName || ''}`}</p>
          <p><strong className="font-medium text-gray-600">Oluşturma Tarihi:</strong> {formatDate(document.createdAt)}</p>
        </div>
        <div className="p-6 bg-gray-50 border-t flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentDetailModal; 