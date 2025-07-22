/**
 * User Management Routes
 * Kullanıcı yönetimi API rotaları
 */

const express = require('express');
const { Op } = require('sequelize');
const { models } = require('../models');
const { User, Document, SignFlow, Log } = models;
const { authenticate, requireAdmin, requireOwnershipOrAdmin } = require('../middleware/auth');
const { userValidation, handleValidationErrors, customValidation, queryValidation, paramValidation } = require('../middleware/validation');
const { logUserActivity } = require('../middleware/logging');
const router = express.Router();

/**
 * @route   GET /api/users
 * @desc    Kullanıcı listesi (filtreleme ve sayfalama ile)
 * @access  Private (Admin)
 */
router.get('/',
  authenticate,
  requireAdmin,
  queryValidation.pagination,
  queryValidation.search,
  handleValidationErrors,
  async (req, res) => {
    try {
      const {
        page = 1,
        limit = 20,
        sortBy = 'createdAt',
        sortOrder = 'DESC',
        q, // arama terimi
        role,
        department,
        isActive
      } = req.query;
      
      const offset = (page - 1) * limit;
      
      // Where koşulları
      const where = {};
      
      // Arama terimi varsa
      if (q) {
        where[Op.or] = [
          { firstName: { [Op.like]: `%${q}%` } },
          { lastName: { [Op.like]: `%${q}%` } },
          { email: { [Op.like]: `%${q}%` } },
          { title: { [Op.like]: `%${q}%` } },
          { department: { [Op.like]: `%${q}%` } }
        ];
      }
      
      // Rol filtresi
      if (role) {
        where.role = role;
      }
      
      // Departman filtresi
      if (department) {
        where.department = { [Op.like]: `%${department}%` };
      }
      
      // Aktiflik filtresi
      if (isActive !== undefined) {
        where.isActive = isActive === 'true';
      }
      
      // Kullanıcıları getir
      const { count, rows: users } = await User.findAndCountAll({
        where,
        attributes: { exclude: ['password'] },
        order: [[sortBy, sortOrder.toUpperCase()]],
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      
      // Sayfalama bilgileri
      const totalPages = Math.ceil(count / limit);
      const hasNextPage = page < totalPages;
      const hasPrevPage = page > 1;
      
      res.json({
        success: true,
        data: {
          users,
          pagination: {
            currentPage: parseInt(page),
            totalPages,
            totalItems: count,
            itemsPerPage: parseInt(limit),
            hasNextPage,
            hasPrevPage
          }
        }
      });
      
    } catch (error) {
      console.error('Get users error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı listesi alınamadı'
      });
    }
  }
);

/**
 * @route   GET /api/users/active
 * @desc    Aktif kullanıcı listesi (imza sırası için)
 * @access  Private
 */
router.get('/active',
  authenticate,
  async (req, res) => {
    try {
      const { role } = req.query;
      
      const where = { isActive: true };
      
      if (role) {
        where.role = role;
      }
      
      const users = await User.findAll({
        where,
        attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'title', 'department'],
        order: [['firstName', 'ASC'], ['lastName', 'ASC']]
      });
      
      res.json({
        success: true,
        data: { users }
      });
      
    } catch (error) {
      console.error('Get active users error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Aktif kullanıcı listesi alınamadı'
      });
    }
  }
);

/**
 * @route   GET /api/users/:id
 * @desc    Kullanıcı detaylarını getir
 * @access  Private (Admin veya kendi profili)
 */
router.get('/:id',
  authenticate,
  paramValidation.id,
  handleValidationErrors,
  requireOwnershipOrAdmin,
  async (req, res) => {
    try {
      const userId = req.params.id;
      
      const user = await User.findByPk(userId, {
        attributes: { exclude: ['password'] },
        include: [
          {
            model: Document,
            as: 'createdDocuments',
            attributes: ['id', 'title', 'status', 'priority', 'createdAt'],
            limit: 5,
            order: [['createdAt', 'DESC']],
            required: false
          },
          {
            model: SignFlow,
            as: 'signFlows',
            attributes: ['id', 'documentId', 'status', 'order', 'createdAt'],
            include: [
              {
                model: Document,
                as: 'document',
                attributes: ['id', 'title', 'status', 'priority']
              }
            ],
            where: { status: 'Bekliyor' },
            limit: 5,
            order: [['createdAt', 'DESC']],
            required: false
          }
        ]
      });
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Kullanıcı bulunamadı'
        });
      }
      
      // İstatistikler (sadece admin veya kendi profili için)
      if (req.user.role === 'Yönetici' || req.user.id === parseInt(userId)) {
        const stats = await Promise.all([
          Document.count({ where: { createdBy: userId } }),
          SignFlow.count({ where: { userId, status: 'İmzalandı' } }),
          SignFlow.count({ where: { userId, status: 'Bekliyor' } }),
          SignFlow.count({ where: { userId, status: 'Reddedildi' } })
        ]);
        
        user.dataValues.stats = {
          createdDocuments: stats[0],
          signedDocuments: stats[1],
          pendingSignatures: stats[2],
          rejectedSignatures: stats[3]
        };
      }
      
      res.json({
        success: true,
        data: { user }
      });
      
    } catch (error) {
      console.error('Get user details error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı detayları alınamadı'
      });
    }
  }
);

/**
 * @route   PUT /api/users/:id
 * @desc    Kullanıcı bilgilerini güncelle
 * @access  Private (Admin)
 */
router.put('/:id',
  authenticate,
  requireAdmin,
  paramValidation.id,
  userValidation.update,
  handleValidationErrors,
  customValidation.uniqueEmail,
  customValidation.sanitizeInput,
  logUserActivity('USER_UPDATED', 'Kullanıcı bilgileri güncellendi'),
  async (req, res) => {
    try {
      const userId = req.params.id;
      
      const user = await User.findByPk(userId);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Kullanıcı bulunamadı'
        });
      }
      
      // Güncellenebilir alanlar
      const allowedUpdates = [
        'firstName', 'lastName', 'email', 'role', 'title', 'department', 'phone', 'isActive'
      ];
      
      const updates = {};
      const oldValues = {};
      
      for (const field of allowedUpdates) {
        if (req.body[field] !== undefined) {
          oldValues[field] = user[field];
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
        req.user.id,
        'USER_UPDATED',
        `${req.user.getFullName()} tarafından ${user.getFullName()} kullanıcısı güncellendi`,
        {
          targetUserId: user.id,
          updatedFields: Object.keys(updates),
          oldValues,
          newValues: updates
        }
      );
      
      res.json({
        success: true,
        message: 'Kullanıcı bilgileri başarıyla güncellendi',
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
            updatedAt: user.updatedAt
          }
        }
      });
      
    } catch (error) {
      console.error('Update user error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı güncelleme sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   DELETE /api/users/:id
 * @desc    Kullanıcıyı sil (soft delete - deaktif et)
 * @access  Private (Admin)
 */
router.delete('/:id',
  authenticate,
  requireAdmin,
  paramValidation.id,
  handleValidationErrors,
  logUserActivity('USER_DELETED', 'Kullanıcı deaktif edildi'),
  async (req, res) => {
    try {
      const userId = req.params.id;
      
      // Kendini silemez
      if (parseInt(userId) === req.user.id) {
        return res.status(400).json({
          success: false,
          message: 'Kendi hesabınızı silemezsiniz'
        });
      }
      
      const user = await User.findByPk(userId);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Kullanıcı bulunamadı'
        });
      }
      
      // Aktif imza süreçleri kontrol et
      const activeSigns = await SignFlow.count({
        where: {
          userId,
          status: 'Bekliyor'
        }
      });
      
      if (activeSigns > 0) {
        return res.status(400).json({
          success: false,
          message: `Bu kullanıcının ${activeSigns} aktif imza süreci bulunuyor. Önce bu süreçleri tamamlayın`
        });
      }
      
      // Kullanıcıyı deaktif et (soft delete)
      await user.update({ isActive: false });
      
      // Log kaydı
      await Log.createUserLog(
        req.user.id,
        'USER_DELETED',
        `${req.user.getFullName()} tarafından ${user.getFullName()} kullanıcısı deaktif edildi`,
        {
          targetUserId: user.id,
          targetUserEmail: user.email,
          targetUserRole: user.role
        }
      );
      
      res.json({
        success: true,
        message: 'Kullanıcı başarıyla deaktif edildi'
      });
      
    } catch (error) {
      console.error('Delete user error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı silme sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   POST /api/users/:id/activate
 * @desc    Kullanıcıyı aktif et
 * @access  Private (Admin)
 */
router.post('/:id/activate',
  authenticate,
  requireAdmin,
  paramValidation.id,
  handleValidationErrors,
  logUserActivity('USER_UPDATED', 'Kullanıcı aktif edildi'),
  async (req, res) => {
    try {
      const userId = req.params.id;
      
      const user = await User.findByPk(userId);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Kullanıcı bulunamadı'
        });
      }
      
      if (user.isActive) {
        return res.status(400).json({
          success: false,
          message: 'Kullanıcı zaten aktif'
        });
      }
      
      await user.update({ isActive: true });
      
      // Log kaydı
      await Log.createUserLog(
        req.user.id,
        'USER_UPDATED',
        `${req.user.getFullName()} tarafından ${user.getFullName()} kullanıcısı aktif edildi`,
        {
          targetUserId: user.id,
          targetUserEmail: user.email,
          action: 'activate'
        }
      );
      
      res.json({
        success: true,
        message: 'Kullanıcı başarıyla aktif edildi',
        data: { user }
      });
      
    } catch (error) {
      console.error('Activate user error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı aktifleştirme sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   GET /api/users/:id/activity
 * @desc    Kullanıcı aktivite geçmişi
 * @access  Private (Admin veya kendi aktivitesi)
 */
router.get('/:id/activity',
  authenticate,
  paramValidation.id,
  handleValidationErrors,
  requireOwnershipOrAdmin,
  queryValidation.pagination,
  async (req, res) => {
    try {
      const userId = req.params.id;
      const { page = 1, limit = 20 } = req.query;
      const offset = (page - 1) * limit;
      
      const { count, rows: activities } = await Log.findAndCountAll({
        where: { userId },
        order: [['createdAt', 'DESC']],
        limit: parseInt(limit),
        offset: parseInt(offset),
        include: [
          {
            model: Document,
            as: 'document',
            attributes: ['id', 'title'],
            required: false
          }
        ]
      });
      
      // Sayfalama bilgileri
      const totalPages = Math.ceil(count / limit);
      
      res.json({
        success: true,
        data: {
          activities,
          pagination: {
            currentPage: parseInt(page),
            totalPages,
            totalItems: count,
            itemsPerPage: parseInt(limit)
          }
        }
      });
      
    } catch (error) {
      console.error('Get user activity error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı aktivite geçmişi alınamadı'
      });
    }
  }
);

/**
 * @route   GET /api/users/stats/summary
 * @desc    Kullanıcı istatistik özeti (Admin)
 * @access  Private (Admin)
 */
router.get('/stats/summary',
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const stats = await Promise.all([
        User.count({ where: { isActive: true } }),
        User.count({ where: { isActive: false } }),
        User.count({ where: { role: 'Yönetici' } }),
        User.count({ where: { role: 'Hazırlayan' } }),
        User.count({ where: { role: 'İnceleyen' } }),
        User.count({ where: { role: 'İmzalayan' } })
      ]);
      
      const [activeUsers, inactiveUsers, admins, creators, reviewers, signers] = stats;
      
      res.json({
        success: true,
        data: {
          totalUsers: activeUsers + inactiveUsers,
          activeUsers,
          inactiveUsers,
          roleDistribution: {
            'Yönetici': admins,
            'Hazırlayan': creators,
            'İnceleyen': reviewers,
            'İmzalayan': signers
          }
        }
      });
      
    } catch (error) {
      console.error('Get user stats error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Kullanıcı istatistikleri alınamadı'
      });
    }
  }
);

module.exports = router; 