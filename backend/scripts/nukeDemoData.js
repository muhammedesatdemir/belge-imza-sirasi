/**
 * Demo Verileri Temizleme Script'i
 * Geliştirme ortamı için tüm belgeleri temizler
 * 
 * Kullanım: npm run nuke-demo
 */

const { sequelize, models } = require('../models');
const { Document, SignFlow, User, Log } = models;

async function nukeDemoData() {
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ Bu script production ortamında çalıştırılamaz!');
    process.exit(1);
  }

  try {
    console.log('🧹 Demo veriler temizleniyor...');
    
    // Foreign key kısıtlamalarını geçici olarak devre dışı bırak
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
    
    // Tabloları sırayla temizle (ilişki sırasına göre)
    await SignFlow.destroy({ where: {}, truncate: true });
    await Log.destroy({ where: {}, truncate: true });
    await Document.destroy({ where: {}, truncate: true });
    
    // Foreign key kısıtlamalarını tekrar aktif et
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
    
    console.log('✅ Tüm demo veriler temizlendi!');
    console.log('📊 Yeni veriler için: npm run seed');
    
  } catch (error) {
    console.error('❌ Demo veri temizleme hatası:', error);
  } finally {
    await sequelize.close();
    process.exit(0);
  }
}

// PostgreSQL versiyonu
async function nukeDemoDataPostgreSQL() {
  try {
    await sequelize.query('BEGIN');
    await sequelize.query('TRUNCATE TABLE sign_flows, logs, documents RESTART IDENTITY CASCADE');
    await sequelize.query('COMMIT');
    console.log('✅ PostgreSQL demo veriler temizlendi!');
  } catch (error) {
    await sequelize.query('ROLLBACK');
    throw error;
  }
}

// SQLite versiyonu
async function nukeDemoDataSQLite() {
  try {
    await SignFlow.destroy({ where: {} });
    await Log.destroy({ where: {} });
    await Document.destroy({ where: {} });
    await sequelize.query('VACUUM');
    console.log('✅ SQLite demo veriler temizlendi!');
  } catch (error) {
    throw error;
  }
}

// Veritabanı tipine göre uygun fonksiyonu çağır
const dbDialect = sequelize.getDialect();

switch (dbDialect) {
  case 'postgres':
    nukeDemoDataPostgreSQL();
    break;
  case 'sqlite':
    nukeDemoDataSQLite();
    break;
  case 'mysql':
  case 'mariadb':
  default:
    nukeDemoData();
    break;
}

module.exports = { nukeDemoData };
