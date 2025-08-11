/**
 * Test Kullanıcıları Oluşturma Script
 * Backend test verilerini oluşturur
 */

const bcrypt = require('bcryptjs');
const { models } = require('../models');
const { User } = models;

const testUsers = [
  {
    email: 'admin@kurum.gov.tr',
    password: 'admin123',
    firstName: 'Sistem',
    lastName: 'Yöneticisi',
    role: 'administrator',
    department: 'Bilgi İşlem',
    title: 'Sistem Yöneticisi',
    phone: '+90 312 123 45 67',
    isActive: true
  },
  {
    email: 'preparer@kurum.gov.tr',
    password: 'prep123',
    firstName: 'Ahmet',
    lastName: 'Hazırlayan',
    role: 'preparer',
    department: 'İnsan Kaynakları',
    title: 'Uzman',
    phone: '+90 312 123 45 68',
    isActive: true
  },
  {
    email: 'signer@kurum.gov.tr',
    password: 'sign123',
    firstName: 'Mehmet',
    lastName: 'İmzalayan',
    role: 'signer',
    department: 'Müdürlük',
    title: 'Müdür',
    phone: '+90 312 123 45 69',
    isActive: true
  },
  {
    email: 'reviewer@kurum.gov.tr',
    password: 'review123',
    firstName: 'Ayşe',
    lastName: 'İnceleyici',
    role: 'reviewer',
    department: 'Hukuk Müşavirliği',
    title: 'Hukuk Müşaviri',
    phone: '+90 312 123 45 70',
    isActive: true
  }
];

const createTestUsers = async () => {
  try {
    console.log('🚀 Test kullanıcıları oluşturuluyor...');

    // Mevcut test kullanıcılarını sil
    await User.destroy({
      where: {
        email: testUsers.map(user => user.email)
      }
    });

    // Yeni test kullanıcılarını oluştur
    for (const userData of testUsers) {
      // Şifreyi hash'le
      const hashedPassword = await bcrypt.hash(userData.password, 12);
      
      // Kullanıcıyı oluştur
      const user = await User.create({
        ...userData,
        password: hashedPassword
      });

      console.log(`✅ Kullanıcı oluşturuldu: ${user.email} (${user.role})`);
    }

    console.log('🎉 Tüm test kullanıcıları başarıyla oluşturuldu!');
    console.log('\n📋 Giriş Bilgileri:');
    testUsers.forEach(user => {
      console.log(`${user.role.toUpperCase()}: ${user.email} / ${user.password}`);
    });

  } catch (error) {
    console.error('❌ Hata:', error);
  }
};

module.exports = createTestUsers;

// Script doğrudan çalıştırılırsa
if (require.main === module) {
  createTestUsers().then(() => {
    process.exit(0);
  }).catch(error => {
    console.error(error);
    process.exit(1);
  });
} 