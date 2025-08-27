# Kurum İçi Belge İmza Süreci Yönetim Sistemi

## 📋 Proje Hakkında

Bu proje, **Türkiye Cumhuriyeti Cumhurbaşkanlığı İletişim Başkanlığı Bilgi İşlem Dairesi**'nde gerçekleştirilen staj sürecinde geliştirilmiştir. Sistem, kamu kurumlarında belgelerin kim tarafından ne zaman imzalanacağını belirleyen, imza sırasını yöneten ve belge sürecini dijitalleştiren bir uygulamadır.

### 🎯 Staj Süreci Detayları
- **Kurum**: Türkiye Cumhuriyeti Cumhurbaşkanlığı İletişim Başkanlığı
- **Birim**: Bilgi İşlem Dairesi
- **Proje Türü**: Staj Projesi
- **Geliştirme Süresi**: Staj süresi boyunca
- **Hedef**: Kamu kurumlarında dijital dönüşüm süreçlerine katkı sağlamak

### 🏛️ Proje Amacı
Bu sistem, geleneksel kağıt tabanlı belge imza süreçlerini dijital ortama taşıyarak:
- İmza süreçlerini hızlandırır
- Belge takibini kolaylaştırır
- Şeffaflık ve hesap verebilirliği artırır
- Kamu kaynaklarının verimli kullanımını sağlar
- Çevre dostu çözümler sunar

## 🏗️ Teknolojiler

### Backend
- **Node.js** + **Express.js**
- **MySQL** veritabanı
- **Sequelize** ORM
- **JWT** kimlik doğrulama
- **Nodemailer** e-posta bildirimleri
- **Multer** dosya yükleme

### Frontend
- **React** + **Tailwind CSS**
- **React PDF** PDF önizleme
- **Axios** API çağrıları

## 📁 Proje Yapısı

```
belge_imza_sirasi_yonetimi/
├── backend/                 # Node.js API
│   ├── config/             # Veritabanı ve uygulama yapılandırması
│   ├── controllers/        # İş mantığı kontrolcüleri
│   ├── middleware/         # Middleware fonksiyonları
│   ├── models/            # Sequelize veritabanı modelleri
│   ├── routes/            # API rotaları
│   ├── services/          # İş mantığı servisleri
│   ├── uploads/           # Yüklenen dosyalar
│   └── app.js            # Ana uygulama dosyası
├── frontend/              # React uygulaması
│   ├── public/           # Statik dosyalar
│   ├── src/             # Kaynak kodlar
│   │   ├── components/  # React bileşenleri
│   │   ├── pages/      # Sayfa bileşenleri
│   │   ├── services/   # API servisleri
│   │   ├── utils/      # Yardımcı fonksiyonlar
│   │   └── App.js     # Ana uygulama bileşeni
└── README.md           # Bu dosya
```

## 🚀 Kurulum

### Backend Kurulumu
```bash
cd backend
npm install
npm run dev
```

### Frontend Kurulumu
```bash
cd frontend
npm install
npm start
```

## 📊 Veritabanı Şeması

### Tablolar
1. **users**: Kullanıcı bilgileri ve rolleri
2. **documents**: Belge bilgileri ve dosya yolları
3. **sign_flows**: İmza sırası ve durumları
4. **logs**: Sistem aktivite kayıtları

## 👥 Kullanıcı Rolleri

- **Hazırlayan**: Belge oluşturur ve imza sırasını belirler
- **İnceleyen**: Belgeleri gözden geçirir
- **İmzalayan**: Belgeleri imzalar
- **Yönetici**: Tüm işlemleri yönetir

## 🔔 Özellikler

- ✅ Belge yükleme ve yönetimi (PDF)
- ✅ Dinamik imza sırası yönetimi
- ✅ E-posta bildirimleri
- ✅ İmza geçmişi ve loglama
- ✅ Kullanıcı rol tabanlı yetkilendirme
- ✅ Modern ve responsive arayüz
- ✅ PDF ön izleme
- ✅ Güvenli dosya yükleme 

## 🎓 Staj Sürecinde Öğrenilen Teknolojiler ve Deneyimler

### 💻 Teknik Beceriler
- **Full-Stack Web Geliştirme**: Node.js, Express.js, React
- **Veritabanı Yönetimi**: MySQL, Sequelize ORM
- **API Geliştirme**: RESTful API tasarımı ve implementasyonu
- **Frontend Geliştirme**: Modern React hooks, Tailwind CSS
- **Güvenlik**: JWT authentication, middleware yapıları
- **Dosya İşlemleri**: Multer ile güvenli dosya yükleme

### 🏛️ Kamu Sektörü Deneyimi
- **Kurum İçi Süreç Analizi**: Mevcut iş akışlarının analizi
- **Dijital Dönüşüm**: Geleneksel süreçlerin dijitalleştirilmesi
- **Kullanıcı İhtiyaç Analizi**: Farklı birimlerin ihtiyaçlarının belirlenmesi
- **Proje Yönetimi**: Staj sürecinde proje planlama ve takibi

### 🔧 Geliştirme Süreci
- **Agile Metodoloji**: Hızlı prototipleme ve iteratif geliştirme
- **Test ve Doğrulama**: Kullanıcı geri bildirimleri ile sürekli iyileştirme
- **Dokümantasyon**: Teknik ve kullanıcı dokümantasyonu hazırlama
- **Deployment**: Uygulama kurulumu ve yapılandırması

## 📞 İletişim

Bu proje hakkında detaylı bilgi için:
- **Geliştirici**: [Stajyer Öğrenci]
- **Kurum**: Türkiye Cumhuriyeti Cumhurbaşkanlığı İletişim Başkanlığı
- **Birim**: Bilgi İşlem Dairesi

---

*Bu proje, kamu sektöründe dijital dönüşüm süreçlerine katkı sağlamak amacıyla geliştirilmiştir.* 