/**
 * Logging Middleware
 * HTTP isteklerini ve sistem aktivitelerini loglama middleware'leri
 */

const { models } = require('../models');
const { Log } = models;

/**
 * HTTP İstek Loglama Middleware'i
 * Tüm API isteklerini otomatik olarak loglar
 */
const requestLogger = (req, res, next) => {
  const startTime = Date.now();
  
  // Orijinal response.json metodunu kaydet
  const originalJson = res.json;
  const originalEnd = res.end;
  
  // Response body'yi yakalamak için
  let responseBody = null;
  
  // res.json metodunu override et
  res.json = function(data) {
    responseBody = data;
    return originalJson.call(this, data);
  };
  
  // res.end metodunu override et
  res.end = function(chunk, encoding) {
    const responseTime = Date.now() - startTime;
    
    // Asenkron olarak log kaydı oluştur
    setImmediate(async () => {
      try {
        // Sensitive bilgileri filtreleme
        const filteredBody = filterSensitiveData(req.body);
        const filteredResponse = filterSensitiveData(responseBody);
        
        // Log verisini hazırla
        const logData = {
          action: 'API_REQUEST',
          description: `${req.method} ${req.originalUrl}`,
          level: res.statusCode >= 400 ? (res.statusCode >= 500 ? 'ERROR' : 'WARNING') : 'INFO',
          ipAddress: getClientIp(req),
          userAgent: req.get('User-Agent'),
          sessionId: req.sessionID || null,
          requestMethod: req.method,
          requestUrl: req.originalUrl,
          responseStatus: res.statusCode,
          responseTime,
          source: 'API',
          metadata: {
            requestHeaders: filterHeaders(req.headers),
            requestBody: filteredBody,
            responseBody: filteredResponse,
            params: req.params,
            query: req.query,
            contentLength: res.get('content-length') || chunk?.length || 0
          }
        };
        
        // Kullanıcı varsa userId'yi ekle
        if (req.user) {
          logData.userId = req.user.id;
        }
        
        // Log kaydını oluştur
        await Log.create(logData);
        
      } catch (error) {
        console.error('Request logging error:', error.message);
      }
    });
    
    return originalEnd.call(this, chunk, encoding);
  };
  
  next();
};

/**
 * User Activity Logger
 * Kullanıcı aktivitelerini özel olarak loglar
 */
const logUserActivity = (action, description) => {
  return async (req, res, next) => {
    try {
      // Middleware'den sonra log oluştur
      res.on('finish', async () => {
        try {
          if (req.user && res.statusCode < 400) {
            await Log.createUserLog(
              req.user.id,
              action,
              description || `${req.user.getFullName()} - ${action}`,
              {
                endpoint: req.originalUrl,
                method: req.method,
                ipAddress: getClientIp(req),
                userAgent: req.get('User-Agent')
              }
            );
          }
        } catch (error) {
          console.error('User activity logging error:', error.message);
        }
      });
      
      next();
    } catch (error) {
      console.error('User activity middleware error:', error.message);
      next();
    }
  };
};

/**
 * Document Activity Logger
 * Belge ile ilgili aktiviteleri loglar
 */
const logDocumentActivity = (action, getDescription) => {
  return async (req, res, next) => {
    try {
      res.on('finish', async () => {
        try {
          if (req.user && res.statusCode < 400) {
            const documentId = req.params.documentId || req.params.id || req.body.documentId;
            const description = typeof getDescription === 'function' 
              ? getDescription(req, res) 
              : getDescription;
            
            if (documentId) {
              await Log.createDocumentLog(
                documentId,
                req.user.id,
                action,
                description,
                {
                  endpoint: req.originalUrl,
                  method: req.method,
                  ipAddress: getClientIp(req),
                  userAgent: req.get('User-Agent')
                }
              );
            }
          }
        } catch (error) {
          console.error('Document activity logging error:', error.message);
        }
      });
      
      next();
    } catch (error) {
      console.error('Document activity middleware error:', error.message);
      next();
    }
  };
};

/**
 * Error Logger
 * Hataları otomatik olarak loglar
 */
const errorLogger = (err, req, res, next) => {
  setImmediate(async () => {
    try {
      await Log.createErrorLog(err, req, req.user?.id);
    } catch (logError) {
      console.error('Error logging failed:', logError.message);
    }
  });
  
  next(err);
};

/**
 * Security Event Logger
 * Güvenlik olaylarını loglar
 */
const logSecurityEvent = (eventType, description, level = 'WARNING') => {
  return async (req, res, next) => {
    try {
      setImmediate(async () => {
        try {
          await Log.create({
            userId: req.user?.id || null,
            action: eventType,
            description,
            level,
            ipAddress: getClientIp(req),
            userAgent: req.get('User-Agent'),
            requestMethod: req.method,
            requestUrl: req.originalUrl,
            source: 'SECURITY',
            metadata: {
              timestamp: new Date().toISOString(),
              headers: filterHeaders(req.headers),
              suspiciousActivity: true
            }
          });
        } catch (error) {
          console.error('Security event logging error:', error.message);
        }
      });
      
      next();
    } catch (error) {
      console.error('Security event middleware error:', error.message);
      next();
    }
  };
};

/**
 * Rate Limit Event Logger
 * Rate limit aşımlarını loglar
 */
const logRateLimitExceeded = async (req, res) => {
  try {
    await Log.create({
      userId: req.user?.id || null,
      action: 'RATE_LIMIT_EXCEEDED',
      description: `Rate limit aşıldı: ${req.method} ${req.originalUrl}`,
      level: 'WARNING',
      ipAddress: getClientIp(req),
      userAgent: req.get('User-Agent'),
      requestMethod: req.method,
      requestUrl: req.originalUrl,
      responseStatus: 429,
      source: 'SECURITY',
      metadata: {
        rateLimitKey: req.rateLimitKey || 'unknown',
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Rate limit logging error:', error.message);
  }
};

/**
 * Yardımcı Fonksiyonlar
 */

// Gerçek client IP'sini al
const getClientIp = (req) => {
  return req.ip || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress ||
         (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
         req.headers['x-forwarded-for']?.split(',')[0] ||
         req.headers['x-real-ip'] ||
         'unknown';
};

// Hassas verileri filtrele
const filterSensitiveData = (data) => {
  if (!data || typeof data !== 'object') return data;
  
  const sensitiveFields = [
    'password', 'token', 'authorization', 'secret', 'key',
    'oldPassword', 'newPassword', 'confirmPassword'
  ];
  
  const filtered = { ...data };
  
  for (const field of sensitiveFields) {
    if (field in filtered) {
      filtered[field] = '[FILTERED]';
    }
  }
  
  return filtered;
};

// Request headers'ı filtrele
const filterHeaders = (headers) => {
  const sensitiveHeaders = [
    'authorization', 'cookie', 'x-api-key', 'x-auth-token'
  ];
  
  const filtered = { ...headers };
  
  for (const header of sensitiveHeaders) {
    if (header in filtered) {
      filtered[header] = '[FILTERED]';
    }
  }
  
  return filtered;
};

/**
 * Log Temizleme Utility
 * Eski logları temizlemek için kullanılır
 */
const cleanOldLogs = async (daysToKeep = 365) => {
  try {
    console.log('🧹 Eski log kayıtları temizleniyor...');
    const deletedCount = await Log.cleanOldLogs(daysToKeep);
    console.log(`✅ ${deletedCount} eski log kaydı temizlendi`);
    return deletedCount;
  } catch (error) {
    console.error('❌ Log temizleme hatası:', error.message);
    throw error;
  }
};

/**
 * Log İstatistikleri
 */
const getLogStats = async (days = 7) => {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const endDate = new Date();
    
    const stats = await Log.getActivityStats(startDate, endDate);
    
    return {
      period: `${days} gün`,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      totalLogs: stats.reduce((sum, stat) => sum + parseInt(stat.count), 0),
      breakdown: stats
    };
  } catch (error) {
    console.error('Log stats error:', error.message);
    throw error;
  }
};

module.exports = {
  // Ana middleware'ler
  requestLogger,
  errorLogger,
  
  // Activity logger'lar
  logUserActivity,
  logDocumentActivity,
  logSecurityEvent,
  logRateLimitExceeded,
  
  // Utility'ler
  cleanOldLogs,
  getLogStats,
  getClientIp,
  filterSensitiveData
}; 