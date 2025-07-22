/**
 * Veritabanı Yapılandırma Dosyası
 * MySQL bağlantısı ve Sequelize ORM kurulumu
 */

const { Sequelize } = require('sequelize');
require('dotenv').config();

// Veritabanı bağlantı parametreleri
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  database: process.env.DB_NAME || 'belge_imza_db',
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'AdminReis97',
  dialect: 'mysql',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  define: {
    timestamps: true,
    underscored: false,
    freezeTableName: true,
    charset: 'utf8mb4',
    collate: 'utf8mb4_unicode_ci'
  },
  timezone: '+03:00' // Türkiye saat dilimi
};

// Sequelize örneği oluştur
const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  dbConfig
);

// Veritabanı bağlantısını test et
const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ MySQL veritabanı bağlantısı başarılı');
    return true;
  } catch (error) {
    console.error('❌ Veritabanı bağlantı hatası:', error.message);
    
    // Bağlantı hatası detayları
    if (error.original) {
      switch (error.original.code) {
        case 'ECONNREFUSED':
          console.error('💡 MySQL sunucusu çalışmıyor olabilir');
          break;
        case 'ER_ACCESS_DENIED_ERROR':
          console.error('💡 Kullanıcı adı veya şifre hatalı');
          break;
        case 'ER_BAD_DB_ERROR':
          console.error('💡 Veritabanı bulunamadı, oluşturmanız gerekebilir');
          break;
        default:
          console.error('💡 Beklenmeyen veritabanı hatası');
      }
    }
    
    return false;
  }
};

// Veritabanı oluşturma fonksiyonu (eğer yoksa)
const createDatabaseIfNotExists = async () => {
  const tempSequelize = new Sequelize('', dbConfig.username, dbConfig.password, {
    ...dbConfig,
    database: undefined
  });
  
  try {
    await tempSequelize.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log(`✅ Veritabanı '${dbConfig.database}' hazır`);
    await tempSequelize.close();
  } catch (error) {
    console.error('❌ Veritabanı oluşturma hatası:', error.message);
    await tempSequelize.close();
    throw error;
  }
};

// Tablo senkronizasyon fonksiyonu
const syncDatabase = async (force = false) => {
  try {
    const options = { 
      force, // true ise tabloları siler ve yeniden oluşturur
      alter: !force // true ise mevcut tabloları günceller
    };
    
    await sequelize.sync(options);
    
    if (force) {
      console.log('🔄 Veritabanı tabloları yeniden oluşturuldu');
    } else {
      console.log('✅ Veritabanı tabloları senkronize edildi');
    }
    
    return true;
  } catch (error) {
    console.error('❌ Tablo senkronizasyon hatası:', error.message);
    return false;
  }
};

// Veritabanını başlat
const initializeDatabase = async () => {
  try {
    // Önce veritabanını oluştur
    await createDatabaseIfNotExists();
    
    // Sonra bağlantıyı test et
    const connected = await testConnection();
    if (!connected) {
      throw new Error('Veritabanı bağlantısı kurulamadı');
    }
    
    // Modelleri yükle (modeller oluşturulduktan sonra)
    // await loadModels();
    
    // Geliştirme ortamında tabloları senkronize et
    if (process.env.NODE_ENV === 'development') {
      await syncDatabase(false);
    }
    
    console.log('🚀 Veritabanı başarıyla başlatıldı');
    return true;
    
  } catch (error) {
    console.error('❌ Veritabanı başlatma hatası:', error.message);
    throw error;
  }
};

module.exports = {
  sequelize,
  testConnection,
  createDatabaseIfNotExists,
  syncDatabase,
  initializeDatabase,
  Sequelize
}; 