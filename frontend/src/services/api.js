/**
 * API Service
 * Backend API ile iletişim kuran servis fonksiyonları
 */

import mockDb from './mockData'; // Akıllı Mock Veri Deposunu import et

const API_BASE_URL = 'http://localhost:5000/api';

// --- GERÇEK API İSTEĞİ FONKSİYONU ---
const apiRequest = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
    },
  };
  
  const token = localStorage.getItem('authToken');
  if (token && !options.headers?.hasOwnProperty('Authorization')) {
    defaultOptions.headers.Authorization = `Bearer ${token}`;
  }
  
  const finalOptions = { ...defaultOptions, ...options };
  
  if (finalOptions.body instanceof FormData) {
    delete finalOptions.headers['Content-Type']; // Tarayıcının FormData için Content-Type'ı ayarlamasına izin ver
  }

  try {
    const response = await fetch(url, finalOptions);
    
    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`HTTP error! status: ${response.status}`, errorBody);
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    if (options.responseType === 'blob') {
        return { success: true, data: await response.blob() };
    }

    return await response.json();
  } catch (error) {
    console.warn(`Backend erişilemiyor, mock data kullanılıyor (Endpoint: ${endpoint}):`, error.message);
    // Hata durumunda mock veriye düşmek için null döndürerek hatayı tetikle
    throw error;
  }
};


// --- AUTH API (Kimlik Doğrulama) ---
export const authAPI = {
  login: async (email, password) => {
    try {
      return await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    } catch (error) {
      // Mock Login
      const user = mockDb.users.findByEmail(email);
      if (user && user.password === password) {
        const mockToken = `mock-token-${user.id}-${Date.now()}`;
        localStorage.setItem('authToken', mockToken);
        mockDb.users.setCurrentUser(email);
        return { success: true, data: { token: mockToken, user } };
      } else {
        return { success: false, message: 'E-posta veya şifre hatalı' };
      }
    }
  },
  
  logout: async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (error) {
       // Mock Logout
    }
    localStorage.removeItem('authToken');
    mockDb.users.clearCurrentUser();
    return { success: true };
  },

  getProfile: async () => {
    try {
      return await apiRequest('/auth/profile');
    } catch (error) {
        // Mock Profile
        const user = mockDb.users.getCurrentUser();
        if(user) {
            return { success: true, data: { user }};
        }
        return { success: false, message: 'Kullanıcı bulunamadı' };
    }
  },
  // Diğer auth metodları (updateProfile, changePassword, forgotPassword) mock'a bağlanabilir
};


// --- DOCUMENT API (Belge Yönetimi) ---
export const documentAPI = {
  getDocuments: async (filters = {}) => {
    try {
      const query = new URLSearchParams(filters).toString();
      return await apiRequest(`/documents?${query}`);
    } catch (error) {
      // Mock Get Documents
      const documents = mockDb.documents.findAll(filters);
      return { 
        success: true, 
        data: {
          documents: documents,
          pagination: { total: documents.length, pages: 1, page: 1, limit: 10 }
        }
      };
    }
  },

  getDocument: async (id) => {
    try {
        return await apiRequest(`/documents/${id}`);
    } catch (error) {
        // Mock Get Document by ID
        const document = mockDb.documents.findById(parseInt(id));
        if (document) {
            return { success: true, data: { document } };
        }
        return { success: false, message: 'Belge bulunamadı' };
    }
  },

  updateDocument: async (id, documentData) => {
    try {
        return await apiRequest(`/documents/${id}`, {
            method: 'PUT',
            body: JSON.stringify(documentData),
        });
    } catch (error) {
        // Mock Update
        const updatedDocument = mockDb.documents.updateDocument(id, documentData);
        if (updatedDocument) {
            return { success: true, data: { document: updatedDocument } };
        }
        return { success: false, message: 'Belge güncellenemedi (mock)' };
    }
  },

  createDocument: async (documentData, file) => {
    try {
      const formData = new FormData();
      Object.keys(documentData).forEach(key => {
        const value = documentData[key];
        if (Array.isArray(value)) {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, value);
        }
      });
      if (file) {
        formData.append('file', file);
      }
      return await apiRequest('/documents', {
        method: 'POST',
        body: formData,
      });
    } catch (error) {
      // Mock Create Document
      const newDocument = mockDb.documents.create(documentData, file);
      return {
        success: true,
        message: 'Belge başarıyla oluşturuldu (mock)',
        data: { document: newDocument }
      };
    }
  },
  
  getDashboardData: async () => {
    try {
      return await apiRequest('/documents/dashboard');
    } catch (error) {
      // Mock Dashboard Data
      const stats = mockDb.documents.getDashboardStats();
      return { success: true, data: stats };
    }
  },

  getReport: async (period = 'month') => {
    try {
      return await apiRequest(`/documents/reports?period=${period}`);
    } catch (error) {
      // Hata durumunda boş bir rapor objesi döndürerek arayüzün çökmesini engelle
      console.error('Rapor API hatası, boş veri döndürülüyor:', error);
      return { 
        success: false, 
        data: {
          summary: {},
          document_types: [],
          department_stats: [],
        } 
      };
    }
  },

  downloadDocument: async (documentId) => {
    try {
      return await apiRequest(`/documents/${documentId}/download`, { responseType: 'blob' });
    } catch (error) {
        const doc = mockDb.documents.findById(parseInt(documentId));

        // Eğer belge için kaydedilmiş bir dosya içeriği varsa, onu kullan
        if (doc && doc.fileDataUrl) {
            // Base64 Data URL'i Blob'a çevir
            const res = await fetch(doc.fileDataUrl);
            const blob = await res.blob();
            return { success: true, data: blob };
        }

        // Yoksa, varsayılan mock PDF'i oluştur
        const pdfContent = '%PDF-1.0\n' +
                           '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
                           '2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n' +
                           '3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Contents 4 0 R>>endobj\n' +
                           '4 0 obj<</Length 50>>stream\n' +
                           'BT /F1 12 Tf 100 700 Td (Mock Document Content)Tj ET\n' +
                           'endstream\nendobj\n' +
                           'xref\n0 5\n0000000000 65535 f\n' +
                           '0000000010 00000 n\n0000000059 00000 n\n' +
                           '0000000112 00000 n\n0000000196 00000 n\n' +
                           'trailer<</Size 5/Root 1 0 R>>\n' +
                           'startxref\n249\n%%EOF';
        const blob = new Blob([pdfContent], { type: 'application/pdf' });
        return { success: true, data: blob };
    }
  }
};

// --- SIGNFLOW API (İmza Akışı) ---
export const signFlowAPI = {
    getPendingSignatures: async () => {
        try {
            return await apiRequest('/sign-flows/pending');
        } catch (error) {
            // Mock Pending Signatures
            const user = mockDb.users.getCurrentUser();
            const documents = user ? mockDb.documents.getPendingSignatures(user.id) : [];
            return { success: true, data: { documents } };
        }
    },
    signDocument: async (documentId, { action, comment }) => {
        try {
            return await apiRequest(`/sign-flows/${documentId}/sign`, {
                method: 'PUT',
                body: JSON.stringify({ action, comment }),
            });
        } catch (error) {
            // Mock Sign Document
            const result = mockDb.documents.updateStatus(documentId, action);
            if (result) {
                return { success: true, data: { document: result } };
            }
            return { success: false, message: 'İmza işlemi başarısız (mock)' };
        }
    }
}; 