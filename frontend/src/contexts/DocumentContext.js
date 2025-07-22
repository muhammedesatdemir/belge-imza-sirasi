/**
 * Document Context
 * Belge yönetimi ve imza süreçleri için global state
 */

import React, { createContext, useContext, useReducer } from 'react';
import toast from 'react-hot-toast';
import { documentAPI } from '../services/api';

// Initial State
const initialState = {
  documents: [],
  currentDocument: null,
  signFlows: [],
  dashboardData: null,
  pendingSignatures: [],
  isLoading: false,
  filters: {
    status: '',
    priority: '',
    assignedToMe: false,
    searchTerm: ''
  },
  pagination: {
    page: 1,
    limit: 20,
    totalPages: 0,
    totalItems: 0
  }
};

// Action Types
const DOCUMENT_ACTIONS = {
  SET_LOADING: 'SET_LOADING',
  SET_DOCUMENTS: 'SET_DOCUMENTS',
  SET_CURRENT_DOCUMENT: 'SET_CURRENT_DOCUMENT',
  ADD_DOCUMENT: 'ADD_DOCUMENT',
  UPDATE_DOCUMENT: 'UPDATE_DOCUMENT',
  REMOVE_DOCUMENT: 'REMOVE_DOCUMENT',
  SET_SIGN_FLOWS: 'SET_SIGN_FLOWS',
  UPDATE_SIGN_FLOW: 'UPDATE_SIGN_FLOW',
  SET_DASHBOARD_DATA: 'SET_DASHBOARD_DATA',
  SET_PENDING_SIGNATURES: 'SET_PENDING_SIGNATURES',
  SET_FILTERS: 'SET_FILTERS',
  SET_PAGINATION: 'SET_PAGINATION',
  CLEAR_CURRENT_DOCUMENT: 'CLEAR_CURRENT_DOCUMENT'
};

// Reducer Function
const documentReducer = (state, action) => {
  switch (action.type) {
    case DOCUMENT_ACTIONS.SET_LOADING:
      return {
        ...state,
        isLoading: action.payload
      };
    
    case DOCUMENT_ACTIONS.SET_DOCUMENTS:
      return {
        ...state,
        documents: action.payload.documents,
        pagination: action.payload.pagination || state.pagination,
        isLoading: false
      };
    
    case DOCUMENT_ACTIONS.SET_CURRENT_DOCUMENT:
      return {
        ...state,
        currentDocument: action.payload,
        isLoading: false
      };
    
    case DOCUMENT_ACTIONS.ADD_DOCUMENT:
      return {
        ...state,
        documents: [action.payload, ...state.documents]
      };
    
    case DOCUMENT_ACTIONS.UPDATE_DOCUMENT:
      return {
        ...state,
        documents: state.documents.map(doc =>
          doc.id === action.payload.id ? { ...doc, ...action.payload } : doc
        ),
        currentDocument: state.currentDocument?.id === action.payload.id
          ? { ...state.currentDocument, ...action.payload }
          : state.currentDocument
      };
    
    case DOCUMENT_ACTIONS.REMOVE_DOCUMENT:
      return {
        ...state,
        documents: state.documents.filter(doc => doc.id !== action.payload),
        currentDocument: state.currentDocument?.id === action.payload
          ? null
          : state.currentDocument
      };
    
    case DOCUMENT_ACTIONS.SET_SIGN_FLOWS:
      return {
        ...state,
        signFlows: action.payload
      };
    
    case DOCUMENT_ACTIONS.UPDATE_SIGN_FLOW:
      return {
        ...state,
        signFlows: state.signFlows.map(flow =>
          flow.id === action.payload.id ? { ...flow, ...action.payload } : flow
        )
      };
    
    case DOCUMENT_ACTIONS.SET_DASHBOARD_DATA:
      return {
        ...state,
        dashboardData: action.payload
      };
    
    case DOCUMENT_ACTIONS.SET_PENDING_SIGNATURES:
      return {
        ...state,
        pendingSignatures: action.payload
      };
    
    case DOCUMENT_ACTIONS.SET_FILTERS:
      return {
        ...state,
        filters: { ...state.filters, ...action.payload }
      };
    
    case DOCUMENT_ACTIONS.SET_PAGINATION:
      return {
        ...state,
        pagination: { ...state.pagination, ...action.payload }
      };
    
    case DOCUMENT_ACTIONS.CLEAR_CURRENT_DOCUMENT:
      return {
        ...state,
        currentDocument: null,
        signFlows: []
      };
    
    default:
      return state;
  }
};

// Context Creation
const DocumentContext = createContext();

// Custom Hook
export const useDocument = () => {
  const context = useContext(DocumentContext);
  if (!context) {
    throw new Error('useDocument must be used within a DocumentProvider');
  }
  return context;
};

// Provider Component
export const DocumentProvider = ({ children }) => {
  const [state, dispatch] = useReducer(documentReducer, initialState);

  // Fetch Documents
  const fetchDocuments = async (options = {}) => {
    try {
      dispatch({ type: DOCUMENT_ACTIONS.SET_LOADING, payload: true });

      const queryParams = {
        page: state.pagination.page,
        limit: state.pagination.limit,
        ...state.filters,
        ...options
      };

      const response = await documentAPI.getDocuments(queryParams);

      if (response.success) {
        dispatch({
          type: DOCUMENT_ACTIONS.SET_DOCUMENTS,
          payload: response.data
        });
        return { success: true };
      } else {
        throw new Error(response.message || 'Belgeler yüklenemedi');
      }
    } catch (error) {
      console.error('Fetch documents error:', error);
      dispatch({ type: DOCUMENT_ACTIONS.SET_LOADING, payload: false });
      
      const errorMessage = error.response?.data?.message || error.message || 'Belgeler yüklenemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Fetch Document by ID
  const fetchDocument = async (documentId) => {
    try {
      dispatch({ type: DOCUMENT_ACTIONS.SET_LOADING, payload: true });

      const response = await documentAPI.getDocument(documentId);

      if (response.success) {
        dispatch({
          type: DOCUMENT_ACTIONS.SET_CURRENT_DOCUMENT,
          payload: response.data.document
        });
        return { success: true, document: response.data.document };
      } else {
        throw new Error(response.message || 'Belge bulunamadı');
      }
    } catch (error) {
      console.error('Fetch document error:', error);
      dispatch({ type: DOCUMENT_ACTIONS.SET_LOADING, payload: false });
      
      const errorMessage = error.response?.data?.message || error.message || 'Belge yüklenemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Create Document
  const createDocument = async (documentData, file) => {
    try {
      const formData = new FormData();
      
      // Add file
      if (file) {
        formData.append('document', file);
      }
      
      // Add other data
      Object.keys(documentData).forEach(key => {
        if (documentData[key] !== null && documentData[key] !== undefined) {
          formData.append(key, documentData[key]);
        }
      });

      const response = await documentAPI.createDocument(formData);

      if (response.success) {
        dispatch({
          type: DOCUMENT_ACTIONS.ADD_DOCUMENT,
          payload: response.data.document
        });
        
        toast.success('Belge başarıyla oluşturuldu');
        return { success: true, document: response.data.document };
      } else {
        throw new Error(response.message || 'Belge oluşturulamadı');
      }
    } catch (error) {
      console.error('Create document error:', error);
      
      const errorMessage = error.response?.data?.message || error.message || 'Belge oluşturulamadı';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Update Document
  const updateDocument = async (documentId, updateData) => {
    try {
      const response = await documentAPI.updateDocument(documentId, updateData);

      if (response.success) {
        dispatch({
          type: DOCUMENT_ACTIONS.UPDATE_DOCUMENT,
          payload: response.data.document
        });
        
        toast.success('Belge başarıyla güncellendi');
        return { success: true, document: response.data.document };
      } else {
        throw new Error(response.message || 'Belge güncellenemedi');
      }
    } catch (error) {
      console.error('Update document error:', error);
      
      const errorMessage = error.response?.data?.message || error.message || 'Belge güncellenemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Delete Document
  const deleteDocument = async (documentId) => {
    try {
      const response = await documentAPI.deleteDocument(documentId);

      if (response.success) {
        dispatch({
          type: DOCUMENT_ACTIONS.REMOVE_DOCUMENT,
          payload: documentId
        });
        
        toast.success('Belge başarıyla silindi');
        return { success: true };
      } else {
        throw new Error(response.message || 'Belge silinemedi');
      }
    } catch (error) {
      console.error('Delete document error:', error);
      
      const errorMessage = error.response?.data?.message || error.message || 'Belge silinemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Fetch Sign Flows
  const fetchSignFlows = async (documentId) => {
    try {
      // Mock sign flows for now
      const mockSignFlows = [
        {
          id: 1,
          documentId: documentId,
          userId: 2,
          order: 1,
          status: 'signed',
          signedAt: '2024-01-10T10:00:00Z',
          user: { firstName: 'Ahmet', lastName: 'Hazırlayan' }
        },
        {
          id: 2,
          documentId: documentId,
          userId: 3,
          order: 2,
          status: 'pending',
          signedAt: null,
          user: { firstName: 'Mehmet', lastName: 'İmzalayan' }
        }
      ];

      dispatch({
        type: DOCUMENT_ACTIONS.SET_SIGN_FLOWS,
        payload: mockSignFlows
      });
      
      return { success: true, signFlows: mockSignFlows };
    } catch (error) {
      console.error('Fetch sign flows error:', error);
      
      const errorMessage = 'İmza sırası yüklenemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Create Sign Flow
  const createSignFlow = async (documentId, signers) => {
    try {
      // Mock create sign flow
      const mockSignFlows = signers.map((signer, index) => ({
        id: index + 1,
        documentId: documentId,
        userId: signer.userId,
        order: index + 1,
        status: index === 0 ? 'pending' : 'waiting',
        signedAt: null,
        user: signer
      }));

      const mockDocument = {
        id: documentId,
        status: 'in_progress'
      };

      // Update document status
      dispatch({
        type: DOCUMENT_ACTIONS.UPDATE_DOCUMENT,
        payload: mockDocument
      });
      
      // Set sign flows
      dispatch({
        type: DOCUMENT_ACTIONS.SET_SIGN_FLOWS,
        payload: mockSignFlows
      });
      
      toast.success('İmza sırası başarıyla oluşturuldu');
      return { success: true, data: { document: mockDocument, signFlows: mockSignFlows } };
    } catch (error) {
      console.error('Create sign flow error:', error);
      
      const errorMessage = 'İmza sırası oluşturulamadı';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Process Sign Flow
  const processSignFlow = async (signFlowId, action, data = {}) => {
    try {
      // Mock process sign flow
      const mockSignFlow = {
        id: signFlowId,
        status: action === 'sign' ? 'signed' : 'rejected',
        signedAt: action === 'sign' ? new Date().toISOString() : null,
        rejectionReason: action === 'reject' ? data.reason : null
      };

      const mockDocument = {
        id: data.documentId || 1,
        status: action === 'sign' ? 'completed' : 'rejected',
        lastAction: action
      };

      // Update sign flow
      dispatch({
        type: DOCUMENT_ACTIONS.UPDATE_SIGN_FLOW,
        payload: mockSignFlow
      });
      
      // Update document
      dispatch({
        type: DOCUMENT_ACTIONS.UPDATE_DOCUMENT,
        payload: mockDocument
      });
      
      const message = action === 'sign' 
        ? 'Belge başarıyla imzalandı' 
        : 'Belge reddedildi';
      
      toast.success(message);
      return { success: true, data: { signFlow: mockSignFlow, document: mockDocument } };
    } catch (error) {
      console.error('Process sign flow error:', error);
      
      const errorMessage = 'İşlem gerçekleştirilemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Fetch Dashboard Data
  const fetchDashboardData = async () => {
    try {
      const response = await documentAPI.getDashboardData();

      if (response.success) {
        dispatch({
          type: DOCUMENT_ACTIONS.SET_DASHBOARD_DATA,
          payload: response.data
        });
        return { success: true };
      } else {
        throw new Error(response.message || 'Dashboard verileri yüklenemedi');
      }
    } catch (error) {
      console.error('Fetch dashboard data error:', error);
      return { success: false, error: error.message };
    }
  };

  // Fetch Pending Signatures
  const fetchPendingSignatures = async () => {
    try {
      const response = await documentAPI.getPendingSignatures();

      if (response.success) {
        dispatch({
          type: DOCUMENT_ACTIONS.SET_PENDING_SIGNATURES,
          payload: response.data.signFlows || response.data
        });
        return { success: true };
      } else {
        throw new Error(response.message || 'Bekleyen imzalar yüklenemedi');
      }
    } catch (error) {
      console.error('Fetch pending signatures error:', error);
      return { success: false, error: error.message };
    }
  };

  // Update Filters
  const updateFilters = (newFilters) => {
    dispatch({
      type: DOCUMENT_ACTIONS.SET_FILTERS,
      payload: newFilters
    });
  };

  // Update Pagination
  const updatePagination = (newPagination) => {
    dispatch({
      type: DOCUMENT_ACTIONS.SET_PAGINATION,
      payload: newPagination
    });
  };

  // Clear Current Document
  const clearCurrentDocument = () => {
    dispatch({ type: DOCUMENT_ACTIONS.CLEAR_CURRENT_DOCUMENT });
  };

  // Download Document
  const downloadDocument = async (documentId, filename) => {
    try {
      const response = await documentAPI.downloadDocument(documentId);
      
      // Create blob and download
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || 'document.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success('Belge indirildi');
      return { success: true };
    } catch (error) {
      console.error('Download document error:', error);
      
      const errorMessage = error.response?.data?.message || error.message || 'Belge indirilemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Context Value
  const value = {
    // State
    ...state,
    
    // Document Actions
    fetchDocuments,
    fetchDocument,
    createDocument,
    updateDocument,
    deleteDocument,
    clearCurrentDocument,
    downloadDocument,
    
    // Sign Flow Actions
    fetchSignFlows,
    createSignFlow,
    processSignFlow,
    
    // Dashboard Actions
    fetchDashboardData,
    fetchPendingSignatures,
    
    // Utility Actions
    updateFilters,
    updatePagination
  };

  return (
    <DocumentContext.Provider value={value}>
      {children}
    </DocumentContext.Provider>
  );
}; 