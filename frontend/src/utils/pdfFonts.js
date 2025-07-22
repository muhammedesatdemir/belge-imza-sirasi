/**
 * jsPDF için Özel Font Yükleme Yardımcısı
 *
 * Bu dosya, Türkçe karakterleri destekleyen fontları çalışma zamanında (runtime)
 * yükleyip jsPDF'e tanıtır. Bu yöntem, font dosyalarını doğrudan 'import' ederek
 * oluşan derleme hatalarını ("Parsing error") tamamen engeller.
 */
import robotoRegularFont from '../assets/fonts/Roboto-Regular.ttf';

/**
 * Bir ArrayBuffer'ı (font dosyasının ham verisi) Base64 string'e çevirir.
 * jsPDF, sanal dosya sistemine (VFS) ekleyeceği font verisini bu formatta bekler.
 *
 * @param {ArrayBuffer} buffer - Dönüştürülecek olan ArrayBuffer.
 * @returns {string} - Base64 formatına çevrilmiş string.
 */
const arrayBufferToBase64 = (buffer) => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

/**
 * Türkçe karakterleri destekleyen Roboto fontunu jsPDF'e kaydeder.
 * Bu fonksiyon asenkron çalışır ve PDF oluşturulmadan önce çağrılıp beklenmelidir.
 *
 * @param {jsPDF} doc - Üzerinde çalışılan jsPDF nesnesi.
 */
export const registerRobotoFont = async (doc) => {
  try {
    // 1. Adım: Font dosyasını fetch ile çekiyoruz.
    // React'in import mekanizması sayesinde doğru dosya yolunu alırız.
    const fontResponse = await fetch(robotoRegularFont);
    const fontBuffer = await fontResponse.arrayBuffer();

    // 2. Adım: Fontun ham verisini base64'e çeviriyoruz.
    const fontBase64 = arrayBufferToBase64(fontBuffer);
    const fontName = 'Roboto-Regular';
    const fontStyle = 'normal';

    // 3. Adım: Fontu jsPDF'in sanal dosya sistemine (VFS) ekliyoruz.
    // Bu, jsPDF'in fontu tanıması için gereklidir.
    doc.addFileToVFS(`${fontName}.ttf`, fontBase64);

    // 4. Adım: Fontu, jsPDF'in kullanabileceği font listesine ekliyoruz.
    doc.addFont(`${fontName}.ttf`, fontName, fontStyle);

  } catch (error) {
    console.error("Font yüklenirken hata oluştu:", error);
    // Hata durumunda kullanıcıyı bilgilendirebilirsiniz.
    // Örneğin: toast.error('PDF oluşturulamadı: Font yüklenemedi.');
  }
}; 