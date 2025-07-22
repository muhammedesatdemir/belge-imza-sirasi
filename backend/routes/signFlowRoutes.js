/**
 * Sign Flow Management Routes
 * İmza süreci yönetimi API rotaları
 */

const express = require('express');
const { Op } = require('sequelize');
const { models } = require('../models');
const { Document, User, SignFlow, Log } = models;
const { authenticate, requireDocumentCreator } = require('../middleware/auth');
const { signFlowValidation, handleValidationErrors, customValidation, queryValidation, paramValidation } = require('../middleware/validation');
const { logDocumentActivity } = require('../middleware/logging');
const router = express.Router();

/**
 * @route   POST /api/sign-flows
 * @desc    Belge için imza sırası oluştur
 * @access  Private (Document Creator)
 */
router.post('/',
  authenticate,
  requireDocumentCreator,
  signFlowValidation.create,
  handleValidationErrors,
  customValidation.sanitizeInput,
  logDocumentActivity('SIGN_FLOW_CREATED', 'İmza sırası oluşturuldu'),
  async (req, res) => {
    try {
      const { documentId, signers } = req.body;
      
      // Belgenin varlığını ve yetki kontrolü
      const document = await Document.findByPk(documentId);
      
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Belge bulunamadı'
        });
      }
      
      // Sadece belge sahibi veya admin imza sırası oluşturabilir
      if (document.createdBy !== req.user.id && req.user.role !== 'Yönetici') {
        return res.status(403).json({
          success: false,
          message: 'Bu belge için imza sırası oluşturma yetkiniz yok'
        });
      }
      
      // Belge durumu kontrolü
      if (document.status !== 'Taslak') {
        return res.status(400).json({
          success: false,
          message: 'Sadece taslak durumundaki belgeler için imza sırası oluşturulabilir'
        });
      }
      
      // Mevcut imza sırasını kontrol et
      const existingSignFlows = await SignFlow.findAll({
        where: { documentId }
      });
      
      if (existingSignFlows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Bu belge için zaten bir imza sırası mevcut'
        });
      }
      
      // İmzalayıcıları doğrula
      const userIds = signers.map(s => s.userId);
      const users = await User.findAll({
        where: {
          id: { [Op.in]: userIds },
          isActive: true
        }
      });
      
      if (users.length !== userIds.length) {
        return res.status(400).json({
          success: false,
          message: 'Geçersiz veya deaktif kullanıcılar bulunuyor'
        });
      }
      
      // İmza sırası verilerini hazırla
      const signFlowData = signers.map(signer => ({
        documentId,
        userId: signer.userId,
        order: signer.order,
        isRequired: signer.isRequired !== false,
        canSkip: signer.canSkip === true,
        deadline: signer.deadline ? new Date(signer.deadline) : null
      }));
      
      // Sıra numaralarının benzersiz olduğunu kontrol et
      const orders = signFlowData.map(sf => sf.order);
      const uniqueOrders = [...new Set(orders)];
      if (orders.length !== uniqueOrders.length) {
        return res.status(400).json({
          success: false,
          message: 'İmza sıra numaraları benzersiz olmalıdır'
        });
      }
      
      // İmza sırasını oluştur
      const createdSignFlows = await SignFlow.bulkCreate(signFlowData);
      
      // Belge durumunu güncelle ve ilk imzalayıcıyı ata
      const firstSigner = signFlowData.find(sf => sf.order === Math.min(...orders));
      await document.update({
        status: 'İmzalanıyor',
        currentSignerId: firstSigner.userId
      });
      
      // Log kaydı
      await Log.createDocumentLog(
        documentId,
        req.user.id,
        'SIGN_FLOW_CREATED',
        `${req.user.getFullName()} tarafından "${document.title}" belgesi için imza sırası oluşturuldu`,
        {
          signersCount: createdSignFlows.length,
          signerIds: userIds,
          firstSignerId: firstSigner.userId
        }
      );
      
      // İmza sırasını kullanıcı bilgileriyle birlikte getir
      const signFlowsWithUsers = await SignFlow.findAll({
        where: { documentId },
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['id', 'firstName', 'lastName', 'email', 'title', 'department']
          }
        ],
        order: [['order', 'ASC']]
      });
      
      res.status(201).json({
        success: true,
        message: 'İmza sırası başarıyla oluşturuldu',
        data: {
          document: await Document.findByPk(documentId),
          signFlows: signFlowsWithUsers
        }
      });
      
    } catch (error) {
      console.error('Create sign flow error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'İmza sırası oluşturma sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   GET /api/sign-flows/document/:documentId
 * @desc    Belgenin imza sırasını getir
 * @access  Private
 */
router.get('/document/:documentId',
  authenticate,
  paramValidation.documentId,
  handleValidationErrors,
  async (req, res) => {
    try {
      const { documentId } = req.params;
      
      // Belge erişim kontrolü
      const document = await Document.findByPk(documentId);
      
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Belge bulunamadı'
        });
      }
      
      // Yetki kontrolü
      const canAccess = req.user.role === 'Yönetici' ||
                       document.createdBy === req.user.id ||
                       document.currentSignerId === req.user.id;
      
      if (!canAccess) {
        // İmza sürecinde olup olmadığını kontrol et
        const hasSignFlow = await SignFlow.findOne({
          where: {
            documentId,
            userId: req.user.id
          }
        });
        
        if (!hasSignFlow) {
          return res.status(403).json({
            success: false,
            message: 'Bu belgenin imza sürecine erişim yetkiniz yok'
          });
        }
      }
      
      // İmza sırasını getir
      const signFlows = await SignFlow.findAll({
        where: { documentId },
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['id', 'firstName', 'lastName', 'email', 'title', 'department']
          }
        ],
        order: [['order', 'ASC']]
      });
      
      // Her imza kaydını zenginleştir
      const enrichedSignFlows = signFlows.map(sf => {
        const signFlow = sf.toJSON();
        signFlow.isOverdue = sf.isOverdue();
        signFlow.daysUntilDeadline = sf.getDaysUntilDeadline();
        signFlow.canProcessBy = sf.canProcessBy(req.user);
        return signFlow;
      });
      
      // İmza tamamlanma oranı
      const totalSigns = signFlows.length;
      const completedSigns = signFlows.filter(sf => sf.status === 'İmzalandı').length;
      const completionRate = totalSigns > 0 ? Math.round((completedSigns / totalSigns) * 100) : 0;
      
      res.json({
        success: true,
        data: {
          documentId,
          signFlows: enrichedSignFlows,
          stats: {
            totalSigns,
            completedSigns,
            completionRate,
            currentOrder: document.status === 'İmzalanıyor' ? 
              signFlows.find(sf => sf.userId === document.currentSignerId)?.order : null
          }
        }
      });
      
    } catch (error) {
      console.error('Get sign flows error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'İmza sırası bilgileri alınamadı'
      });
    }
  }
);

/**
 * @route   POST /api/sign-flows/:id/process
 * @desc    İmza işlemi gerçekleştir (İmzala/Reddet/Yorum)
 * @access  Private
 */
router.post('/:id/process',
  authenticate,
  paramValidation.id,
  signFlowValidation.processSign,
  handleValidationErrors,
  customValidation.sanitizeInput,
  async (req, res) => {
    try {
      const signFlowId = req.params.id;
      const { action, comments, rejectionReason } = req.body;
      
      // İmza kaydını getir
      const signFlow = await SignFlow.findByPk(signFlowId, {
        include: [
          {
            model: Document,
            as: 'document',
            include: [
              {
                model: User,
                as: 'creator',
                attributes: ['firstName', 'lastName', 'email']
              }
            ]
          },
          {
            model: User,
            as: 'user',
            attributes: ['firstName', 'lastName', 'email']
          }
        ]
      });
      
      if (!signFlow) {
        return res.status(404).json({
          success: false,
          message: 'İmza kaydı bulunamadı'
        });
      }
      
      // Yetki kontrolü
      if (!signFlow.canProcessBy(req.user)) {
        return res.status(403).json({
          success: false,
          message: 'Bu imza işlemini gerçekleştirme yetkiniz yok'
        });
      }
      
      // Belge durumu kontrolü
      if (signFlow.document.status !== 'İmzalanıyor') {
        return res.status(400).json({
          success: false,
          message: 'Bu belge imza sürecinde değil'
        });
      }
      
      // Mevcut imzalayıcı kontrolü
      if (signFlow.document.currentSignerId !== req.user.id) {
        return res.status(400).json({
          success: false,
          message: 'Şu anda imza sırası sizde değil'
        });
      }
      
      // İmza işlemini gerçekleştir
      const finalComments = action === 'Reddet' ? rejectionReason : comments;
      
      await signFlow.processSign(action, finalComments, {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        processedAt: new Date().toISOString()
      });
      
      // Log kaydını oluştur
      const logAction = action === 'İmzala' ? 'DOCUMENT_SIGNED' :
                       action === 'Reddet' ? 'DOCUMENT_REJECTED' :
                       'DOCUMENT_COMMENTED';
      
      await Log.createDocumentLog(
        signFlow.documentId,
        req.user.id,
        logAction,
        `${req.user.getFullName()} - ${action}: ${signFlow.document.title}`,
        {
          action,
          comments: finalComments,
          signFlowId: signFlow.id,
          order: signFlow.order
        }
      );
      
      // Belgeyi yeniden getir (güncel durumuyla)
      const updatedDocument = await Document.findByPk(signFlow.documentId, {
        include: [
          {
            model: User,
            as: 'currentSigner',
            attributes: ['firstName', 'lastName', 'email'],
            required: false
          }
        ]
      });
      
      // İmza sırasını güncelle
      const updatedSignFlows = await SignFlow.findAll({
        where: { documentId: signFlow.documentId },
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['id', 'firstName', 'lastName', 'email']
          }
        ],
        order: [['order', 'ASC']]
      });
      
      // Başarı mesajı
      let message = '';
      switch (action) {
        case 'İmzala':
          message = 'Belge başarıyla imzalandı';
          break;
        case 'Reddet':
          message = 'Belge reddedildi';
          break;
        case 'Yorum Ekle':
          message = 'Yorum eklendi';
          break;
        case 'Atla':
          message = 'İmza adımı atlandı';
          break;
      }
      
      res.json({
        success: true,
        message,
        data: {
          signFlow,
          document: updatedDocument,
          allSignFlows: updatedSignFlows
        }
      });
      
    } catch (error) {
      console.error('Process sign flow error:', error.message);
      
      res.status(500).json({
        success: false,
        message: error.message || 'İmza işlemi sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   GET /api/sign-flows/pending
 * @desc    Kullanıcının bekleyen imza işlemleri
 * @access  Private
 */
router.get('/pending',
  authenticate,
  queryValidation.pagination,
  handleValidationErrors,
  async (req, res) => {
    try {
      const { page = 1, limit = 20 } = req.query;
      const offset = (page - 1) * limit;
      
      const { count, rows: signFlows } = await SignFlow.findAndCountAll({
        where: {
          userId: req.user.id,
          status: 'Bekliyor'
        },
        include: [
          {
            model: Document,
            as: 'document',
            attributes: ['id', 'title', 'priority', 'deadline', 'status', 'createdAt'],
            include: [
              {
                model: User,
                as: 'creator',
                attributes: ['firstName', 'lastName', 'title']
              }
            ]
          }
        ],
        order: [
          [{ model: Document, as: 'document' }, 'priority', 'DESC'],
          [{ model: Document, as: 'document' }, 'deadline', 'ASC'],
          ['order', 'ASC']
        ],
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      
      // Kayıtları zenginleştir
      const enrichedSignFlows = signFlows.map(sf => {
        const signFlow = sf.toJSON();
        signFlow.isOverdue = sf.isOverdue();
        signFlow.daysUntilDeadline = sf.getDaysUntilDeadline();
        signFlow.canProcess = sf.canProcessBy(req.user) && sf.document.currentSignerId === req.user.id;
        return signFlow;
      });
      
      const totalPages = Math.ceil(count / limit);
      
      res.json({
        success: true,
        data: {
          signFlows: enrichedSignFlows,
          pagination: {
            currentPage: parseInt(page),
            totalPages,
            totalItems: count,
            itemsPerPage: parseInt(limit)
          }
        }
      });
      
    } catch (error) {
      console.error('Get pending sign flows error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'Bekleyen imza işlemleri alınamadı'
      });
    }
  }
);

/**
 * @route   GET /api/sign-flows/history
 * @desc    Kullanıcının imza geçmişi
 * @access  Private
 */
router.get('/history',
  authenticate,
  queryValidation.pagination,
  queryValidation.search,
  handleValidationErrors,
  async (req, res) => {
    try {
      const {
        page = 1,
        limit = 20,
        status,
        startDate,
        endDate
      } = req.query;
      
      const offset = (page - 1) * limit;
      
      // Where koşulları
      const where = { userId: req.user.id };
      
      if (status && status !== 'Bekliyor') {
        where.status = status;
      } else {
        where.status = { [Op.ne]: 'Bekliyor' }; // Bekleyen olmayan tüm durumlar
      }
      
      // Tarih aralığı filtresi
      if (startDate || endDate) {
        where.updatedAt = {};
        if (startDate) {
          where.updatedAt[Op.gte] = new Date(startDate);
        }
        if (endDate) {
          where.updatedAt[Op.lte] = new Date(endDate);
        }
      }
      
      const { count, rows: signFlows } = await SignFlow.findAndCountAll({
        where,
        include: [
          {
            model: Document,
            as: 'document',
            attributes: ['id', 'title', 'status', 'priority', 'createdAt'],
            include: [
              {
                model: User,
                as: 'creator',
                attributes: ['firstName', 'lastName']
              }
            ]
          }
        ],
        order: [['updatedAt', 'DESC']],
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      
      const totalPages = Math.ceil(count / limit);
      
      res.json({
        success: true,
        data: {
          signFlows,
          pagination: {
            currentPage: parseInt(page),
            totalPages,
            totalItems: count,
            itemsPerPage: parseInt(limit)
          }
        }
      });
      
    } catch (error) {
      console.error('Get sign flow history error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'İmza geçmişi alınamadı'
      });
    }
  }
);

/**
 * @route   PUT /api/sign-flows/:documentId/reorder
 * @desc    İmza sırasını yeniden düzenle
 * @access  Private (Document Creator or Admin)
 */
router.put('/:documentId/reorder',
  authenticate,
  paramValidation.documentId,
  handleValidationErrors,
  customValidation.sanitizeInput,
  logDocumentActivity('SIGN_FLOW_UPDATED', 'İmza sırası güncellendi'),
  async (req, res) => {
    try {
      const { documentId } = req.params;
      const { signFlows } = req.body;
      
      if (!Array.isArray(signFlows) || signFlows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Geçerli bir imza sırası listesi gönderiniz'
        });
      }
      
      // Belgeyi getir ve yetki kontrolü
      const document = await Document.findByPk(documentId);
      
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Belge bulunamadı'
        });
      }
      
      if (document.createdBy !== req.user.id && req.user.role !== 'Yönetici') {
        return res.status(403).json({
          success: false,
          message: 'Bu belgenin imza sırasını düzenleme yetkiniz yok'
        });
      }
      
      // Sadece bekleyen durumda olan imza adımları güncellenebilir
      if (document.status !== 'İmzalanıyor') {
        return res.status(400).json({
          success: false,
          message: 'Sadece imza sürecindeki belgelerin sırası düzenlenebilir'
        });
      }
      
      // Mevcut imza kayıtlarını getir
      const existingSignFlows = await SignFlow.findAll({
        where: { documentId }
      });
      
      // Her bir imza kaydını güncelle
      for (const updatedFlow of signFlows) {
        const existingFlow = existingSignFlows.find(ef => ef.id === updatedFlow.id);
        
        if (existingFlow && existingFlow.status === 'Bekliyor') {
          await existingFlow.update({
            order: updatedFlow.order,
            deadline: updatedFlow.deadline ? new Date(updatedFlow.deadline) : null,
            isRequired: updatedFlow.isRequired !== false,
            canSkip: updatedFlow.canSkip === true
          });
        }
      }
      
      // Güncellenmiş imza sırasını getir
      const updatedSignFlows = await SignFlow.findAll({
        where: { documentId },
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['id', 'firstName', 'lastName', 'email']
          }
        ],
        order: [['order', 'ASC']]
      });
      
      // Log kaydı
      await Log.createDocumentLog(
        documentId,
        req.user.id,
        'SIGN_FLOW_UPDATED',
        `${req.user.getFullName()} tarafından "${document.title}" belgesinin imza sırası güncellendi`,
        {
          updatedFlowsCount: signFlows.length
        }
      );
      
      res.json({
        success: true,
        message: 'İmza sırası başarıyla güncellendi',
        data: {
          signFlows: updatedSignFlows
        }
      });
      
    } catch (error) {
      console.error('Reorder sign flows error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'İmza sırası güncelleme sırasında bir hata oluştu'
      });
    }
  }
);

/**
 * @route   GET /api/sign-flows/stats
 * @desc    İmza süreci istatistikleri (Admin)
 * @access  Private (Admin)
 */
router.get('/stats',
  authenticate,
  async (req, res) => {
    try {
      if (req.user.role !== 'Yönetici') {
        return res.status(403).json({
          success: false,
          message: 'Bu işlem için yönetici yetkisi gerekli'
        });
      }
      
      const { startDate, endDate } = req.query;
      let dateFilter = {};
      
      if (startDate || endDate) {
        dateFilter.createdAt = {};
        if (startDate) dateFilter.createdAt[Op.gte] = new Date(startDate);
        if (endDate) dateFilter.createdAt[Op.lte] = new Date(endDate);
      }
      
      const [
        totalSignFlows,
        pendingSignFlows,
        completedSignFlows,
        rejectedSignFlows,
        overdueSignFlows
      ] = await Promise.all([
        SignFlow.count({ where: dateFilter }),
        SignFlow.count({ where: { ...dateFilter, status: 'Bekliyor' } }),
        SignFlow.count({ where: { ...dateFilter, status: 'İmzalandı' } }),
        SignFlow.count({ where: { ...dateFilter, status: 'Reddedildi' } }),
        SignFlow.count({
          where: {
            ...dateFilter,
            status: 'Bekliyor',
            deadline: { [Op.lt]: new Date() }
          }
        })
      ]);
      
      // Kullanıcı bazında istatistikler
      const userStats = await SignFlow.findAll({
        where: dateFilter,
        attributes: [
          'userId',
          'status',
          [models.sequelize.fn('COUNT', models.sequelize.col('SignFlow.id')), 'count']
        ],
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['firstName', 'lastName']
          }
        ],
        group: ['userId', 'status', 'user.id'],
        raw: false
      });
      
      res.json({
        success: true,
        data: {
          overview: {
            totalSignFlows,
            pendingSignFlows,
            completedSignFlows,
            rejectedSignFlows,
            overdueSignFlows,
            completionRate: totalSignFlows > 0 ? 
              Math.round((completedSignFlows / totalSignFlows) * 100) : 0
          },
          userStats
        }
      });
      
    } catch (error) {
      console.error('Get sign flow stats error:', error.message);
      
      res.status(500).json({
        success: false,
        message: 'İmza süreci istatistikleri alınamadı'
      });
    }
  }
);

module.exports = router; 