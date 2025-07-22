/**
 * In-Memory Mock Database with LocalStorage Persistence
 * Backend olmadan frontend geliştirmesi için kalıcı, stateful veri deposu.
 */

// --- KULLANICI VERİLERİ (Değişmez) ---
const MOCK_USERS = {
  'admin@kurum.gov.tr': { id: 1, email: 'admin@kurum.gov.tr', password: 'admin123', firstName: 'Sistem', lastName: 'Yöneticisi', role: 'administrator', department: 'Bilgi İşlem', title: 'Sistem Yöneticisi', phone: '+90 312 123 45 67' },
  'preparer@kurum.gov.tr': { id: 2, email: 'preparer@kurum.gov.tr', password: 'prep123', firstName: 'Ahmet', lastName: 'Hazırlayan', role: 'preparer', department: 'İnsan Kaynakları', title: 'Uzman', phone: '+90 312 123 45 68' },
  'signer@kurum.gov.tr': { id: 3, email: 'signer@kurum.gov.tr', password: 'sign123', firstName: 'Mehmet', lastName: 'İmzalayan', role: 'signer', department: 'Müdürlük', title: 'Müdür', phone: '+90 312 123 45 69' },
  'reviewer@kurum.gov.tr': { id: 4, email: 'reviewer@kurum.gov.tr', password: 'review123', firstName: 'Ayşe', lastName: 'İnceleyici', role: 'reviewer', department: 'Hukuk Müşavirliği', title: 'Hukuk Müşaviri', phone: '+90 312 123 45 70' }
};
let currentUser = MOCK_USERS['admin@kurum.gov.tr']; // Default user

// Varsayılan belgeler için örnek bir PDF içeriği (Base64 formatında)
const defaultPdfDataUrl = 'data:application/pdf;base64,' + btoa(
    '%PDF-1.0\n' +
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
    '2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n' +
    '3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Contents 4 0 R>>endobj\n' +
    '4 0 obj<</Length 55>>stream\n' +
    'BT /F1 12 Tf 100 700 Td (Bu varsayilan bir belge icerigidir.)Tj ET\n' +
    'endstream\nendobj\n' +
    'xref\n0 5\n0000000000 65535 f\n' +
    '0000000010 00000 n\n0000000059 00000 n\n' +
    '0000000112 00000 n\n0000000201 00000 n\n' +
    'trailer<</Size 5/Root 1 0 R>>\n' +
    'startxref\n254\n%%EOF'
);


// --- BELGE VERİLERİ (LocalStorage Destekli) ---
const LOCAL_STORAGE_KEY = 'belge_imza_mock_documents';

const defaultDocuments = [
    { id: 1, title: '2024 Bütçe Onay Belgesi', description: 'Yıllık bütçe planının onaylanması hk.', status: 'pending', priority: 'Yüksek', documentType: 'Onay', createdAt: '2025-01-10T10:00:00Z', createdById: 2, createdBy: { firstName: 'Ahmet', lastName: 'Hazırlayan' }, signFlows: [{ signerId: 3, status: 'pending' }], fileDataUrl: defaultPdfDataUrl },
    { id: 2, title: 'Personel Atama Talebi - Ahmet Yılmaz', description: 'Ahmet Yılmaz\'ın yeni görevine atanması.', status: 'signed', priority: 'Normal', documentType: 'Personel', createdAt: '2025-01-09T14:30:00Z', createdById: 2, createdBy: { firstName: 'Ahmet', lastName: 'Hazırlayan' }, fileDataUrl: defaultPdfDataUrl },
    { id: 3, title: 'Satın Alma İhalesi Sonuçları', description: 'Yeni ofis ekipmanları için yapılan ihalenin sonuçları.', status: 'processing', priority: 'Normal', documentType: 'İhale', createdAt: '2025-01-08T11:00:00Z', createdById: 4, createdBy: { firstName: 'Ayşe', lastName: 'İnceleyici' }, fileDataUrl: defaultPdfDataUrl },
    { id: 4, title: 'Gizlilik Politikası Güncellemesi', description: 'Yeni KVKK düzenlemelerine uyum için politika güncellemesi.', status: 'draft', priority: 'Düşük', documentType: 'Diğer', createdAt: '2025-01-07T16:00:00Z', createdById: 1, createdBy: { firstName: 'Sistem', lastName: 'Yöneticisi' }, fileDataUrl: defaultPdfDataUrl },
    { id: 5, title: 'Q4 2024 Performans Raporu', description: 'Dördüncü çeyrek performans değerlendirme raporu.', status: 'signed', priority: 'Yüksek', documentType: 'Rapor', createdAt: '2024-12-28T09:00:00Z', createdById: 1, createdBy: { firstName: 'Sistem', lastName: 'Yöneticisi' }, fileDataUrl: defaultPdfDataUrl },
    { id: 6, title: 'Yazılım Lisans Sözleşmesi', description: 'Yeni CRM yazılımı için lisans sözleşmesi.', status: 'overdue', priority: 'Acil', documentType: 'Sözleşme', createdAt: '2024-12-15T13:00:00Z', createdById: 4, createdBy: { firstName: 'Ayşe', lastName: 'İnceleyici' }, signFlows: [{ signerId: 3, status: 'pending' }], fileDataUrl: defaultPdfDataUrl },
];

let mockDocuments = [];

// LocalStorage'dan verileri yükle veya varsayılanı kullan
try {
    const savedDocuments = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (savedDocuments && savedDocuments.length > 2) { // Boş array '[]' kontrolü
        mockDocuments = JSON.parse(savedDocuments);
    } else {
        mockDocuments = defaultDocuments;
    }
} catch (error) {
    console.error("Could not load documents from LocalStorage", error);
    mockDocuments = defaultDocuments;
}

const persistDocuments = () => {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(mockDocuments));
  } catch (error) {
    console.error("Could not save documents to LocalStorage", error);
  }
};

let nextDocumentId = mockDocuments.length > 0 ? Math.max(...mockDocuments.map(d => d.id)) + 1 : (defaultDocuments.length + 1);


// --- VERİ YÖNETİM FONKSİYONLARI ---
const mockDb = {
  // --- Users ---
  users: {
    findByEmail: (email) => MOCK_USERS[email],
    getCurrentUser: () => currentUser,
    setCurrentUser: (email) => {
      const user = MOCK_USERS[email];
      if (user) {
        currentUser = user;
        return user;
      }
      return null;
    },
    clearCurrentUser: () => {
      currentUser = null;
    },
  },

  // --- Documents ---
  documents: {
    findAll: (filters = {}) => {
      let filteredDocs = [...mockDocuments];

      // Status filtresi
      if (filters.status && filters.status !== 'all') {
        filteredDocs = filteredDocs.filter(doc => doc.status === filters.status);
      }

      // Search filtresi (başlık ve açıklamada arama)
      if (filters.search) {
        const searchTerm = filters.search.toLowerCase();
        filteredDocs = filteredDocs.filter(doc =>
          doc.title.toLowerCase().includes(searchTerm) ||
          doc.description.toLowerCase().includes(searchTerm)
        );
      }

      // Date range filtresi
      if (filters.dateRange && filters.dateRange !== 'all') {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        filteredDocs = filteredDocs.filter(doc => {
          const docDate = new Date(doc.createdAt);
          switch (filters.dateRange) {
            case 'today':
              return docDate >= today;
            case 'week':
              const oneWeekAgo = new Date(today);
              oneWeekAgo.setDate(today.getDate() - 7);
              return docDate >= oneWeekAgo;
            case 'month':
              const oneMonthAgo = new Date(today);
              oneMonthAgo.setMonth(today.getMonth() - 1);
              return docDate >= oneMonthAgo;
            case 'quarter':
                const threeMonthsAgo = new Date(today);
                threeMonthsAgo.setMonth(today.getMonth() - 3);
                return docDate >= threeMonthsAgo;
            default:
              return true;
          }
        });
      }
      
      return filteredDocs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    updateDocument: (id, updateData) => {
      const docIndex = mockDocuments.findIndex(doc => doc.id === id);
      if (docIndex === -1) {
          return null;
      }
      const updatedDoc = {
          ...mockDocuments[docIndex],
          ...updateData,
          updatedAt: new Date().toISOString()
      };
      mockDocuments[docIndex] = updatedDoc;
      persistDocuments();
      return updatedDoc;
    },
    findById: (id) => mockDocuments.find(doc => doc.id === id),
    create: (docData, file) => {
      const creator = Object.values(MOCK_USERS).find(u => u.id === docData.createdBy) || MOCK_USERS['admin@kurum.gov.tr'];
      const newDoc = {
        ...docData,
        id: nextDocumentId++,
        status: 'draft',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: {
          id: creator.id,
          firstName: creator.firstName,
          lastName: creator.lastName
        },
        version: '1.0',
        fileUrl: file ? `/mock-documents/${file.name}` : null,
        fileDataUrl: docData.fileDataUrl, // Gelen base64 verisini sakla
        signFlows: []
      };
      mockDocuments.push(newDoc);
      persistDocuments(); // Değişikliği LocalStorage'a kaydet
      return newDoc;
    },
    getDashboardStats: () => {
         const total = mockDocuments.length;
         const pending = mockDocuments.filter(d => ['pending', 'processing'].includes(d.status)).length;
         const overdue = mockDocuments.filter(d => d.status === 'overdue').length;

         const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
         const completedToday = mockDocuments.filter(d => 
             d.status === 'signed' && new Date(d.createdAt) > oneDayAgo
         ).length;

         const recentDocuments = [...mockDocuments]
             .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
             .slice(0, 5)
             .map(doc => {
                 const creator = Object.values(MOCK_USERS).find(u => u.id === doc.createdById);
                 return {
                     ...doc,
                     createdBy: {
                         firstName: creator?.firstName || 'Bilinmiyor',
                         lastName: creator?.lastName || ''
                     }
                 };
             });

         return {
             totalDocuments: total,
             pendingSignatures: pending,
             completedToday: completedToday,
             overdueDocuments: overdue,
             recentDocuments: recentDocuments
         };
     },
    getPendingSignatures: (userId) => {
      return mockDocuments.filter(doc => 
        doc.status === 'pending' &&
        doc.signFlows?.some(sf => sf.signerId === userId && sf.status === 'pending')
      );
    },
    updateStatus: (documentId, action) => {
      const docIndex = mockDocuments.findIndex(doc => doc.id === documentId);
      if (docIndex === -1) return null;

      const doc = mockDocuments[docIndex];
      if (action === 'sign') {
        doc.status = 'signed';
      } else if (action === 'reject') {
        doc.status = 'rejected';
      }
      
      // İmza akışındaki ilgili adımı da güncelle (varsayımsal)
      const user = mockDb.users.getCurrentUser();
      if (user && doc.signFlows) {
        const flowStep = doc.signFlows.find(sf => sf.signerId === user.id);
        if (flowStep) {
          flowStep.status = action === 'sign' ? 'signed' : 'rejected';
          flowStep.actionDate = new Date().toISOString();
        }
      }
      
      doc.updatedAt = new Date().toISOString();
      mockDocuments[docIndex] = doc;
      persistDocuments();
      return doc;
    }
  }
};

export default mockDb; 