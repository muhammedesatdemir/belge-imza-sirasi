/**
 * Model Index Dosyası
 * Tüm modelleri yükler ve aralarındaki ilişkileri tanımlar
 */

const { sequelize } = require('../config/database');

// Modelleri import et
const User = require('./User')(sequelize);
const Document = require('./Document')(sequelize);
const SignFlow = require('./SignFlow')(sequelize);
const Log = require('./Log')(sequelize);

// Model ilişkilerini tanımla

// User - Document ilişkileri
User.hasMany(Document, {
  foreignKey: 'createdBy',
  as: 'createdDocuments',
  onDelete: 'CASCADE'
});

Document.belongsTo(User, {
  foreignKey: 'createdBy',
  as: 'creator',
  onDelete: 'CASCADE'
});

// Document - User (currentSigner) ilişkisi
User.hasMany(Document, {
  foreignKey: 'currentSignerId',
  as: 'pendingDocuments',
  onDelete: 'SET NULL'
});

Document.belongsTo(User, {
  foreignKey: 'currentSignerId',
  as: 'currentSigner',
  onDelete: 'SET NULL'
});

// Document - SignFlow ilişkileri
Document.hasMany(SignFlow, {
  foreignKey: 'documentId',
  as: 'signFlows',
  onDelete: 'CASCADE'
});

SignFlow.belongsTo(Document, {
  foreignKey: 'documentId',
  as: 'document',
  onDelete: 'CASCADE'
});

// User - SignFlow ilişkileri
User.hasMany(SignFlow, {
  foreignKey: 'userId',
  as: 'signFlows',
  onDelete: 'CASCADE'
});

SignFlow.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user',
  onDelete: 'CASCADE'
});

// Document - Log ilişkileri
Document.hasMany(Log, {
  foreignKey: 'documentId',
  as: 'logs',
  onDelete: 'CASCADE'
});

Log.belongsTo(Document, {
  foreignKey: 'documentId',
  as: 'document',
  onDelete: 'CASCADE'
});

// User - Log ilişkileri
User.hasMany(Log, {
  foreignKey: 'userId',
  as: 'logs',
  onDelete: 'SET NULL'
});

Log.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user',
  onDelete: 'SET NULL'
});

// Model sınıflarını sequelize'e kaydet
sequelize.models = {
  User,
  Document,
  SignFlow,
  Log
};

// Veritabanı senkronizasyon ve başlatma fonksiyonları
const syncModels = async (options = {}) => {
  try {
    console.log('🔄 Veritabanı modelleri senkronize ediliyor...');
    
    await sequelize.sync(options);
    
    if (options.force) {
      console.log('🔄 Tüm tablolar yeniden oluşturuldu');
    } else if (options.alter) {
      console.log('✅ Tablolar güncellendi');
    } else {
      console.log('✅ Tablolar senkronize edildi');
    }
    
    return true;
  } catch (error) {
    console.error('❌ Model senkronizasyon hatası:', error.message);
    throw error;
  }
};

// Test verisi oluşturma fonksiyonu
const createTestData = async () => {
  try {
    console.log('📊 Test verisi oluşturuluyor...');
    
    // Test kullanıcıları oluştur
    const testUsers = await User.bulkCreate([
      {
        firstName: 'Ahmet',
        lastName: 'Yılmaz',
        email: 'ahmet.yilmaz@kurum.gov.tr',
        password: '123456',
        role: 'Yönetici',
        title: 'Müdür',
        department: 'Bilgi İşlem',
        phone: '+90 312 555 1234',
        isActive: true
      },
      {
        firstName: 'Fatma',
        lastName: 'Kaya',
        email: 'fatma.kaya@kurum.gov.tr',
        password: '123456',
        role: 'Hazırlayan',
        title: 'Uzman',
        department: 'İnsan Kaynakları',
        phone: '+90 312 555 1235',
        isActive: true
      },
      {
        firstName: 'Mehmet',
        lastName: 'Demir',
        email: 'mehmet.demir@kurum.gov.tr',
        password: '123456',
        role: 'İmzalayan',
        title: 'Başuzman',
        department: 'Mali İşler',
        phone: '+90 312 555 1236',
        isActive: true
      }
    ], {
      ignoreDuplicates: true,
      individualHooks: true // Şifre hash'leme için gerekli
    });

    console.log(`✅ ${testUsers.length} test kullanıcısı oluşturuldu`);

    // Test belgeleri oluştur (sadece kullanıcılar varsa)
    if (testUsers.length > 0) {
      const testDocuments = await Document.bulkCreate([
        {
          title: 'Kurum Yönetmelik Taslağı 2024',
          description: 'Kurumun yeni yönetmelik taslağı inceleme ve imza sürecinde',
          documentNumber: 'YÖN-2024-001',
          filePath: '/uploads/test/yonetmelik-taslagi.pdf',
          fileName: 'yonetmelik-taslagi.pdf',
          fileSize: 1024000,
          mimeType: 'application/pdf',
          status: 'İmzalanıyor',
          priority: 'Yüksek',
          deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 gün sonra
          createdBy: testUsers[1].id, // Fatma Kaya (Hazırlayan)
          currentSignerId: testUsers[2].id // Mehmet Demir (İmzalayan)
        },
        {
          title: 'Bütçe Raporu Onay Formu',
          description: '2024 yılı bütçe raporu onay sürecinde',
          documentNumber: 'BTÇ-2024-005',
          filePath: '/uploads/test/butce-raporu.pdf',
          fileName: 'butce-raporu.pdf',
          fileSize: 512000,
          mimeType: 'application/pdf',
          status: 'Taslak',
          priority: 'Normal',
          deadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 gün sonra
          createdBy: testUsers[1].id // Fatma Kaya (Hazırlayan)
        }
      ], {
        ignoreDuplicates: true
      });

      console.log(`✅ ${testDocuments.length} test belgesi oluşturuldu`);

      // Test imza sıraları oluştur
      if (testDocuments.length > 0) {
        const testSignFlows = await SignFlow.bulkCreate([
          {
            documentId: testDocuments[0].id,
            userId: testUsers[2].id, // Mehmet Demir
            order: 1,
            status: 'Bekliyor',
            isRequired: true,
            canSkip: false,
            deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
          },
          {
            documentId: testDocuments[0].id,
            userId: testUsers[0].id, // Ahmet Yılmaz (Müdür)
            order: 2,
            status: 'Bekliyor',
            isRequired: true,
            canSkip: false,
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          }
        ], {
          ignoreDuplicates: true
        });

        console.log(`✅ ${testSignFlows.length} test imza sırası oluşturuldu`);
      }

      // Test log kayıtları oluştur
      await Log.bulkCreate([
        {
          userId: testUsers[1].id,
          action: 'USER_LOGIN',
          description: 'Fatma Kaya sisteme giriş yaptı',
          level: 'INFO',
          ipAddress: '192.168.1.100',
          source: 'WEB'
        },
        {
          documentId: testDocuments[0].id,
          userId: testUsers[1].id,
          action: 'DOCUMENT_CREATED',
          description: 'Kurum Yönetmelik Taslağı 2024 belgesi oluşturuldu',
          level: 'INFO',
          ipAddress: '192.168.1.100',
          source: 'WEB'
        },
        {
          documentId: testDocuments[0].id,
          userId: testUsers[1].id,
          action: 'SIGN_FLOW_CREATED',
          description: 'İmza sırası oluşturuldu',
          level: 'INFO',
          ipAddress: '192.168.1.100',
          source: 'WEB'
        }
      ], {
        ignoreDuplicates: true
      });

      console.log('✅ Test log kayıtları oluşturuldu');
    }
    
    console.log('🎉 Test verisi başarıyla oluşturuldu!');
    
    // Kullanıcı bilgilerini göster
    console.log('\n📝 Test Kullanıcı Bilgileri:');
    console.log('==========================');
    testUsers.forEach((user, index) => {
      console.log(`${index + 1}. ${user.getFullName()}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Rol: ${user.role}`);
      console.log(`   Şifre: 123456`);
      console.log('');
    });
    
    return true;
  } catch (error) {
    console.error('❌ Test verisi oluşturma hatası:', error.message);
    throw error;
  }
};

// Modellerin doğrulanması
const validateModels = async () => {
  try {
    console.log('🔍 Model doğrulaması yapılıyor...');
    
    const modelNames = Object.keys(sequelize.models);
    console.log(`📋 Yüklenen modeller: ${modelNames.join(', ')}`);
    
    // Her modelin varlığını kontrol et
    for (const modelName of modelNames) {
      const model = sequelize.models[modelName];
      const tableName = model.tableName;
      
      try {
        await model.findOne({ limit: 1 });
        console.log(`✅ ${modelName} modeli (${tableName} tablosu) çalışıyor`);
      } catch (error) {
        console.log(`❌ ${modelName} modeli hatası:`, error.message);
      }
    }
    
    console.log('✅ Model doğrulaması tamamlandı');
    return true;
  } catch (error) {
    console.error('❌ Model doğrulama hatası:', error.message);
    return false;
  }
};

module.exports = {
  sequelize,
  models: {
    User,
    Document,
    SignFlow,
    Log
  },
  syncModels,
  createTestData,
  validateModels
}; 