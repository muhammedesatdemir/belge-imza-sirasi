/**
 * Veritabanı Setup Script
 * Tabloları oluşturur ve test verilerini ekler
 */

const { sequelize, syncModels, createTestData, validateModels } = require('../models');
const { initializeDatabase } = require('../config/database');

const setupDatabase = async () => {
  try {
    console.log('🚀 Veritabanı kurulumu başlatılıyor...');
    
    // Veritabanı bağlantısını başlat
    await initializeDatabase();
    
    // Tabloları senkronize et (ALTER modunda)
    await syncModels({ alter: true });
    
    // Model doğrulaması yap
    await validateModels();
    
    // Test verilerini oluştur
    await createTestData();
    
    console.log('🎉 Veritabanı kurulumu başarıyla tamamlandı!');
    
  } catch (error) {
    console.error('❌ Kurulum hatası:', error);
  } finally {
    await sequelize.close();
    process.exit(0);
  }
};

// Script doğrudan çalıştırılırsa
if (require.main === module) {
  setupDatabase();
}

module.exports = setupDatabase;
