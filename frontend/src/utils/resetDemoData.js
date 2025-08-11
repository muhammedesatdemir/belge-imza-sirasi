/**
 * Demo Verilerini Sıfırlama Yardımcısı
 * Geliştirme ortamı için tek seferlik "nuke" komutu
 */

export const resetDemoData = () => {
  if (process.env.NODE_ENV !== 'development') {
    console.warn('Demo data reset sadece development ortamında çalışır!');
    return false;
  }

  try {
    // 1. Mock belge verilerini temizle
    localStorage.removeItem('belge_imza_mock_documents');
    
    // 2. Diğer localStorage verilerini temizle (eğer varsa)
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.includes('belge') || key.includes('mock') || key.includes('demo'))) {
        keysToRemove.push(key);
      }
    }
    
    keysToRemove.forEach(key => localStorage.removeItem(key));
    
    // 3. Session storage da temizle
    sessionStorage.clear();
    
    // 4. Console'a başarı mesajı
    console.log('🧹 Demo veriler temizlendi!');
    console.log('📊 Yeni mock veriler yüklenecek...');
    
    // 5. Sayfayı yenile ki yeni veriler yüklensin
    setTimeout(() => {
      window.location.reload();
    }, 500);
    
    return true;
  } catch (error) {
    console.error('Demo veri temizleme hatası:', error);
    return false;
  }
};

// Geliştirici kolaylığı için global olarak erişilebilir yap
window.resetDemoData = resetDemoData;

if (process.env.NODE_ENV === 'development') {
  window.resetDemoData = resetDemoData;
  console.log('💡 Demo verileri temizlemek için: resetDemoData() veya window.resetDemoData()');
}

export default resetDemoData;
