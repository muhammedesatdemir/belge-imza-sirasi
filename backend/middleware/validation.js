/**
 * Input Validation Middleware
 * API isteklerinde gelen verilerin doğrulanması
 */

const { body, param, query, validationResult } = require('express-validator');

/**
 * Validation Error Handler
 * Doğrulama hatalarını standart formata çevirir
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(error => ({
      field: error.path || error.param,
      message: error.msg,
      value: error.value
    }));
    
    return res.status(400).json({
      success: false,
      message: 'Girilen bilgilerde hatalar bulundu',
      errors: formattedErrors
    });
  }
  
  next();
};

/**
 * Kullanıcı Validation Rules
 */
const userValidation = {
  // Kullanıcı kaydı doğrulama
  register: [
    body('firstName')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Ad en az 2, en fazla 100 karakter olmalıdır')
      .matches(/^[a-zA-ZğüşıöçĞÜŞİÖÇ\s]+$/)
      .withMessage('Ad sadece harflerden oluşmalıdır'),
    
    body('lastName')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Soyad en az 2, en fazla 100 karakter olmalıdır')
      .matches(/^[a-zA-ZğüşıöçĞÜŞİÖÇ\s]+$/)
      .withMessage('Soyad sadece harflerden oluşmalıdır'),
    
    body('email')
      .isEmail()
      .withMessage('Geçerli bir e-posta adresi giriniz')
      .normalizeEmail()
      .isLength({ max: 255 })
      .withMessage('E-posta adresi çok uzun'),
    
    body('password')
      .isLength({ min: 6, max: 128 })
      .withMessage('Şifre en az 6, en fazla 128 karakter olmalıdır')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Şifre en az bir küçük harf, bir büyük harf ve bir rakam içermelidir'),
    
    body('role')
      .optional()
      .isIn(['Hazırlayan', 'İnceleyen', 'İmzalayan', 'Yönetici'])
      .withMessage('Geçersiz kullanıcı rolü'),
    
    body('title')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Ünvan çok uzun'),
    
    body('department')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Departman adı çok uzun'),
    
    body('phone')
      .optional()
      .matches(/^[\+]?[(]?[\d\s\-\(\)]{10,20}$/)
      .withMessage('Geçerli bir telefon numarası giriniz')
  ],

  // Kullanıcı güncelleme doğrulama
  update: [
    body('firstName')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Ad en az 2, en fazla 100 karakter olmalıdır')
      .matches(/^[a-zA-ZğüşıöçĞÜŞİÖÇ\s]+$/)
      .withMessage('Ad sadece harflerden oluşmalıdır'),
    
    body('lastName')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Soyad en az 2, en fazla 100 karakter olmalıdır')
      .matches(/^[a-zA-ZğüşıöçĞÜŞİÖÇ\s]+$/)
      .withMessage('Soyad sadece harflerden oluşmalıdır'),
    
    body('email')
      .optional()
      .isEmail()
      .withMessage('Geçerli bir e-posta adresi giriniz')
      .normalizeEmail(),
    
    body('role')
      .optional()
      .isIn(['Hazırlayan', 'İnceleyen', 'İmzalayan', 'Yönetici'])
      .withMessage('Geçersiz kullanıcı rolü'),
    
    body('title')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Ünvan çok uzun'),
    
    body('department')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Departman adı çok uzun'),
    
    body('phone')
      .optional()
      .matches(/^[\+]?[(]?[\d\s\-\(\)]{10,20}$/)
      .withMessage('Geçerli bir telefon numarası giriniz'),
    
    body('isActive')
      .optional()
      .isBoolean()
      .withMessage('Aktiflik durumu boolean olmalıdır')
  ],

  // Giriş doğrulama
  login: [
    body('email')
      .isEmail()
      .withMessage('Geçerli bir e-posta adresi giriniz')
      .normalizeEmail(),
    
    body('password')
      .notEmpty()
      .withMessage('Şifre alanı boş olamaz')
  ],

  // Şifre değiştirme doğrulama
  changePassword: [
    body('oldPassword')
      .notEmpty()
      .withMessage('Mevcut şifre alanı boş olamaz'),
    
    body('newPassword')
      .isLength({ min: 6, max: 128 })
      .withMessage('Yeni şifre en az 6, en fazla 128 karakter olmalıdır')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Yeni şifre en az bir küçük harf, bir büyük harf ve bir rakam içermelidir'),
    
    body('confirmPassword')
      .custom((value, { req }) => {
        if (value !== req.body.newPassword) {
          throw new Error('Şifre tekrarı eşleşmiyor');
        }
        return true;
      })
  ]
};

/**
 * Belge Validation Rules
 */
const documentValidation = {
  // Belge oluşturma doğrulama
  create: [
    body('title')
      .trim()
      .isLength({ min: 3, max: 500 })
      .withMessage('Belge başlığı en az 3, en fazla 500 karakter olmalıdır'),
    
    body('description')
      .optional()
      .trim()
      .isLength({ max: 2000 })
      .withMessage('Açıklama en fazla 2000 karakter olabilir'),
    
    body('documentNumber')
      .optional()
      .trim()
      .isLength({ max: 100 })
      .withMessage('Belge numarası çok uzun')
      .matches(/^[A-Z0-9\-]+$/)
      .withMessage('Belge numarası sadece büyük harf, rakam ve tire içerebilir'),
    
    body('priority')
      .optional()
      .isIn(['Düşük', 'Normal', 'Yüksek', 'Acil'])
      .withMessage('Geçersiz öncelik seviyesi'),
    
    body('deadline')
      .optional()
      .isISO8601()
      .withMessage('Geçerli bir tarih formatı giriniz')
      .custom((value) => {
        const deadline = new Date(value);
        const now = new Date();
        if (deadline <= now) {
          throw new Error('Son tarih bugünden sonra olmalıdır');
        }
        return true;
      })
  ],

  // Belge güncelleme doğrulama
  update: [
    body('title')
      .optional()
      .trim()
      .isLength({ min: 3, max: 500 })
      .withMessage('Belge başlığı en az 3, en fazla 500 karakter olmalıdır'),
    
    body('description')
      .optional()
      .trim()
      .isLength({ max: 2000 })
      .withMessage('Açıklama en fazla 2000 karakter olabilir'),
    
    body('documentNumber')
      .optional()
      .trim()
      .isLength({ max: 100 })
      .withMessage('Belge numarası çok uzun')
      .matches(/^[A-Z0-9\-]+$/)
      .withMessage('Belge numarası sadece büyük harf, rakam ve tire içerebilir'),
    
    body('priority')
      .optional()
      .isIn(['Düşük', 'Normal', 'Yüksek', 'Acil'])
      .withMessage('Geçersiz öncelik seviyesi'),
    
    body('deadline')
      .optional()
      .isISO8601()
      .withMessage('Geçerli bir tarih formatı giriniz'),
    
    body('status')
      .optional()
      .isIn(['Taslak', 'İmzalanıyor', 'Reddedildi', 'Tamamlandı'])
      .withMessage('Geçersiz belge durumu')
  ]
};

/**
 * İmza Sırası Validation Rules
 */
const signFlowValidation = {
  // İmza sırası oluşturma doğrulama
  create: [
    body('documentId')
      .isInt({ min: 1 })
      .withMessage('Geçerli bir belge ID\'si giriniz'),
    
    body('signers')
      .isArray({ min: 1 })
      .withMessage('En az bir imzalayıcı belirtilmelidir'),
    
    body('signers.*.userId')
      .isInt({ min: 1 })
      .withMessage('Geçerli bir kullanıcı ID\'si giriniz'),
    
    body('signers.*.order')
      .isInt({ min: 1 })
      .withMessage('İmza sırası 1\'den başlamalıdır'),
    
    body('signers.*.isRequired')
      .optional()
      .isBoolean()
      .withMessage('Zorunluluk durumu boolean olmalıdır'),
    
    body('signers.*.canSkip')
      .optional()
      .isBoolean()
      .withMessage('Atlama durumu boolean olmalıdır'),
    
    body('signers.*.deadline')
      .optional()
      .isISO8601()
      .withMessage('Geçerli bir tarih formatı giriniz')
  ],

  // İmza işlemi doğrulama
  processSign: [
    body('action')
      .isIn(['İmzala', 'Reddet', 'Yorum Ekle', 'Atla'])
      .withMessage('Geçersiz işlem türü'),
    
    body('comments')
      .optional()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Yorum en fazla 1000 karakter olabilir'),
    
    body('rejectionReason')
      .if(body('action').equals('Reddet'))
      .notEmpty()
      .withMessage('Ret sebebi belirtilmelidir')
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Ret sebebi en fazla 1000 karakter olabilir')
  ]
};

/**
 * Query Parameter Validation Rules
 */
const queryValidation = {
  // Sayfalama doğrulama
  pagination: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Sayfa numarası 1\'den büyük olmalıdır'),
    
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit 1-100 arasında olmalıdır'),
    
    query('sortBy')
      .optional()
      .isLength({ min: 1, max: 50 })
      .withMessage('Geçersiz sıralama alanı'),
    
    query('sortOrder')
      .optional()
      .isIn(['ASC', 'DESC', 'asc', 'desc'])
      .withMessage('Sıralama yönü ASC veya DESC olmalıdır')
  ],

  // Arama doğrulama
  search: [
    query('q')
      .optional()
      .trim()
      .isLength({ min: 1, max: 100 })
      .withMessage('Arama terimi 1-100 karakter arasında olmalıdır'),
    
    query('status')
      .optional()
      .isIn(['Taslak', 'İmzalanıyor', 'Reddedildi', 'Tamamlandı'])
      .withMessage('Geçersiz durum filtresi'),
    
    query('priority')
      .optional()
      .isIn(['Düşük', 'Normal', 'Yüksek', 'Acil'])
      .withMessage('Geçersiz öncelik filtresi'),
    
    query('startDate')
      .optional()
      .isISO8601()
      .withMessage('Geçerli bir başlangıç tarihi giriniz'),
    
    query('endDate')
      .optional()
      .isISO8601()
      .withMessage('Geçerli bir bitiş tarihi giriniz')
      .custom((value, { req }) => {
        if (req.query.startDate && value <= req.query.startDate) {
          throw new Error('Bitiş tarihi başlangıç tarihinden sonra olmalıdır');
        }
        return true;
      })
  ]
};

/**
 * Parameter Validation Rules
 */
const paramValidation = {
  // ID parametresi doğrulama
  id: [
    param('id')
      .isInt({ min: 1 })
      .withMessage('Geçerli bir ID giriniz')
  ],

  // User ID parametresi doğrulama
  userId: [
    param('userId')
      .isInt({ min: 1 })
      .withMessage('Geçerli bir kullanıcı ID\'si giriniz')
  ],

  // Document ID parametresi doğrulama
  documentId: [
    param('documentId')
      .isInt({ min: 1 })
      .withMessage('Geçerli bir belge ID\'si giriniz')
  ]
};

/**
 * Özel Validation Rules
 */
const customValidation = {
  // E-posta benzersizlik kontrolü
  uniqueEmail: async (req, res, next) => {
    try {
      const { User } = require('../models').models;
      const email = req.body.email;
      const userId = req.user?.id;
      
      if (email) {
        const existingUser = await User.findOne({
          where: { email: email.toLowerCase() }
        });
        
        if (existingUser && existingUser.id !== userId) {
          return res.status(400).json({
            success: false,
            message: 'Bu e-posta adresi zaten kullanılıyor',
            errors: [{ field: 'email', message: 'Bu e-posta adresi zaten kullanılıyor' }]
          });
        }
      }
      
      next();
    } catch (error) {
      console.error('Email uniqueness check error:', error.message);
      return res.status(500).json({
        success: false,
        message: 'E-posta kontrolü yapılamadı'
      });
    }
  },

  // Belge numarası benzersizlik kontrolü
  uniqueDocumentNumber: async (req, res, next) => {
    try {
      const { Document } = require('../models').models;
      const documentNumber = req.body.documentNumber;
      const documentId = req.params.id;
      
      if (documentNumber) {
        const existingDocument = await Document.findOne({
          where: { documentNumber }
        });
        
        if (existingDocument && existingDocument.id !== parseInt(documentId)) {
          return res.status(400).json({
            success: false,
            message: 'Bu belge numarası zaten kullanılıyor',
            errors: [{ field: 'documentNumber', message: 'Bu belge numarası zaten kullanılıyor' }]
          });
        }
      }
      
      next();
    } catch (error) {
      console.error('Document number uniqueness check error:', error.message);
      return res.status(500).json({
        success: false,
        message: 'Belge numarası kontrolü yapılamadı'
      });
    }
  },

  // XSS koruması
  sanitizeInput: (req, res, next) => {
    const sanitizeString = (str) => {
      if (typeof str !== 'string') return str;
      return str
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '');
    };

    const sanitizeObject = (obj) => {
      if (typeof obj !== 'object' || obj === null) return obj;
      
      for (const key in obj) {
        if (typeof obj[key] === 'string') {
          obj[key] = sanitizeString(obj[key]);
        } else if (typeof obj[key] === 'object') {
          sanitizeObject(obj[key]);
        }
      }
      return obj;
    };

    if (req.body) {
      sanitizeObject(req.body);
    }
    
    next();
  }
};

module.exports = {
  // Ana validation handler
  handleValidationErrors,
  
  // Validation rule groups
  userValidation,
  documentValidation,
  signFlowValidation,
  queryValidation,
  paramValidation,
  customValidation
}; 