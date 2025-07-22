/**
 * Authentication Utilities
 * Token yönetimi ve kimlik doğrulama yardımcı fonksiyonları
 */

import Cookies from 'js-cookie';

// Token storage anahtarı
const TOKEN_KEY = 'belge_imza_token';
const COOKIE_OPTIONS = {
  expires: 1, // 1 gün
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax'
};

/**
 * Token'ı kaydet
 */
export const setToken = (token) => {
  try {
    // Cookie'ye kaydet
    Cookies.set(TOKEN_KEY, token, COOKIE_OPTIONS);
    
    // LocalStorage'a da kaydet (fallback)
    localStorage.setItem(TOKEN_KEY, token);
    
    return true;
  } catch (error) {
    console.error('Token kaydetme hatası:', error);
    return false;
  }
};

/**
 * Token'ı al
 */
export const getToken = () => {
  try {
    // Önce cookie'den dene
    let token = Cookies.get(TOKEN_KEY);
    
    // Cookie'de yoksa localStorage'dan dene
    if (!token) {
      token = localStorage.getItem(TOKEN_KEY);
      
      // LocalStorage'da varsa cookie'ye de kaydet
      if (token) {
        Cookies.set(TOKEN_KEY, token, COOKIE_OPTIONS);
      }
    }
    
    return token;
  } catch (error) {
    console.error('Token alma hatası:', error);
    return null;
  }
};

/**
 * Token'ı sil
 */
export const removeToken = () => {
  try {
    // Cookie'den sil
    Cookies.remove(TOKEN_KEY);
    
    // LocalStorage'dan sil
    localStorage.removeItem(TOKEN_KEY);
    
    return true;
  } catch (error) {
    console.error('Token silme hatası:', error);
    return false;
  }
};

/**
 * Token'ın geçerli olup olmadığını kontrol et
 */
export const isTokenValid = (token = null) => {
  try {
    const tokenToCheck = token || getToken();
    
    if (!tokenToCheck) {
      return false;
    }
    
    // Token'ı decode et (sadece payload kısmı)
    const payload = parseJWT(tokenToCheck);
    
    if (!payload) {
      return false;
    }
    
    // Expiry kontrolü
    const currentTime = Math.floor(Date.now() / 1000);
    
    if (payload.exp && payload.exp < currentTime) {
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Token geçerlilik kontrolü hatası:', error);
    return false;
  }
};

/**
 * JWT token'ı parse et
 */
export const parseJWT = (token) => {
  try {
    if (!token) {
      return null;
    }
    
    const parts = token.split('.');
    
    if (parts.length !== 3) {
      return null;
    }
    
    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    
    return JSON.parse(decoded);
  } catch (error) {
    console.error('JWT parse hatası:', error);
    return null;
  }
};

/**
 * Token'dan kullanıcı bilgilerini al
 */
export const getUserFromToken = (token = null) => {
  try {
    const tokenToCheck = token || getToken();
    const payload = parseJWT(tokenToCheck);
    
    if (!payload) {
      return null;
    }
    
    return {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      iat: payload.iat,
      exp: payload.exp
    };
  } catch (error) {
    console.error('Token kullanıcı bilgisi alma hatası:', error);
    return null;
  }
};

/**
 * Token'ın ne kadar süre geçerli olduğunu hesapla (dakika cinsinden)
 */
export const getTokenRemainingTime = (token = null) => {
  try {
    const tokenToCheck = token || getToken();
    const payload = parseJWT(tokenToCheck);
    
    if (!payload || !payload.exp) {
      return 0;
    }
    
    const currentTime = Math.floor(Date.now() / 1000);
    const remainingSeconds = payload.exp - currentTime;
    
    return Math.max(0, Math.floor(remainingSeconds / 60));
  } catch (error) {
    console.error('Token kalan süre hesaplama hatası:', error);
    return 0;
  }
};

/**
 * Kullanıcının belirli rollere sahip olup olmadığını kontrol et
 */
export const hasRole = (requiredRoles = [], userRole = null) => {
  try {
    if (requiredRoles.length === 0) {
      return true;
    }
    
    let role = userRole;
    
    if (!role) {
      const user = getUserFromToken();
      role = user?.role;
    }
    
    if (!role) {
      return false;
    }
    
    return requiredRoles.includes(role);
  } catch (error) {
    console.error('Rol kontrol hatası:', error);
    return false;
  }
};

/**
 * Kullanıcının admin olup olmadığını kontrol et
 */
export const isAdmin = (userRole = null) => {
  return hasRole(['Yönetici'], userRole);
};

/**
 * Kullanıcının belge oluşturabileceğini kontrol et
 */
export const canCreateDocuments = (userRole = null) => {
  return hasRole(['Hazırlayan', 'Yönetici'], userRole);
};

/**
 * Kullanıcının belge imzalayabileceğini kontrol et
 */
export const canSignDocuments = (userRole = null) => {
  return hasRole(['İmzalayan', 'İnceleyen', 'Hazırlayan', 'Yönetici'], userRole);
};

/**
 * Otomatik token yenileme kontrolü
 */
export const checkTokenExpiry = () => {
  const remainingTime = getTokenRemainingTime();
  
  // Token 5 dakikadan az kaldıysa uyarı göster
  if (remainingTime > 0 && remainingTime <= 5) {
    return {
      needsRenewal: true,
      remainingTime,
      message: `Oturumunuz ${remainingTime} dakika içinde sonlanacak.`
    };
  }
  
  // Token süresi dolmuşsa
  if (remainingTime <= 0) {
    return {
      expired: true,
      message: 'Oturum süreniz dolmuş. Lütfen tekrar giriş yapın.'
    };
  }
  
  return {
    valid: true,
    remainingTime
  };
};

/**
 * Session bilgilerini temizle
 */
export const clearSession = () => {
  try {
    // Token'ı sil
    removeToken();
    
    // Diğer session bilgilerini temizle
    localStorage.removeItem('user_preferences');
    localStorage.removeItem('dashboard_filters');
    sessionStorage.clear();
    
    return true;
  } catch (error) {
    console.error('Session temizleme hatası:', error);
    return false;
  }
};

/**
 * Authentication state'ini kontrol et
 */
export const getAuthState = () => {
  const token = getToken();
  const isValid = isTokenValid(token);
  const user = getUserFromToken(token);
  
  return {
    isAuthenticated: isValid && !!user,
    token,
    user,
    isValid,
    remainingTime: getTokenRemainingTime(token)
  };
};

/**
 * Redirect URL'ini kaydet
 */
export const setRedirectUrl = (url) => {
  try {
    sessionStorage.setItem('redirect_url', url);
  } catch (error) {
    console.error('Redirect URL kaydetme hatası:', error);
  }
};

/**
 * Redirect URL'ini al ve temizle
 */
export const getAndClearRedirectUrl = () => {
  try {
    const url = sessionStorage.getItem('redirect_url');
    sessionStorage.removeItem('redirect_url');
    return url;
  } catch (error) {
    console.error('Redirect URL alma hatası:', error);
    return null;
  }
};

/**
 * Development mode kontrolü
 */
export const isDevelopment = () => {
  return process.env.NODE_ENV === 'development';
};

/**
 * Debug bilgilerini logla (sadece development'ta)
 */
export const debugAuth = (message, data = {}) => {
  if (isDevelopment()) {
    console.log(`[AUTH DEBUG] ${message}`, data);
  }
}; 