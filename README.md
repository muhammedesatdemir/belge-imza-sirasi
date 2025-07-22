# Kurum İçi Belge İmza Süreci Yönetim Sistemi

Bu sistem, kamu kurumlarında belgelerin kim tarafından ne zaman imzalanacağını belirleyen, imza sırasını yöneten ve belge sürecini dijitalleştiren bir uygulamadır.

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