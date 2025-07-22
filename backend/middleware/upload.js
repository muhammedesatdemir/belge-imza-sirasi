/**
 * File Upload Middleware
 * PDF dosya yükleme ve güvenlik kontrolleri
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Upload dizinini oluştur
const uploadDir = path.join(__dirname, '../uploads');
const documentsDir = path.join(uploadDir, 'documents');
const tempDir = path.join(uploadDir, 'temp');

// Dizinleri oluştur
[uploadDir, documentsDir, tempDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`📁 Upload dizini oluşturuldu: ${dir}`);
  }
});

/**
 * Dosya güvenlik kontrolleri
 */
const fileSecurityCheck = {
  // Güvenli dosya uzantıları
  allowedExtensions: ['.pdf'],
  
  // İzin verilen MIME tipleri
  allowedMimeTypes: ['application/pdf'],
  
  // Maksimum dosya boyutu (10MB)
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024,
  
  // Zararlı dosya imzaları (Magic numbers)
  maliciousSignatures: [
    'PK', // ZIP dosyaları (potansiyel script içerebilir)
    'MZ', // Windows executable
    '#!/', // Script dosyaları
    '<?php', // PHP script
    '<script', // JavaScript
  ],

  // Dosya uzantısını kontrol et
  checkExtension: (filename) => {
    const ext = path.extname(filename).toLowerCase();
    return fileSecurityCheck.allowedExtensions.includes(ext);
  },

  // MIME tipini kontrol et
  checkMimeType: (mimetype) => {
    return fileSecurityCheck.allowedMimeTypes.includes(mimetype);
  },

  // Dosya boyutunu kontrol et
  checkFileSize: (size) => {
    return size <= fileSecurityCheck.maxFileSize;
  },

  // Dosya içeriğini kontrol et
  checkFileContent: (buffer) => {
    const header = buffer.slice(0, 1024).toString('ascii');
    
    // PDF magic number kontrolü (%PDF)
    if (!buffer.slice(0, 4).toString() === '%PDF') {
      return false;
    }
    
    // Zararlı script kontrolü
    for (const signature of fileSecurityCheck.maliciousSignatures) {
      if (header.includes(signature)) {
        return false;
      }
    }
    
    return true;
  }
};

/**
 * Multer Storage Konfigürasyonu
 */
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Geçici dizine kaydet, sonra taşınacak
    cb(null, tempDir);
  },
  
  filename: (req, file, cb) => {
    // Güvenli dosya adı oluştur
    const timestamp = Date.now();
    const randomBytes = crypto.randomBytes(6).toString('hex');
    const sanitizedOriginalName = file.originalname
      .replace(/[^a-zA-Z0-9._-]/g, '_') // Özel karakterleri temizle
      .substring(0, 100); // Maximum 100 karakter
    
    const fileName = `${timestamp}_${randomBytes}_${sanitizedOriginalName}`;
    
    // Dosya bilgilerini request'e ekle
    req.uploadInfo = {
      originalName: file.originalname,
      fileName: fileName,
      timestamp: timestamp
    };
    
    cb(null, fileName);
  }
});

/**
 * Dosya Filtresi
 */
const fileFilter = (req, file, cb) => {
  try {
    // Dosya uzantısı kontrolü
    if (!fileSecurityCheck.checkExtension(file.originalname)) {
      return cb(new Error('Sadece PDF dosyaları kabul edilir'), false);
    }
    
    // MIME tip kontrolü
    if (!fileSecurityCheck.checkMimeType(file.mimetype)) {
      return cb(new Error('Geçersiz dosya tipi. Sadece PDF dosyaları yükleyebilirsiniz'), false);
    }
    
    // Dosya adı güvenlik kontrolü
    const dangerousChars = /[<>:"/\\|?*\x00-\x1f]/;
    if (dangerousChars.test(file.originalname)) {
      return cb(new Error('Dosya adında güvenli olmayan karakterler bulundu'), false);
    }
    
    cb(null, true);
  } catch (error) {
    cb(error, false);
  }
};

/**
 * Multer Instance
 */
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: fileSecurityCheck.maxFileSize,
    files: 1, // Tek dosya
    fields: 10, // Maksimum form field sayısı
  }
});

/**
 * PDF Upload Middleware
 */
const uploadPDF = upload.single('document');

/**
 * Dosya İçerik Doğrulama Middleware'i
 */
const validateFileContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Dosya yüklenmedi'
      });
    }
    
    const filePath = req.file.path;
    
    // Dosyayı oku ve içeriğini kontrol et
    const fileBuffer = fs.readFileSync(filePath);
    
    // Dosya boyutu kontrolü
    if (!fileSecurityCheck.checkFileSize(fileBuffer.length)) {
      fs.unlinkSync(filePath); // Geçici dosyayı sil
      return res.status(400).json({
        success: false,
        message: `Dosya boyutu çok büyük. Maksimum ${Math.round(fileSecurityCheck.maxFileSize / (1024 * 1024))}MB olmalıdır`
      });
    }
    
    // İçerik güvenlik kontrolü
    if (!fileSecurityCheck.checkFileContent(fileBuffer)) {
      fs.unlinkSync(filePath); // Geçici dosyayı sil
      return res.status(400).json({
        success: false,
        message: 'Dosya içeriği güvenlik kontrolünden geçemedi'
      });
    }
    
    // Dosya bilgilerini request'e ekle
    req.file.validatedSize = fileBuffer.length;
    req.file.contentValidated = true;
    
    next();
  } catch (error) {
    // Hata durumunda geçici dosyayı temizle
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        console.error('Temp file cleanup error:', unlinkError.message);
      }
    }
    
    console.error('File validation error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Dosya doğrulama hatası'
    });
  }
};

/**
 * Dosyayı Kalıcı Konuma Taşıma Middleware'i
 */
const moveToFinalLocation = async (req, res, next) => {
  try {
    if (!req.file || !req.file.contentValidated) {
      return next();
    }
    
    const tempPath = req.file.path;
    const fileName = req.file.filename;
    
    // Yıl/ay klasör yapısı oluştur
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    
    const yearDir = path.join(documentsDir, String(year));
    const monthDir = path.join(yearDir, month);
    
    // Klasörleri oluştur
    [yearDir, monthDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });
    
    const finalPath = path.join(monthDir, fileName);
    const relativePath = path.relative(uploadDir, finalPath);
    
    // Dosyayı taşı
    fs.renameSync(tempPath, finalPath);
    
    // Dosya bilgilerini güncelle
    req.file.finalPath = finalPath;
    req.file.relativePath = relativePath;
    req.file.webPath = `/uploads/${relativePath.replace(/\\/g, '/')}`;
    
    next();
  } catch (error) {
    console.error('File move error:', error.message);
    
    // Hata durumunda dosyaları temizle
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        console.error('Cleanup error:', unlinkError.message);
      }
    }
    
    return res.status(500).json({
      success: false,
      message: 'Dosya kaydetme hatası'
    });
  }
};

/**
 * Upload Error Handler
 */
const handleUploadError = (err, req, res, next) => {
  // Multer hataları
  if (err instanceof multer.MulterError) {
    switch (err.code) {
      case 'LIMIT_FILE_SIZE':
        return res.status(400).json({
          success: false,
          message: `Dosya boyutu çok büyük. Maksimum ${Math.round(fileSecurityCheck.maxFileSize / (1024 * 1024))}MB olmalıdır`
        });
      case 'LIMIT_FILE_COUNT':
        return res.status(400).json({
          success: false,
          message: 'Aynı anda sadece bir dosya yükleyebilirsiniz'
        });
      case 'LIMIT_UNEXPECTED_FILE':
        return res.status(400).json({
          success: false,
          message: 'Beklenmeyen dosya alanı'
        });
      default:
        return res.status(400).json({
          success: false,
          message: 'Dosya yükleme hatası: ' + err.message
        });
    }
  }
  
  // Özel hataların işlenmesi
  if (err.message.includes('PDF') || err.message.includes('dosya')) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  
  // Genel hata
  console.error('Upload error:', err);
  return res.status(500).json({
    success: false,
    message: 'Dosya yükleme sırasında bir hata oluştu'
  });
};

/**
 * Dosya Silme Utility
 */
const deleteFile = (filePath) => {
  return new Promise((resolve, reject) => {
    if (!filePath) {
      return resolve();
    }
    
    // Güvenlik kontrolü - sadece uploads klasörü altındaki dosyalar
    if (!filePath.includes('/uploads/') && !filePath.includes('\\uploads\\')) {
      return reject(new Error('Güvenli olmayan dosya yolu'));
    }
    
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(uploadDir, filePath);
    
    fs.unlink(fullPath, (err) => {
      if (err && err.code !== 'ENOENT') {
        console.error('File deletion error:', err.message);
        return reject(err);
      }
      resolve();
    });
  });
};

/**
 * Upload Dizini Temizleme
 */
const cleanupTempFiles = async (maxAge = 24 * 60 * 60 * 1000) => { // 24 saat
  try {
    const files = fs.readdirSync(tempDir);
    const now = Date.now();
    let deletedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(tempDir, file);
      const stats = fs.statSync(filePath);
      
      if (now - stats.mtime.getTime() > maxAge) {
        fs.unlinkSync(filePath);
        deletedCount++;
      }
    }
    
    console.log(`🧹 ${deletedCount} geçici dosya temizlendi`);
    return deletedCount;
  } catch (error) {
    console.error('Temp cleanup error:', error.message);
    throw error;
  }
};

module.exports = {
  // Middleware'ler
  uploadPDF,
  validateFileContent,
  moveToFinalLocation,
  handleUploadError,
  
  // Utility'ler
  deleteFile,
  cleanupTempFiles,
  fileSecurityCheck,
  
  // Konfigürasyon
  uploadDir,
  documentsDir,
  tempDir
}; 