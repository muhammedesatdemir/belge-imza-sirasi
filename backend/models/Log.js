/**
 * Log Model - Sistem Aktivite Kayıt Modeli
 * Sistem içindeki tüm önemli aktiviteleri kayıt eder
 */

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Log = sequelize.define('Log', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: 'Log kaydı benzersiz kimlik numarası'
    },
    documentId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'documents',
        key: 'id'
      },
      comment: 'İlgili belge ID\'si (eğer varsa)'
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      },
      comment: 'İşlemi gerçekleştiren kullanıcı ID\'si'
    },
    action: {
      type: DataTypes.ENUM(
        'USER_LOGIN',
        'USER_LOGOUT', 
        'USER_CREATED',
        'USER_UPDATED',
        'USER_DELETED',
        'DOCUMENT_CREATED',
        'DOCUMENT_UPDATED',
        'DOCUMENT_DELETED',
        'DOCUMENT_UPLOADED',
        'DOCUMENT_DOWNLOADED',
        'DOCUMENT_VIEWED',
        'SIGN_FLOW_CREATED',
        'SIGN_FLOW_UPDATED',
        'DOCUMENT_SIGNED',
        'DOCUMENT_REJECTED',
        'DOCUMENT_COMMENTED',
        'DOCUMENT_COMPLETED',
        'REMINDER_SENT',
        'EMAIL_SENT',
        'SYSTEM_ERROR',
        'FILE_UPLOAD_ERROR',
        'LOGIN_FAILED',
        'PERMISSION_DENIED'
      ),
      allowNull: false,
      comment: 'Gerçekleştirilen işlem türü'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Açıklama alanı boş olamaz'
        },
        len: {
          args: [1, 2000],
          msg: 'Açıklama en az 1, en fazla 2000 karakter olmalıdır'
        }
      },
      comment: 'İşlem açıklaması'
    },
    level: {
      type: DataTypes.ENUM('INFO', 'WARNING', 'ERROR', 'CRITICAL'),
      allowNull: false,
      defaultValue: 'INFO',
      comment: 'Log seviyesi'
    },
    ipAddress: {
      type: DataTypes.STRING(45),
      allowNull: true,
      validate: {
        isIP: {
          msg: 'Geçerli bir IP adresi olmalıdır'
        }
      },
      comment: 'İşlemin gerçekleştirildiği IP adresi'
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Kullanıcının tarayıcı bilgisi'
    },
    sessionId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      comment: 'Oturum ID\'si'
    },
    requestMethod: {
      type: DataTypes.STRING(10),
      allowNull: true,
      validate: {
        isIn: {
          args: [['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']],
          msg: 'Geçersiz HTTP metodu'
        }
      },
      comment: 'HTTP istek metodu'
    },
    requestUrl: {
      type: DataTypes.STRING(1000),
      allowNull: true,
      comment: 'İstek URL\'si'
    },
    responseStatus: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: {
          args: 100,
          msg: 'Geçersiz HTTP durum kodu'
        },
        max: {
          args: 599,
          msg: 'Geçersiz HTTP durum kodu'
        }
      },
      comment: 'HTTP yanıt durum kodu'
    },
    responseTime: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Yanıt süresi (milisaniye)'
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Hata mesajı (eğer varsa)'
    },
    errorStack: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Hata stack trace (geliştirme ortamı için)'
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Ek log bilgileri (JSON formatında)'
    },
    source: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: 'WEB',
      validate: {
        isIn: {
          args: [['WEB', 'API', 'SYSTEM', 'CRON', 'EMAIL']],
          msg: 'Geçersiz kaynak türü'
        }
      },
      comment: 'Log kaynağı'
    }
  }, {
    tableName: 'logs',
    timestamps: true,
    updatedAt: false, // Log kayıtları güncellenmez
    indexes: [
      {
        fields: ['documentId']
      },
      {
        fields: ['userId']
      },
      {
        fields: ['action']
      },
      {
        fields: ['level']
      },
      {
        fields: ['source']
      },
      {
        fields: ['createdAt']
      },
      {
        fields: ['ipAddress']
      },
      {
        fields: ['responseStatus']
      }
    ]
  });

  // Instance metodları
  Log.prototype.isError = function() {
    return ['ERROR', 'CRITICAL'].includes(this.level);
  };

  Log.prototype.isWarning = function() {
    return this.level === 'WARNING';
  };

  Log.prototype.getFormattedDate = function() {
    return this.createdAt.toLocaleString('tr-TR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  Log.prototype.getResponseTimeFormatted = function() {
    if (!this.responseTime) return 'N/A';
    
    if (this.responseTime < 1000) {
      return `${this.responseTime}ms`;
    } else {
      return `${(this.responseTime / 1000).toFixed(2)}s`;
    }
  };

  // Sınıf metodları
  Log.createUserLog = async function(userId, action, description, metadata = {}) {
    return await this.create({
      userId,
      action,
      description,
      level: 'INFO',
      metadata,
      source: 'WEB'
    });
  };

  Log.createDocumentLog = async function(documentId, userId, action, description, metadata = {}) {
    return await this.create({
      documentId,
      userId,
      action,
      description,
      level: 'INFO',
      metadata,
      source: 'WEB'
    });
  };

  Log.createSystemLog = async function(action, description, level = 'INFO', metadata = {}) {
    return await this.create({
      action,
      description,
      level,
      metadata,
      source: 'SYSTEM'
    });
  };

  Log.createErrorLog = async function(error, req = null, userId = null) {
    const logData = {
      action: 'SYSTEM_ERROR',
      description: error.message || 'Bilinmeyen hata',
      level: 'ERROR',
      errorMessage: error.message,
      errorStack: process.env.NODE_ENV === 'development' ? error.stack : null,
      source: 'SYSTEM'
    };

    if (req) {
      logData.ipAddress = req.ip || req.connection.remoteAddress;
      logData.userAgent = req.get('User-Agent');
      logData.requestMethod = req.method;
      logData.requestUrl = req.originalUrl;
      logData.sessionId = req.sessionID;
    }

    if (userId) {
      logData.userId = userId;
    }

    return await this.create(logData);
  };

  Log.createRequestLog = async function(req, res, responseTime, userId = null) {
    return await this.create({
      userId,
      action: 'API_REQUEST',
      description: `${req.method} ${req.originalUrl}`,
      level: res.statusCode >= 400 ? 'WARNING' : 'INFO',
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent'),
      requestMethod: req.method,
      requestUrl: req.originalUrl,
      responseStatus: res.statusCode,
      responseTime,
      sessionId: req.sessionID,
      source: 'API'
    });
  };

  Log.findByDocument = async function(documentId, limit = 50) {
    return await this.findAll({
      where: { documentId },
      order: [['createdAt', 'DESC']],
      limit,
      include: [
        {
          model: sequelize.models.User,
          attributes: ['id', 'firstName', 'lastName', 'email'],
          required: false
        }
      ]
    });
  };

  Log.findByUser = async function(userId, limit = 50) {
    return await this.findAll({
      where: { userId },
      order: [['createdAt', 'DESC']],
      limit
    });
  };

  Log.findByAction = async function(action, limit = 100) {
    return await this.findAll({
      where: { action },
      order: [['createdAt', 'DESC']],
      limit
    });
  };

  Log.findErrors = async function(startDate = null, endDate = null, limit = 100) {
    const where = {
      level: ['ERROR', 'CRITICAL']
    };

    if (startDate && endDate) {
      where.createdAt = {
        [sequelize.Sequelize.Op.between]: [startDate, endDate]
      };
    } else if (startDate) {
      where.createdAt = {
        [sequelize.Sequelize.Op.gte]: startDate
      };
    }

    return await this.findAll({
      where,
      order: [['createdAt', 'DESC']],
      limit
    });
  };

  Log.getActivityStats = async function(startDate, endDate) {
    return await this.findAll({
      attributes: [
        'action',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      where: {
        createdAt: {
          [sequelize.Sequelize.Op.between]: [startDate, endDate]
        }
      },
      group: ['action'],
      order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']],
      raw: true
    });
  };

  Log.getUserActivityStats = async function(userId, startDate, endDate) {
    return await this.findAll({
      attributes: [
        'action',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      where: {
        userId,
        createdAt: {
          [sequelize.Sequelize.Op.between]: [startDate, endDate]
        }
      },
      group: ['action'],
      order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']],
      raw: true
    });
  };

  Log.cleanOldLogs = async function(daysToKeep = 365) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const deletedCount = await this.destroy({
      where: {
        createdAt: {
          [sequelize.Sequelize.Op.lt]: cutoffDate
        },
        level: 'INFO' // Sadece INFO seviyesindeki logları sil
      }
    });

    console.log(`🧹 ${deletedCount} eski log kaydı temizlendi`);
    return deletedCount;
  };

  return Log;
}; 