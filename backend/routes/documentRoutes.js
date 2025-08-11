/**
 * Document Management Routes
 * Belge yönetimi API rotaları
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Document, User, SignFlow } = require('../models');
const { authenticate } = require('../middleware/auth');
const validation = require('../middleware/validation');
const upload = require('../middleware/upload');
const { Op } = require('sequelize');

// 'auth' middleware'i zaten kullanıldığı için 'protect' ve hataya neden olan 'documentController' kaldırıldı.
const router = express.Router();

// Tüm belgeleri listele (filtreleme ile)
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, search, dateRange, page = 1, limit = 10 } = req.query;
    const userId = req.user.id;
    
    let whereClause = {};
    
    // Status filtresi
    if (status && status !== 'all') {
      whereClause.status = status;
    }
    
    // Arama filtresi
    if (search) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } }
      ];
    }
    
    // Tarih filtresi
    if (dateRange && dateRange !== 'all') {
      const now = new Date();
      let startDate;
      
      switch (dateRange) {
        case 'today':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'quarter':
          const quarter = Math.floor(now.getMonth() / 3);
          startDate = new Date(now.getFullYear(), quarter * 3, 1);
          break;
      }
      
      if (startDate) {
        whereClause.createdAt = { [Op.gte]: startDate };
      }
    }
    
    const documents = await Document.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: SignFlow,
          as: 'signFlows',
          include: [
            {
              model: User,
              as: 'signer',
              attributes: ['id', 'firstName', 'lastName', 'email']
            }
          ]
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    });
    
    // İmza bekleyen kişileri ekle
    const documentsWithSigners = documents.rows.map(doc => {
      const currentSigners = doc.signFlows
        .filter(sf => sf.status === 'pending')
        .map(sf => sf.signer.email);
      
      return {
        ...doc.toJSON(),
        currentSigners
      };
    });
    
    res.json({
      success: true,
      data: {
        documents: documentsWithSigners,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: documents.count,
          pages: Math.ceil(documents.count / parseInt(limit))
        }
      }
    });
    
  } catch (error) {
    console.error('Documents fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Belgeler yüklenirken hata oluştu',
      error: error.message
    });
  }
});

// Belge detayını getir
router.get('/:id', authenticate, async (req, res) => {
  try {
    const document = await Document.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'title']
        },
        {
          model: SignFlow,
          as: 'signFlows',
          include: [
            {
              model: User,
              as: 'signer',
              attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'title']
            }
          ],
          order: [['order', 'ASC']]
        }
      ]
    });
    
    if (!document) {
      return res.status(404).json({
        success: false,
        message: 'Belge bulunamadı'
      });
    }
    
    res.json({
      success: true,
      data: { document }
    });
    
  } catch (error) {
    console.error('Document fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Belge yüklenirken hata oluştu',
      error: error.message
    });
  }
});

// İmza bekleyen belgeleri getir
router.get('/pending/signatures', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const pendingSignFlows = await SignFlow.findAll({
      where: {
        signerId: userId,
        status: 'pending'
      },
      include: [
        {
          model: Document,
          as: 'document',
          include: [
            {
              model: User,
              as: 'createdBy',
              attributes: ['id', 'firstName', 'lastName', 'email']
            }
          ]
        }
      ],
      order: [['createdAt', 'ASC']]
    });
    
    const documents = pendingSignFlows.map(signFlow => ({
      ...signFlow.document.toJSON(),
      currentStep: signFlow.order,
      totalSteps: signFlow.document.signFlows?.length || 1,
      myOrder: signFlow.order,
      deadline: signFlow.deadline,
      priority: signFlow.document.priority
    }));
    
    res.json({
      success: true,
      data: { documents }
    });
    
  } catch (error) {
    console.error('Pending signatures fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'İmza bekleyen belgeler yüklenirken hata oluştu',
      error: error.message
    });
  }
});

// Yeni belge oluştur
router.post('/', authenticate, upload.single('file'), validation.documentValidation.create, validation.handleValidationErrors, async (req, res) => {
  try {
    const { title, description, documentType, priority, signers, content } = req.body;
    const createdById = req.user.id;
    
    // Dosya kontrolü (opsiyonel)
    let filePath = null;
    let fileName = null;
    let fileSize = null;
    
    if (req.file) {
      filePath = req.file.path;
      fileName = req.file.originalname;
      fileSize = req.file.size;
    }
    
    // İmzacıları parse et (opsiyonel)
    let signersArray = [];
    if (signers) {
      try {
        signersArray = typeof signers === 'string' ? JSON.parse(signers) : signers;
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: 'İmzacı listesi geçersiz'
        });
      }
      
      // İmzacıları kontrol et (eğer varsa)
      if (signersArray.length > 0) {
        const signerUsers = await User.findAll({
          where: {
            id: { [Op.in]: signersArray.map(s => s.userId || s) }
          }
        });
        
        if (signerUsers.length !== signersArray.length) {
          return res.status(400).json({
            success: false,
            message: 'Geçersiz imzacı bulundu'
          });
        }
      }
    }
    
    // Belgeyi oluştur
    const document = await Document.create({
      title,
      description,
      content: content || '',
      documentType: documentType || 'approval',
      priority: priority || 'Normal',
      status: signersArray.length > 0 ? 'pending' : 'draft',
      filePath,
      fileName,
      fileSize,
      createdById
    });
    
    // İmza akışını oluştur (eğer imzacılar varsa)
    if (signersArray.length > 0) {
      for (let i = 0; i < signersArray.length; i++) {
        const signer = signersArray[i];
        await SignFlow.create({
          documentId: document.id,
          signerId: signer.userId || signer,
          order: i + 1,
          status: i === 0 ? 'pending' : 'waiting',
          deadline: signer.deadline ? new Date(signer.deadline) : null
        });
      }
    }
    
    res.status(201).json({
      success: true,
      data: { document },
      message: 'Belge başarıyla oluşturuldu'
    });
    
  } catch (error) {
    console.error('Document creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Belge oluşturulurken hata oluştu',
      error: error.message
    });
  }
});

// Belgeyi imzala/reddet
router.post('/:id/sign', authenticate, async (req, res) => {
  try {
    const documentId = req.params.id;
    const userId = req.user.id;
    const { action, comment } = req.body; // action: 'sign' | 'reject'
    
    // İmza akışını bul
    const signFlow = await SignFlow.findOne({
      where: {
        documentId,
        signerId: userId,
        status: 'pending'
      },
      include: [
        {
          model: Document,
          as: 'document'
        }
      ]
    });
    
    if (!signFlow) {
      return res.status(404).json({
        success: false,
        message: 'İmzalanacak belge bulunamadı veya sıra size değil'
      });
    }
    
    // İmza işlemini gerçekleştir
    if (action === 'sign') {
      await signFlow.update({
        status: 'signed',
        signedAt: new Date(),
        comment
      });
      
      // Sonraki imzacıyı aktif et
      const nextSignFlow = await SignFlow.findOne({
        where: {
          documentId,
          order: signFlow.order + 1,
          status: 'waiting'
        }
      });
      
      if (nextSignFlow) {
        await nextSignFlow.update({ status: 'pending' });
      } else {
        // Tüm imzalar tamamlandı
        await signFlow.document.update({ status: 'signed' });
      }
      
    } else if (action === 'reject') {
      await signFlow.update({
        status: 'rejected',
        rejectedAt: new Date(),
        comment
      });
      
      // Belgeyi reddet
      await signFlow.document.update({ status: 'rejected' });
    }
    
    res.json({
      success: true,
      message: action === 'sign' ? 'Belge başarıyla imzalandı' : 'Belge reddedildi'
    });
    
  } catch (error) {
    console.error('Sign action error:', error);
    res.status(500).json({
      success: false,
      message: 'İmza işlemi başarısız',
      error: error.message
    });
  }
});

// Belge dosyasını indir
router.get('/:id/download', authenticate, async (req, res) => {
  try {
    const document = await Document.findByPk(req.params.id);
    
    if (!document) {
      return res.status(404).json({
        success: false,
        message: 'Belge bulunamadı'
      });
    }
    
    const filePath = path.resolve(document.filePath);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Belge dosyası bulunamadı'
      });
    }
    
    res.download(filePath, document.fileName);
    
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({
      success: false,
      message: 'Dosya indirilemedi',
      error: error.message
    });
  }
});

// Dashboard istatistikleri
router.get('/stats/dashboard', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Toplam belge sayısı
    const totalDocuments = await Document.count();
    
    // İmza bekleyen belgeler
    const pendingSignatures = await SignFlow.count({
      where: {
        signerId: userId,
        status: 'pending'
      }
    });
    
    // Bugün tamamlanan belgeler
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const completedToday = await Document.count({
      where: {
        status: 'signed',
        updatedAt: { [Op.gte]: today }
      }
    });
    
    // Süresi geçen belgeler
    const overdue = await SignFlow.count({
      where: {
        status: 'pending',
        deadline: { [Op.lt]: new Date() }
      }
    });
    
    res.json({
      success: true,
      data: {
        totalDocuments,
        pendingSignatures,
        completedToday,
        overdue
      }
    });
    
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'İstatistikler yüklenirken hata oluştu',
      error: error.message
    });
  }
});

// Belge listeleme ve oluşturma
router.route('/')
  .get(auth, async (req, res) => {
    try {
      const { status, search, dateRange, page = 1, limit = 10 } = req.query;
      const userId = req.user.id;
      
      let whereClause = {};
      
      // Status filtresi
      if (status && status !== 'all') {
        whereClause.status = status;
      }
      
      // Arama filtresi
      if (search) {
        whereClause[Op.or] = [
          { title: { [Op.like]: `%${search}%` } },
          { description: { [Op.like]: `%${search}%` } }
        ];
      }
      
      // Tarih filtresi
      if (dateRange && dateRange !== 'all') {
        const now = new Date();
        let startDate;
        
        switch (dateRange) {
          case 'today':
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            break;
          case 'week':
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
          case 'month':
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            break;
          case 'quarter':
            const quarter = Math.floor(now.getMonth() / 3);
            startDate = new Date(now.getFullYear(), quarter * 3, 1);
            break;
        }
        
        if (startDate) {
          whereClause.createdAt = { [Op.gte]: startDate };
        }
      }
      
      const documents = await Document.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: User,
            as: 'createdBy',
            attributes: ['id', 'firstName', 'lastName', 'email']
          },
          {
            model: SignFlow,
            as: 'signFlows',
            include: [
              {
                model: User,
                as: 'signer',
                attributes: ['id', 'firstName', 'lastName', 'email']
              }
            ]
          }
        ],
        order: [['createdAt', 'DESC']],
        limit: parseInt(limit),
        offset: (parseInt(page) - 1) * parseInt(limit)
      });
      
      // İmza bekleyen kişileri ekle
      const documentsWithSigners = documents.rows.map(doc => {
        const currentSigners = doc.signFlows
          .filter(sf => sf.status === 'pending')
          .map(sf => sf.signer.email);
        
        return {
          ...doc.toJSON(),
          currentSigners
        };
      });
      
      res.json({
        success: true,
        data: {
          documents: documentsWithSigners,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: documents.count,
            pages: Math.ceil(documents.count / parseInt(limit))
          }
        }
      });
      
    } catch (error) {
      console.error('Documents fetch error:', error);
      res.status(500).json({
        success: false,
        message: 'Belgeler yüklenirken hata oluştu',
        error: error.message
      });
    }
  })
  .post(auth, upload.single('file'), validation.documentValidation.create, validation.handleValidationErrors, async (req, res) => {
    try {
      const { title, description, documentType, priority, signers, content } = req.body;
      const createdById = req.user.id;
      
      // Dosya kontrolü (opsiyonel)
      let filePath = null;
      let fileName = null;
      let fileSize = null;
      
      if (req.file) {
        filePath = req.file.path;
        fileName = req.file.originalname;
        fileSize = req.file.size;
      }
      
      // İmzacıları parse et (opsiyonel)
      let signersArray = [];
      if (signers) {
        try {
          signersArray = typeof signers === 'string' ? JSON.parse(signers) : signers;
        } catch (error) {
          return res.status(400).json({
            success: false,
            message: 'İmzacı listesi geçersiz'
          });
        }
        
        // İmzacıları kontrol et (eğer varsa)
        if (signersArray.length > 0) {
          const signerUsers = await User.findAll({
            where: {
              id: { [Op.in]: signersArray.map(s => s.userId || s) }
            }
          });
          
          if (signerUsers.length !== signersArray.length) {
            return res.status(400).json({
              success: false,
              message: 'Geçersiz imzacı bulundu'
            });
          }
        }
      }
      
      // Belgeyi oluştur
      const document = await Document.create({
        title,
        description,
        content: content || '',
        documentType: documentType || 'approval',
        priority: priority || 'Normal',
        status: signersArray.length > 0 ? 'pending' : 'draft',
        filePath,
        fileName,
        fileSize,
        createdById
      });
      
      // İmza akışını oluştur (eğer imzacılar varsa)
      if (signersArray.length > 0) {
        for (let i = 0; i < signersArray.length; i++) {
          const signer = signersArray[i];
          await SignFlow.create({
            documentId: document.id,
            signerId: signer.userId || signer,
            order: i + 1,
            status: i === 0 ? 'pending' : 'waiting',
            deadline: signer.deadline ? new Date(signer.deadline) : null
          });
        }
      }
      
      res.status(201).json({
        success: true,
        data: { document },
        message: 'Belge başarıyla oluşturuldu'
      });
      
    } catch (error) {
      console.error('Document creation error:', error);
      res.status(500).json({
        success: false,
        message: 'Belge oluşturulurken hata oluştu',
        error: error.message
      });
    }
  });

// Dashboard verileri için bir endpoint (içi boş, daha sonra doldurulabilir)
router.get('/dashboard', authenticate, async (req, res) => {
  res.json({ success: true, data: { message: "Dashboard data to be implemented." } });
});


// Rapor verileri için yeni endpoint
router.get('/reports', authenticate, async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    const now = new Date();
    let startDate;

    switch (period) {
      case 'week':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
        break;
      case 'quarter':
        const quarter = Math.floor(now.getMonth() / 3);
        startDate = new Date(now.getFullYear(), quarter * 3, 1);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      case 'month':
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
    }

    const whereClause = {
      createdAt: { [Op.gte]: startDate }
    };

    const documents = await Document.findAll({ where: whereClause, include: [{ model: User, as: 'createdBy' }] });
    const totalDocuments = documents.length;
    const completedDocuments = documents.filter(d => d.status === 'signed').length;
    const pendingDocuments = documents.filter(d => ['pending', 'processing'].includes(d.status)).length;
    const rejectedDocuments = documents.filter(d => d.status === 'rejected').length;

    const documentTypes = documents.reduce((acc, doc) => {
      const type = doc.documentType || 'Diğer';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});

    const departmentStats = documents.reduce((acc, doc) => {
      const dept = doc.createdBy?.department || 'Bilinmiyor';
      if (!acc[dept]) {
        acc[dept] = { name: dept, total: 0, completed: 0, pending: 0 };
      }
      acc[dept].total++;
      if (doc.status === 'signed') acc[dept].completed++;
      if (['pending', 'processing'].includes(doc.status)) acc[dept].pending++;
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        summary: {
          totalDocuments: totalDocuments,
          completedDocuments: completedDocuments,
          pendingDocuments: pendingDocuments,
          rejectedDocuments: rejectedDocuments,
          efficiency: totalDocuments > 0 ? (completedDocuments / totalDocuments) * 100 : 0,
        },
        documentTypes: Object.entries(documentTypes).map(([type, count]) => ({
          type,
          count,
          percentage: totalDocuments > 0 ? (count / totalDocuments) * 100 : 0,
        })),
        departmentStats: Object.values(departmentStats),
      },
    });
  } catch (error) {
    console.error('Rapor verisi alınırken hata:', error);
    res.status(500).json({
      success: false,
      message: 'Sunucu hatası nedeniyle rapor verileri alınamadı.',
      error: error.message,
    });
  }
});

// Tekil belge işlemleri
router.route('/:id')
  .get(auth, async (req, res) => {
    try {
      const document = await Document.findByPk(req.params.id, {
        include: [
          {
            model: User,
            as: 'createdBy',
            attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'title']
          },
          {
            model: SignFlow,
            as: 'signFlows',
            include: [
              {
                model: User,
                as: 'signer',
                attributes: ['id', 'firstName', 'lastName', 'email', 'department', 'title']
              }
            ],
            order: [['order', 'ASC']]
          }
        ]
      });
      
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Belge bulunamadı'
        });
      }
      
      res.json({
        success: true,
        data: { document }
      });
      
    } catch (error) {
      console.error('Document fetch error:', error);
      res.status(500).json({
        success: false,
        message: 'Belge yüklenirken hata oluştu',
        error: error.message
      });
    }
  })
  .post(auth, async (req, res) => {
    try {
      const documentId = req.params.id;
      const userId = req.user.id;
      const { action, comment } = req.body; // action: 'sign' | 'reject'
      
      // İmza akışını bul
      const signFlow = await SignFlow.findOne({
        where: {
          documentId,
          signerId: userId,
          status: 'pending'
        },
        include: [
          {
            model: Document,
            as: 'document'
          }
        ]
      });
      
      if (!signFlow) {
        return res.status(404).json({
          success: false,
          message: 'İmzalanacak belge bulunamadı veya sıra size değil'
        });
      }
      
      // İmza işlemini gerçekleştir
      if (action === 'sign') {
        await signFlow.update({
          status: 'signed',
          signedAt: new Date(),
          comment
        });
        
        // Sonraki imzacıyı aktif et
        const nextSignFlow = await SignFlow.findOne({
          where: {
            documentId,
            order: signFlow.order + 1,
            status: 'waiting'
          }
        });
        
        if (nextSignFlow) {
          await nextSignFlow.update({ status: 'pending' });
        } else {
          // Tüm imzalar tamamlandı
          await signFlow.document.update({ status: 'signed' });
        }
        
      } else if (action === 'reject') {
        await signFlow.update({
          status: 'rejected',
          rejectedAt: new Date(),
          comment
        });
        
        // Belgeyi reddet
        await signFlow.document.update({ status: 'rejected' });
      }
      
      res.json({
        success: true,
        message: action === 'sign' ? 'Belge başarıyla imzalandı' : 'Belge reddedildi'
      });
      
    } catch (error) {
      console.error('Sign action error:', error);
      res.status(500).json({
        success: false,
        message: 'İmza işlemi başarısız',
        error: error.message
      });
    }
  })
  .delete(auth, async (req, res) => {
    try {
      const document = await Document.findByPk(req.params.id);
      if (!document) {
        return res.status(404).json({
          success: false,
          message: 'Belge bulunamadı'
        });
      }
      await document.destroy();
      res.json({ success: true, message: 'Belge başarıyla silindi' });
    } catch (error) {
      console.error('Document deletion error:', error);
      res.status(500).json({
        success: false,
        message: 'Belge silinirken hata oluştu',
        error: error.message
      });
    }
  });

module.exports = router; 