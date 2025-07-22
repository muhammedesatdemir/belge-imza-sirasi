/**
 * Authentication Routes
 * Kullanıcı kimlik doğrulama ve yetkilendirme API rotaları
 */

const express = require('express');
const { models } = require('../models');
const { User, Log } = models;
const { generateToken, authenticate } = require('../middleware/auth');
const { userValidation, handleValidationErrors, customValidation } = require('../middleware/validation');
const { logUserActivity } = require('../middleware/logging');
const router = express.Router();

/**
 * @route   POST /api/auth/login
 * @desc    Kullanıcı girişi
 * @access  Public
 */
router.post('/login', 
  userValidation.login,
  handleValidationErrors,
  customValidation.sanitizeInput,
  async (req, res) => {
    try {
      const { email, password } = req.body;
      
      // Kullanıcıyı bul
      const user = await User.findOne({
        where: { 
          email: email.toLowerCase(),
          isActive: true
        }
      });
      
      if (!user) {
        // Güvenlik: Kullanıcı bulunamadı log kaydı
        await Log.create({
          action: 'LOGIN_FAILED',
          description: `Başarısız giriş denemesi: ${email}`,
          level: 'WARNING',
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          source: 'WEB',
          metadata: { email, reason: 'user_not_found' }
        });
        
        return res.status(401).json({
          success: false,
          message: 'E-posta veya şifre hatalı'
        });
      }
      
      // Şifre kontrolü
      const isValidPassword = await user.checkPassword(password);
      
      if (!isValidPassword) {
        // Güvenlik: Yanlış şifre log kaydı
        await Log.create({
          userId: user.id,
          action: 'LOGIN_FAILED',
          description: `Yanlış şifre ile giriş denemesi: ${user.getFullName()}`,
          level: 'WARNING',
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          source: 'WEB',
          metadata: { email, reason: 'invalid_password' }
        });
        
        return res.status(401).json({
          success: false,
          message: 'E-posta veya şifre hatalı'
        });
      }
      
      // JWT token oluştur
      const token = generateToken(user);
      
      // Son giriş tarihini güncelle
      await user.updateLastLogin();
      
      // Başarılı giriş log kaydı
      await Log.createUserLog(
        user.id,
        'USER_LOGIN',
        `${user.getFullName()} sisteme giriş yaptı`,
        {
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          loginTime: new Date().toISOString()
        }
      );
      
      res.json({
        success: true,
        message: 'Giriş başarılı',
        data: {
          token,
          user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role,
            title: user.title,
            department: user.department,
            lastLoginAt: user.lastLoginAt
          }
        }
      });
      
    } catch (error) {
      console.error('Login error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Giriş işlemi sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   POST /api/auth/register
 * @desc    Yeni kullanıcı kaydı (sadece admin)
 * @access  Private (Admin)
 */
router.post('/register',
  authenticate,
  (req, res, next) => {
    if (req.user.role !== 'Yönetici') {
      return res.status(403).json({
        success: false,
        message: 'Bu işlem için yönetici yetkisi gerekli'
      });
    }
    next();
  },
  userValidation.register,
  handleValidationErrors,
  customValidation.uniqueEmail,
  customValidation.sanitizeInput,
  logUserActivity('USER_CREATED', 'Yeni kullanıcı oluşturuldu'),
  async (req, res) => {
    try {
      const {
        firstName,
        lastName,
        email,
        password,
        role = 'İmzalayan',
        title,
        department,
        phone
      } = req.body;
      
      // Kullanıcı oluştur
      const user = await User.create({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.toLowerCase(),
        password,
        role,
        title: title?.trim(),
        department: department?.trim(),
        phone: phone?.trim(),
        isActive: true
      });
      
      // Log kaydı
      await Log.createUserLog(
        req.user.id,
        'USER_CREATED',
        `${req.user.getFullName()} tarafından ${user.getFullName()} kullanıcısı oluşturuldu`,
        {
          createdUserId: user.id,
          createdUserRole: user.role,
          createdUserEmail: user.email
        }
      );
      
      res.status(201).json({
        success: true,
        message: 'Kullanıcı başarıyla oluşturuldu',
        data: {
          user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role,
            title: user.title,
            department: user.department,
            phone: user.phone,
            isActive: user.isActive,
            createdAt: user.createdAt
          }
        }
      });
      
    } catch (error) {
      console.error('Registration error:', error.message);
      
      if (error.name === 'SequelizeUniqueConstraintError') {
        return res.status(400).json({
          success: false,
          message: 'Bu e-posta adresi zaten kullanılıyor',
          errors: [{ field: 'email', message: 'Bu e-posta adresi zaten kullanılıyor' }]
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı oluşturma sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   GET /api/auth/me
 * @desc    Mevcut kullanıcı bilgilerini getir
 * @access  Private
 */
router.get('/me',
  authenticate,
  async (req, res) => {
    try {
      const user = await User.findByPk(req.user.id, {
        attributes: { exclude: ['password'] }
      });
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Kullanıcı bulunamadı'
        });
      }
      
      res.json({
        success: true,
        data: { user }
      });
      
    } catch (error) {
      console.error('Get user profile error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı bilgileri alınamadı'
      });
    }
  }
);

/**
 * @route   PUT /api/auth/profile
 * @desc    Kullanıcı profil bilgilerini güncelle
 * @access  Private
 */
router.put('/profile',
  authenticate,
  userValidation.update,
  handleValidationErrors,
  customValidation.uniqueEmail,
  customValidation.sanitizeInput,
  logUserActivity('USER_UPDATED', 'Profil bilgileri güncellendi'),
  async (req, res) => {
    try {
      const user = await User.findByPk(req.user.id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Kullanıcı bulunamadı'
        });
      }
      
      // Güncellenebilir alanlar (role hariç)
      const allowedUpdates = [
        'firstName', 'lastName', 'email', 'title', 'department', 'phone'
      ];
      
      const updates = {};
      for (const field of allowedUpdates) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }
      
      // String alanları trim et
      ['firstName', 'lastName', 'title', 'department', 'phone'].forEach(field => {
        if (updates[field]) {
          updates[field] = updates[field].trim();
        }
      });
      
      // E-posta normalize et
      if (updates.email) {
        updates.email = updates.email.toLowerCase();
      }
      
      await user.update(updates);
      
      // Log kaydı
      await Log.createUserLog(
        user.id,
        'USER_UPDATED',
        `${user.getFullName()} profil bilgilerini güncelledi`,
        { updatedFields: Object.keys(updates) }
      );
      
      res.json({
        success: true,
        message: 'Profil bilgileri başarıyla güncellendi',
        data: {
          user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role,
            title: user.title,
            department: user.department,
            phone: user.phone,
            updatedAt: user.updatedAt
          }
        }
      });
      
    } catch (error) {
      console.error('Profile update error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Profil güncelleme sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   PUT /api/auth/change-password
 * @desc    Kullanıcı şifre değiştirme
 * @access  Private
 */
router.put('/change-password',
  authenticate,
  userValidation.changePassword,
  handleValidationErrors,
  customValidation.sanitizeInput,
  logUserActivity('USER_UPDATED', 'Şifre değiştirildi'),
  async (req, res) => {
    try {
      const { oldPassword, newPassword } = req.body;
      
      const user = await User.findByPk(req.user.id);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Kullanıcı bulunamadı'
        });
      }
      
      // Mevcut şifre kontrolü
      const isValidPassword = await user.checkPassword(oldPassword);
      
      if (!isValidPassword) {
        // Güvenlik log kaydı
        await Log.create({
          userId: user.id,
          action: 'LOGIN_FAILED',
          description: `${user.getFullName()} yanlış şifre ile şifre değiştirme denemesi`,
          level: 'WARNING',
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          source: 'WEB',
          metadata: { action: 'change_password' }
        });
        
        return res.status(400).json({
          success: false,
          message: 'Mevcut şifre hatalı'
        });
      }
      
      // Yeni şifreyi kaydet (hash otomatik olarak yapılacak)
      await user.update({ password: newPassword });
      
      // Log kaydı
      await Log.createUserLog(
        user.id,
        'USER_UPDATED',
        `${user.getFullName()} şifresini değiştirdi`,
        {
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          action: 'password_change'
        }
      );
      
      res.json({
        success: true,
        message: 'Şifre başarıyla değiştirildi'
      });
      
    } catch (error) {
      console.error('Password change error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Şifre değiştirme sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   POST /api/auth/logout
 * @desc    Kullanıcı çıkışı
 * @access  Private
 */
router.post('/logout',
  authenticate,
  logUserActivity('USER_LOGOUT', 'Sistemden çıkış yapıldı'),
  async (req, res) => {
    try {
      // Log kaydı
      await Log.createUserLog(
        req.user.id,
        'USER_LOGOUT',
        `${req.user.getFullName()} sistemden çıkış yaptı`,
        {
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          logoutTime: new Date().toISOString()
        }
      );
      
      res.json({
        success: true,
        message: 'Çıkış başarılı'
      });
      
    } catch (error) {
      console.error('Logout error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Çıkış işlemi sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   GET /api/auth/verify-token
 * @desc    Token doğrulama
 * @access  Private
 */
router.get('/verify-token',
  authenticate,
  async (req, res) => {
    try {
      res.json({
        success: true,
        message: 'Token geçerli',
        data: {
          user: {
            id: req.user.id,
            firstName: req.user.firstName,
            lastName: req.user.lastName,
            email: req.user.email,
            role: req.user.role,
            title: req.user.title,
            department: req.user.department
          }
        }
      });
      
    } catch (error) {
      console.error('Token verification error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Token doğrulama sırasında bir hata oluştu'
      });
    }
  }
);

module.exports = router; 