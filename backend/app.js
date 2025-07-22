/**
 * Ana Express.js Uygulama Dosyası
 * Belge İmza Süreci Yönetim Sistemi - Backend API
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

// Veritabanı bağlantısı
const { sequelize } = require('./config/database');

// Route dosyaları
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const documentRoutes = require('./routes/documentRoutes');
const signFlowRoutes = require('./routes/signFlowRoutes');

// Express uygulaması oluştur
const app = express();

// Güvenlik middleware'leri
app.use(helmet());

// CORS yapılandırması
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3001',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting - DDoS koruması
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 dakika
  max: 100, // IP başına maksimum 100 istek
  message: 'Çok fazla istek gönderildi, lütfen daha sonra tekrar deneyin.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Loglama middleware'i
app.use(morgan('combined'));

// Body parser middleware'leri
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Statik dosya sunumu (yüklenmiş belgeler için)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Belge İmza Sistemi API çalışıyor',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/sign-flows', signFlowRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint bulunamadı',
    requestedUrl: req.originalUrl
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Hata detayı:', err);
  
  // Sequelize validation hatası
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Doğrulama hatası',
      errors: err.errors.map(e => e.message)
    });
  }
  
  // JWT hatası
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Geçersiz token'
    });
  }
  
  // Multer dosya upload hatası
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: 'Dosya boyutu çok büyük'
    });
  }
  
  // Genel hata
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Sunucu hatası',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Veritabanı bağlantısı ve sunucu başlatma
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Veritabanı bağlantısını test et
    await sequelize.authenticate();
    console.log('✅ Veritabanı bağlantısı başarılı');
    
    // Tabloları senkronize et (geliştirme ortamı için)
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: true });
      console.log('✅ Veritabanı tabloları senkronize edildi');
    }
    
    // Sunucuyu başlat
    app.listen(PORT, () => {
      console.log(`🚀 Server ${PORT} portunda çalışıyor`);
      console.log(`📚 API Dokümantasyonu: http://localhost:${PORT}/health`);
    });
    
  } catch (error) {
    console.error('❌ Sunucu başlatma hatası:', error);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 SIGTERM sinyali alındı, sunucu kapatılıyor...');
  await sequelize.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 SIGINT sinyali alındı, sunucu kapatılıyor...');
  await sequelize.close();
  process.exit(0);
});

// Sunucuyu başlat
startServer();

module.exports = app; 