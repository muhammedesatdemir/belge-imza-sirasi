# 🚀 Belge İmza Sistemi - Kurulum ve Çalıştırma Kılavuzu

## 📋 Önkoşullar

- **Node.js** v18 veya üstü
- **MySQL** 8.0 veya üstü
- **npm** package manager

## 🛠️ Kurulum Adımları

### 1. Repository'yi klonlayın
```bash
git clone <repository-url>
cd belge_imza_sirasi_yonetimi
```

### 2. Backend Kurulumu

```bash
# Backend dizinine gidin
cd backend

# Bağımlılıkları yükleyin
npm install

# Veritabanı ayarları (config/database.js dosyasını kontrol edin)
# MySQL veritabanı oluşturun: CREATE DATABASE belge_imza_sistemi;

# Test kullanıcıları oluşturun
npm run setup
```

### 3. Frontend Kurulumu

```bash
# Frontend dizinine gidin
cd ../frontend

# Bağımlılıkları yükleyin
npm install
```

## 🚀 Uygulamayı Çalıştırma

### Backend'i Başlatın (Port 3000)
```bash
cd backend
npm start
```

### Frontend'i Başlatın (Port 3001)
```bash
cd frontend
npm start
```

## 👥 Test Kullanıcıları

| Rol | E-posta | Şifre |
|-----|---------|-------|
| **Administrator** | admin@kurum.gov.tr | admin123 |
| **Preparer** | preparer@kurum.gov.tr | prep123 |
| **Signer** | signer@kurum.gov.tr | sign123 |
| **Reviewer** | reviewer@kurum.gov.tr | review123 |

## 🌐 Erişim Adresleri

- **Frontend**: http://localhost:3001
- **Backend API**: http://localhost:3000/api

## 🔧 Geliştirme Modu

### Backend (Nodemon ile)
```bash
cd backend
npm run dev
```

### Frontend (Development server ile)
```bash
cd frontend
npm start
```

## 📊 API Endpoints

### Authentication
- `POST /api/auth/login` - Giriş yap
- `POST /api/auth/logout` - Çıkış yap
- `POST /api/auth/forgot-password` - Şifremi unuttum
- `GET /api/auth/me` - Profil bilgileri

### Documents
- `GET /api/documents` - Belge listesi
- `GET /api/documents/dashboard` - Dashboard verileri
- `POST /api/documents` - Yeni belge oluştur
- `PUT /api/documents/:id` - Belge güncelle

### Sign Flow
- `GET /api/sign-flows` - İmza süreci listesi
- `POST /api/sign-flows` - İmza süreci oluştur
- `PUT /api/sign-flows/:id/sign` - Belgeyi imzala

## 🐛 Sorun Giderme

### Backend çalışmıyor
- MySQL servisinin çalıştığından emin olun
- Veritabanı bağlantı ayarlarını kontrol edin
- Port 3000'in boş olduğundan emin olun

### Frontend çalışmıyor
- Node.js versiyonunu kontrol edin (v18+)
- npm cache temizleyin: `npm cache clean --force`
- Port 3001'in boş olduğundan emin olun

### API bağlantı hatası
- Backend'in çalıştığından emin olun
- CORS ayarlarını kontrol edin
- Proxy ayarlarını kontrol edin (package.json)

## 🔒 Güvenlik

- JWT tokenları kullanılıyor
- Şifreler bcrypt ile hashleniyor
- Rate limiting aktif
- Input validasyon yapılıyor
- File upload güvenlik kontrolleri var

## 📝 Özellikler

### Tamamlanan
- ✅ Kullanıcı kimlik doğrulama
- ✅ Dashboard ve istatistikler
- ✅ Şifremi unuttum özelliği
- ✅ Responsive tasarım
- ✅ Güvenlik middleware'leri

### Geliştirilecek
- 🔄 Belge yükleme ve görüntüleme
- 🔄 İmza süreçleri yönetimi
- 🔄 E-posta bildirimleri
- 🔄 Raporlama

## 🤝 Katkıda Bulunma

1. Fork'layın
2. Feature branch oluşturun (`git checkout -b feature/amazing-feature`)
3. Commit'leyin (`git commit -m 'Add amazing feature'`)
4. Push'layın (`git push origin feature/amazing-feature`)
5. Pull Request açın

## 📄 Lisans

Bu proje MIT lisansı altında lisanslanmıştır. 