/**
 * SignFlow Model - İmza Sırası Modeli
 * Belgelerin imza sürecini ve sırasını yönetir
 */

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SignFlow = sequelize.define('SignFlow', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: 'İmza sırası benzersiz kimlik numarası'
    },
    documentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'documents',
        key: 'id'
      },
      comment: 'İlgili belge ID\'si'
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      comment: 'İmzalayacak kullanıcı ID\'si'
    },
    order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: {
          args: 1,
          msg: 'İmza sırası 1\'den küçük olamaz'
        }
      },
      comment: 'İmza sırası (1\'den başlar)'
    },
    status: {
      type: DataTypes.ENUM('Bekliyor', 'İmzalandı', 'Reddedildi', 'Atlandı'),
      allowNull: false,
      defaultValue: 'Bekliyor',
      validate: {
        isIn: {
          args: [['Bekliyor', 'İmzalandı', 'Reddedildi', 'Atlandı']],
          msg: 'Geçersiz imza durumu'
        }
      },
      comment: 'İmza durumu'
    },
    action: {
      type: DataTypes.ENUM('İmzala', 'Reddet', 'Yorum Ekle', 'Atla'),
      allowNull: true,
      comment: 'Kullanıcının gerçekleştirdiği işlem'
    },
    comments: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        len: {
          args: [0, 1000],
          msg: 'Yorum en fazla 1000 karakter olabilir'
        }
      },
      comment: 'Kullanıcının eklediği yorum'
    },
    signedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'İmzalama tarihi'
    },
    rejectedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Ret tarihi'
    },
    reminderSentAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Son hatırlatma e-postası gönderim tarihi'
    },
    reminderCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: 'Gönderilen hatırlatma sayısı'
    },
    deadline: {
      type: DataTypes.DATE,
      allowNull: true,
      validate: {
        isDate: {
          msg: 'Geçerli bir tarih giriniz'
        }
      },
      comment: 'Bu adım için son tarih'
    },
    isRequired: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: 'Bu imza adımı zorunlu mu?'
    },
    canSkip: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Bu adım atlanabilir mi?'
    },
    ipAddress: {
      type: DataTypes.STRING(45),
      allowNull: true,
      comment: 'İşlemin gerçekleştirildiği IP adresi'
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'İşlem sırasında kullanılan tarayıcı bilgisi'
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Ek imza bilgileri (JSON formatında)'
    }
  }, {
    tableName: 'sign_flows',
    timestamps: true,
    indexes: [
      {
        fields: ['documentId', 'order'],
        unique: true,
        name: 'unique_document_order'
      },
      {
        fields: ['documentId']
      },
      {
        fields: ['userId']
      },
      {
        fields: ['status']
      },
      {
        fields: ['deadline']
      }
    ],
    hooks: {
      beforeCreate: async (signFlow, options) => {
        // Aynı belge için aynı sırayı kontrol et
        const existingFlow = await SignFlow.findOne({
          where: {
            documentId: signFlow.documentId,
            order: signFlow.order
          }
        });
        
        if (existingFlow) {
          throw new Error(`Bu belge için ${signFlow.order}. sıra zaten mevcut`);
        }
      },
      afterUpdate: async (signFlow, options) => {
        // Durum değişikliklerini logla ve tarihleri ayarla
        if (signFlow.changed('status')) {
          const now = new Date();
          
          switch (signFlow.status) {
            case 'İmzalandı':
              if (!signFlow.signedAt) {
                signFlow.signedAt = now;
              }
              break;
            case 'Reddedildi':
              if (!signFlow.rejectedAt) {
                signFlow.rejectedAt = now;
              }
              break;
          }
          
          // İmza sırası güncellendiğinde belgenin mevcut imzalayıcısını güncelle
          await signFlow.updateDocumentCurrentSigner();
        }
      }
    }
  });

  // Instance metodları
  SignFlow.prototype.canProcessBy = function(user) {
    // Sadece atanmış kullanıcı işlem yapabilir
    return this.userId === user.id && this.status === 'Bekliyor';
  };

  SignFlow.prototype.isOverdue = function() {
    return this.deadline && new Date() > this.deadline && this.status === 'Bekliyor';
  };

  SignFlow.prototype.getDaysUntilDeadline = function() {
    if (!this.deadline) return null;
    
    const now = new Date();
    const deadline = new Date(this.deadline);
    const diffTime = deadline - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  };

  SignFlow.prototype.needsReminder = function() {
    // Hatırlatma gönderilmeli mi?
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    return this.status === 'Bekliyor' && 
           (!this.reminderSentAt || this.reminderSentAt < oneDayAgo);
  };

  SignFlow.prototype.processSign = async function(action, comments = null, metadata = {}) {
    const now = new Date();
    
    this.action = action;
    this.comments = comments;
    this.metadata = { ...this.metadata, ...metadata };
    
    switch (action) {
      case 'İmzala':
        this.status = 'İmzalandı';
        this.signedAt = now;
        break;
      case 'Reddet':
        this.status = 'Reddedildi';
        this.rejectedAt = now;
        break;
      case 'Atla':
        if (!this.canSkip) {
          throw new Error('Bu imza adımı atlanamaz');
        }
        this.status = 'Atlandı';
        break;
      default:
        throw new Error('Geçersiz işlem türü');
    }
    
    await this.save();
    return this;
  };

  SignFlow.prototype.sendReminder = async function() {
    this.reminderSentAt = new Date();
    this.reminderCount += 1;
    await this.save();
  };

  SignFlow.prototype.updateDocumentCurrentSigner = async function() {
    const Document = sequelize.models.Document;
    const document = await Document.findByPk(this.documentId);
    
    if (!document) return;
    
    // Bir sonraki bekleyen imzalayıcıyı bul
    const nextSigner = await SignFlow.findOne({
      where: {
        documentId: this.documentId,
        status: 'Bekliyor'
      },
      order: [['order', 'ASC']]
    });
    
    if (nextSigner) {
      // Hala imza bekleyen kişi var
      document.currentSignerId = nextSigner.userId;
      document.status = 'İmzalanıyor';
    } else {
      // Tüm imzalar tamamlandı, ret var mı kontrol et
      const rejectedFlow = await SignFlow.findOne({
        where: {
          documentId: this.documentId,
          status: 'Reddedildi'
        }
      });
      
      if (rejectedFlow) {
        document.status = 'Reddedildi';
        document.currentSignerId = null;
      } else {
        document.status = 'Tamamlandı';
        document.currentSignerId = null;
        document.completedAt = new Date();
      }
    }
    
    await document.save();
  };

  // Sınıf metodları
  SignFlow.findByDocument = async function(documentId) {
    return await this.findAll({
      where: { documentId },
      order: [['order', 'ASC']],
      include: [
        {
          model: sequelize.models.User,
          attributes: ['id', 'firstName', 'lastName', 'email', 'role', 'title']
        }
      ]
    });
  };

  SignFlow.findPendingForUser = async function(userId) {
    return await this.findAll({
      where: { 
        userId,
        status: 'Bekliyor'
      },
      include: [
        {
          model: sequelize.models.Document,
          attributes: ['id', 'title', 'priority', 'deadline', 'status']
        }
      ],
      order: [
        [sequelize.models.Document, 'priority', 'DESC'],
        [sequelize.models.Document, 'deadline', 'ASC'],
        ['order', 'ASC']
      ]
    });
  };

  SignFlow.findOverdue = async function() {
    return await this.findAll({
      where: {
        deadline: {
          [sequelize.Sequelize.Op.lt]: new Date()
        },
        status: 'Bekliyor'
      },
      include: [
        {
          model: sequelize.models.Document,
          attributes: ['id', 'title']
        },
        {
          model: sequelize.models.User,
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ],
      order: [['deadline', 'ASC']]
    });
  };

  SignFlow.findNeedingReminder = async function() {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    return await this.findAll({
      where: {
        status: 'Bekliyor',
        [sequelize.Sequelize.Op.or]: [
          { reminderSentAt: null },
          { reminderSentAt: { [sequelize.Sequelize.Op.lt]: oneDayAgo } }
        ]
      },
      include: [
        {
          model: sequelize.models.Document,
          attributes: ['id', 'title']
        },
        {
          model: sequelize.models.User,
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });
  };

  SignFlow.createFlowForDocument = async function(documentId, signers) {
    // signers: [{ userId, order, isRequired, canSkip, deadline }]
    const flows = signers.map(signer => ({
      documentId,
      userId: signer.userId,
      order: signer.order,
      isRequired: signer.isRequired !== false,
      canSkip: signer.canSkip === true,
      deadline: signer.deadline || null
    }));
    
    return await this.bulkCreate(flows);
  };

  SignFlow.getCompletionRate = async function(documentId) {
    const total = await this.count({
      where: { documentId, isRequired: true }
    });
    
    const completed = await this.count({
      where: { 
        documentId,
        isRequired: true,
        status: 'İmzalandı'
      }
    });
    
    return total > 0 ? Math.round((completed / total) * 100) : 0;
  };

  return SignFlow;
}; 