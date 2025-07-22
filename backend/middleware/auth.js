/**
 * Authentication Middleware
 * JWT token doğrulama ve kullanıcı yetkilendirme middleware'leri
 */

const jwt = require('jsonwebtoken');
const { models } = require('../models');
const { User, Log } = models;

/**
 * JWT Token oluşturma utility
 */
const generateToken = (user) => {
  const payload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    iat: Math.floor(Date.now() / 1000)
  };

  return jwt.sign(payload, process.env.JWT_SECRET || 'fallback_secret_key', {
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  });
};

/**
 * JWT Token doğrulama utility
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key');
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token süresi dolmuş');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Geçersiz token');
    } else {
      throw new Error('Token doğrulama hatası');
    }
  }
};

/**
 * Kimlik doğrulama middleware'i
 * API isteklerinde JWT token'ı kontrol eder
 */
const authenticate = async (req, res, next) => {
  try {
    // Header'dan token'ı al
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'Authorization header bulunamadı'
      });
    }

    // Bearer token formatını kontrol et
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Geçersiz token formatı'
      });
    }

    const token = authHeader.substring(7); // "Bearer " kısmını çıkar

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Token bulunamadı'
      });
    }

    // Token'ı doğrula
    const decoded = verifyToken(token);

    // Kullanıcının aktif olup olmadığını kontrol et
    const user = await User.findOne({
      where: { 
        id: decoded.userId,
        isActive: true
      }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Kullanıcı bulunamadı veya hesap deaktif'
      });
    }

    // Kullanıcı bilgilerini request objesine ekle
    req.user = user;
    req.token = token;

    next();
  } catch (error) {
    console.error('Authentication error:', error.message);
    
    // Hatalı giriş denemesini logla
    if (req.body?.email) {
      await Log.createErrorLog(error, req);
    }

    return res.status(401).json({
      success: false,
      message: error.message || 'Kimlik doğrulama hatası'
    });
  }
};

/**
 * Rol tabanlı yetkilendirme middleware'i
 * Belirli rollere sahip kullanıcıların erişimine izin verir
 */
const authorize = (allowedRoles = []) => {
  return (req, res, next) => {
    try {
      // Authenticate middleware'inin çalıştığından emin ol
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Kimlik doğrulama gerekli'
        });
      }

      // Eğer rol listesi boşsa, sadece giriş yapmış olması yeterli
      if (allowedRoles.length === 0) {
        return next();
      }

      // Kullanıcının rolünü kontrol et
      if (!allowedRoles.includes(req.user.role)) {
        // Yetki hatası logla
        Log.createUserLog(
          req.user.id,
          'PERMISSION_DENIED',
          `${req.user.getFullName()} kullanıcısının ${req.originalUrl} endpoint'ine erişim yetkisi yok`,
          {
            requiredRoles: allowedRoles,
            userRole: req.user.role,
            endpoint: req.originalUrl,
            method: req.method
          }
        );

        return res.status(403).json({
          success: false,
          message: 'Bu işlem için yeterli yetkiniz yok',
          requiredRoles: allowedRoles,
          yourRole: req.user.role
        });
      }

      next();
    } catch (error) {
      console.error('Authorization error:', error.message);
      
      return res.status(500).json({
        success: false,
        message: 'Yetkilendirme hatası'
      });
    }
  };
};

/**
 * İsteğe bağlı kimlik doğrulama middleware'i
 * Token varsa kullanıcı bilgilerini ekler, yoksa devam eder
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      
      if (token) {
        const decoded = verifyToken(token);
        const user = await User.findOne({
          where: { 
            id: decoded.userId,
            isActive: true
          }
        });
        
        if (user) {
          req.user = user;
          req.token = token;
        }
      }
    }
    
    next();
  } catch (error) {
    // Hata olsa bile devam et (optional auth)
    console.warn('Optional auth warning:', error.message);
    next();
  }
};

/**
 * Admin kontrolü
 * Sadece yönetici rolüne sahip kullanıcıların erişimine izin verir
 */
const requireAdmin = authorize(['Yönetici']);

/**
 * Belge oluşturma yetkisi kontrolü
 * Hazırlayan rolü ve üzeri kullanıcıların erişimine izin verir
 */
const requireDocumentCreator = authorize(['Hazırlayan', 'Yönetici']);

/**
 * İmza yetkisi kontrolü
 * İmzalayan rolü ve üzeri kullanıcıların erişimine izin verir
 */
const requireSigner = authorize(['İmzalayan', 'İnceleyen', 'Hazırlayan', 'Yönetici']);

/**
 * Kullanıcı kendisi veya admin kontrolü
 * Kullanıcı sadece kendi bilgilerine erişebilir, adminler herkese erişebilir
 */
const requireOwnershipOrAdmin = (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Kimlik doğrulama gerekli'
      });
    }

    const targetUserId = parseInt(req.params.userId || req.params.id);
    
    // Admin her şeye erişebilir
    if (req.user.role === 'Yönetici') {
      return next();
    }
    
    // Kullanıcı sadece kendi kayıtlarına erişebilir
    if (req.user.id === targetUserId) {
      return next();
    }
    
    return res.status(403).json({
      success: false,
      message: 'Bu kaynağa erişim yetkiniz yok'
    });
  } catch (error) {
    console.error('Ownership check error:', error.message);
    
    return res.status(500).json({
      success: false,
      message: 'Yetki kontrol hatası'
    });
  }
};

/**
 * Rate limiting için kullanıcı bilgilerini ekle
 */
const addUserToRateLimit = (req, res, next) => {
  if (req.user) {
    req.rateLimitKey = `user_${req.user.id}`;
  } else {
    req.rateLimitKey = `ip_${req.ip}`;
  }
  next();
};

module.exports = {
  // Utility functions
  generateToken,
  verifyToken,
  
  // Middleware functions
  authenticate,
  authorize,
  optionalAuth,
  
  // Role-specific middleware
  requireAdmin,
  requireDocumentCreator,
  requireSigner,
  requireOwnershipOrAdmin,
  
  // Helper middleware
  addUserToRateLimit
}; 