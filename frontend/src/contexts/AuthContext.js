/**
 * Authentication Context
 * Kullanıcı kimlik doğrulama ve session yönetimi
 */

import React, { createContext, useContext, useReducer, useEffect } from 'react';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';
import { getToken, setToken, removeToken } from '../utils/auth';

// Initial State
const initialState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  token: null
};

// Action Types
const AUTH_ACTIONS = {
  LOGIN_START: 'LOGIN_START',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILURE: 'LOGIN_FAILURE',
  LOGOUT: 'LOGOUT',
  UPDATE_PROFILE: 'UPDATE_PROFILE',
  SET_LOADING: 'SET_LOADING'
};

// Reducer Function
const authReducer = (state, action) => {
  switch (action.type) {
    case AUTH_ACTIONS.LOGIN_START:
      return {
        ...state,
        isLoading: true
      };
    
    case AUTH_ACTIONS.LOGIN_SUCCESS:
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false
      };
    
    case AUTH_ACTIONS.LOGIN_FAILURE:
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false
      };
    
    case AUTH_ACTIONS.LOGOUT:
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false
      };
    
    case AUTH_ACTIONS.UPDATE_PROFILE:
      return {
        ...state,
        user: {
          ...state.user,
          ...action.payload
        }
      };
    
    case AUTH_ACTIONS.SET_LOADING:
      return {
        ...state,
        isLoading: action.payload
      };
    
    default:
      return state;
  }
};

// Context Creation
const AuthContext = createContext();

// Custom Hook
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Provider Component
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  useEffect(() => {
    const verifyUserToken = async () => {
      const token = getToken();
      if (token) {
        try {
          const response = await authAPI.getProfile();
          if (response.success) {
            dispatch({
              type: AUTH_ACTIONS.LOGIN_SUCCESS,
              payload: { token, user: response.data.user }
            });
          } else {
            // Token invalid or expired
            if (response.status === 401 || response.status === 403) {
              removeToken();
              dispatch({ type: AUTH_ACTIONS.LOGIN_FAILURE });
            }
          }
        } catch (error) {
          // API error
          console.error("Token verification failed:", error);
          if (error.response && (error.response.status === 401 || error.response.status === 403)) {
            removeToken();
            dispatch({ type: AUTH_ACTIONS.LOGIN_FAILURE });
          } else {
            // Potentially a network error, don't log out immediately
            dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
          }
        }
      } else {
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
      }
    };

    verifyUserToken();
  }, []);


  // Login Function
  const login = async (email, password) => {
    try {
      dispatch({ type: AUTH_ACTIONS.LOGIN_START });

      const response = await authAPI.login(email, password);
      
      if (response.success) {
        const { token, user } = response.data;
        
        // Store token
        setToken(token);
        
        // Update state
        dispatch({
          type: AUTH_ACTIONS.LOGIN_SUCCESS,
          payload: { token, user }
        });

        toast.success(`Hoşgeldiniz, ${user.firstName} ${user.lastName}!`);
        
        return { success: true };
      } else {
        throw new Error(response.message || 'Giriş başarısız');
      }
    } catch (error) {
      console.error('Login error:', error);
      
      dispatch({ type: AUTH_ACTIONS.LOGIN_FAILURE });
      
      const errorMessage = error.response?.data?.message || error.message || 'Giriş yapılamadı';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Logout Function
  const logout = async () => {
    try {
      // API'ye çıkış bildirimi gönder
      if (state.isAuthenticated) {
        await authAPI.logout();
      }
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      // Local cleanup
      removeToken();
      dispatch({ type: AUTH_ACTIONS.LOGOUT });
      toast.success('Başarıyla çıkış yapıldı');
    }
  };

  // Update Profile Function
  const updateProfile = async (profileData) => {
    try {
      const response = await authAPI.updateProfile(profileData);
      
      if (response.success) {
        dispatch({
          type: AUTH_ACTIONS.UPDATE_PROFILE,
          payload: response.data.user
        });
        
        toast.success('Profil bilgileri güncellendi');
        return { success: true };
      } else {
        throw new Error(response.message || 'Profil güncellenemedi');
      }
    } catch (error) {
      console.error('Update profile error:', error);
      
      const errorMessage = error.response?.data?.message || error.message || 'Profil güncellenemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Change Password Function
  const changePassword = async (passwordData) => {
    try {
      const response = await authAPI.changePassword(passwordData);
      
      if (response.success) {
        toast.success('Şifre başarıyla değiştirildi');
        return { success: true };
      } else {
        throw new Error(response.message || 'Şifre değiştirilemedi');
      }
    } catch (error) {
      console.error('Change password error:', error);
      
      const errorMessage = error.response?.data?.message || error.message || 'Şifre değiştirilemedi';
      toast.error(errorMessage);
      
      return { success: false, error: errorMessage };
    }
  };

  // Permission Checks (Yetki Kontrolleri)
  const hasPermission = (requiredRoles = []) => {
    if (!state.user || !state.user.role) return false;
    if (requiredRoles.length === 0) return true;
    
    return requiredRoles.includes(state.user.role);
  };

  // Check if user is admin
  const isAdmin = () => {
    return state.user?.role === 'Yönetici';
  };

  // Check if user can create documents
  const canCreateDocuments = () => {
    return hasPermission(['Hazırlayan', 'Yönetici']);
  };

  // Check if user can sign documents
  const canSignDocuments = () => {
    return hasPermission(['İmzalayan', 'İnceleyen', 'Hazırlayan', 'Yönetici']);
  };

  // Initialize auth state on app start
  useEffect(() => {
    // verifyToken(); // This line is removed as per the edit hint.
  }, []);

  // Context Value
  const value = {
    // State
    ...state,
    
    // Actions
    login,
    logout,
    updateProfile,
    changePassword,
    // verifyToken, // This line is removed as per the edit hint.
    
    // Permissions
    hasPermission,
    isAdmin,
    canCreateDocuments,
    canSignDocuments
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}; 