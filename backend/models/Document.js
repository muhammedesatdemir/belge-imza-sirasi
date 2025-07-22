/**
 * Document Model - Belge Modeli
 * Sistem içindeki belgeleri yönetir
 */

const { DataTypes } = require('sequelize');
const path = require('path');

module.exports = (sequelize) => {
  const Document = sequelize.define('Document', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: 'Belge benzersiz kimlik numarası'
    },
    title: {
      type: DataTypes.STRING(500),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Belge başlığı boş olamaz'
        },
        len: {
          args: [3, 500],
          msg: 'Belge başlığı en az 3, en fazla 500 karakter olmalıdır'
        }
      },
      comment: 'Belgenin başlığı'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        len: {
          args: [0, 2000],
          msg: 'Açıklama en fazla 2000 karakter olabilir'
        }
      },
      comment: 'Belgenin açıklaması'
    },
    documentNumber: {
      type: DataTypes.STRING(100),
      allowNull: true,
      unique: {
        msg: 'Bu belge numarası zaten kullanılıyor'
      },
      comment: 'Belge numarası (isteğe bağlı, benzersiz)'
    },
    filePath: {
      type: DataTypes.STRING(1000),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Dosya yolu boş olamaz'
        }
      },
      comment: 'Sunucudaki dosya yolu'
    },
    fileName: {
      type: DataTypes.STRING(500),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Dosya adı boş olamaz'
        }
      },
      comment: 'Orijinal dosya adı'
    },
    fileSize: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: {
          args: 1,
          msg: 'Dosya boyutu geçersiz'
        }
      },
      comment: 'Dosya boyutu (byte)'
    },
    mimeType: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        isIn: {
          args: [['application/pdf']],
          msg: 'Sadece PDF dosyaları kabul edilir'
        }
      },
      comment: 'Dosya MIME tipi'
    },
    status: {
      type: DataTypes.ENUM('Taslak', 'İmzalanıyor', 'Reddedildi', 'Tamamlandı'),
      allowNull: false,
      defaultValue: 'Taslak',
      validate: {
        isIn: {
          args: [['Taslak', 'İmzalanıyor', 'Reddedildi', 'Tamamlandı']],
          msg: 'Geçersiz belge durumu'
        }
      },
      comment: 'Belgenin mevcut durumu'
    },
    priority: {
      type: DataTypes.ENUM('Düşük', 'Normal', 'Yüksek', 'Acil'),
      allowNull: false,
      defaultValue: 'Normal',
      validate: {
        isIn: {
          args: [['Düşük', 'Normal', 'Yüksek', 'Acil']],
          msg: 'Geçersiz öncelik seviyesi'
        }
      },
      comment: 'Belgenin öncelik seviyesi'
    },
    deadline: {
      type: DataTypes.DATE,
      allowNull: true,
      validate: {
        isDate: {
          msg: 'Geçerli bir tarih giriniz'
        },
        isAfterToday(value) {
          if (value && value <= new Date()) {
            throw new Error('Son tarih bugünden sonra olmalıdır');
          }
        }
      },
      comment: 'İmza tamamlanma son tarihi'
    },
    createdBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      comment: 'Belgeyi oluşturan kullanıcı ID\'si'
    },
    currentSignerId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      },
      comment: 'Şu anda imzalama sırası olan kullanıcı ID\'si'
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Belgenin tamamlanma tarihi'
    },
    rejectedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Belgenin reddedilme tarihi'
    },
    rejectionReason: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Ret sebebi'
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Ek belge bilgileri (JSON formatında)'
    }
  }, {
    tableName: 'documents',
    timestamps: true,
    indexes: [
      {
        fields: ['status']
      },
      {
        fields: ['createdBy']
      },
      {
        fields: ['currentSignerId']
      },
      {
        fields: ['priority']
      },
      {
        fields: ['deadline']
      },
      {
        unique: true,
        fields: ['documentNumber'],
        where: {
          documentNumber: {
            [sequelize.Sequelize.Op.ne]: null
          }
        }
      }
    ],
    hooks: {
      afterCreate: async (document, options) => {
        // Belge oluşturulduktan sonra imza sırasını başlat
        console.log(`📄 Yeni belge oluşturuldu: ${document.title}`);
      },
      beforeUpdate: async (document, options) => {
        // Durum değişikliklerini logla
        if (document.changed('status')) {
          const oldStatus = document._previousDataValues.status;
          const newStatus = document.status;
          console.log(`📝 Belge durumu değişti: ${oldStatus} → ${newStatus}`);
          
          // Tamamlanma tarihini ayarla
          if (newStatus === 'Tamamlandı' && !document.completedAt) {
            document.completedAt = new Date();
          }
          
          // Reddedilme tarihini ayarla
          if (newStatus === 'Reddedildi' && !document.rejectedAt) {
            document.rejectedAt = new Date();
          }
        }
      }
    }
  });

  // Instance metodları
  Document.prototype.getFileExtension = function() {
    return path.extname(this.fileName).toLowerCase();
  };

  Document.prototype.getFormattedFileSize = function() {
    const bytes = this.fileSize;
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  Document.prototype.isOverdue = function() {
    return this.deadline && new Date() > this.deadline && this.status !== 'Tamamlandı';
  };

  Document.prototype.getDaysUntilDeadline = function() {
    if (!this.deadline) return null;
    
    const now = new Date();
    const deadline = new Date(this.deadline);
    const diffTime = deadline - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  };

  Document.prototype.canBeEditedBy = function(user) {
    // Sadece oluşturan kişi veya yönetici düzenleyebilir (taslak durumundayken)
    return this.status === 'Taslak' && 
           (this.createdBy === user.id || user.role === 'Yönetici');
  };

  Document.prototype.canBeDeletedBy = function(user) {
    // Sadece oluşturan kişi veya yönetici silebilir (taslak durumundayken)
    return this.status === 'Taslak' && 
           (this.createdBy === user.id || user.role === 'Yönetici');
  };

  Document.prototype.updateStatus = async function(newStatus, reason = null) {
    this.status = newStatus;
    if (reason) {
      this.rejectionReason = reason;
    }
    await this.save();
  };

  // Sınıf metodları
  Document.findByStatus = async function(status) {
    return await this.findAll({
      where: { status },
      order: [['createdAt', 'DESC']]
    });
  };

  Document.findByUser = async function(userId) {
    return await this.findAll({
      where: { createdBy: userId },
      order: [['createdAt', 'DESC']]
    });
  };

  Document.findPendingForUser = async function(userId) {
    return await this.findAll({
      where: { 
        currentSignerId: userId,
        status: 'İmzalanıyor'
      },
      order: [['priority', 'DESC'], ['deadline', 'ASC'], ['createdAt', 'ASC']]
    });
  };

  Document.findOverdue = async function() {
    return await this.findAll({
      where: {
        deadline: {
          [sequelize.Sequelize.Op.lt]: new Date()
        },
        status: {
          [sequelize.Sequelize.Op.in]: ['Taslak', 'İmzalanıyor']
        }
      },
      order: [['deadline', 'ASC']]
    });
  };

  Document.getStatusCounts = async function() {
    const counts = await this.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['status'],
      raw: true
    });
    
    return counts.reduce((acc, item) => {
      acc[item.status] = parseInt(item.count);
      return acc;
    }, {});
  };

  return Document;
}; 