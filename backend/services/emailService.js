/**
 * Email Service
 * E-posta gönderim ve bildirim servisi
 */

const nodemailer = require('nodemailer');
const { models } = require('../models');
const { Log } = models;

class EmailService {
  constructor() {
    this.transporter = null;
    this.isConfigured = false;
    this.initializeTransporter();
  }

  /**
   * E-posta transporterını başlat
   */
  initializeTransporter() {
    try {
      const emailConfig = {
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        },
        tls: {
          rejectUnauthorized: false
        }
      };

      // E-posta ayarları kontrolü
      if (!emailConfig.auth.user || !emailConfig.auth.pass) {
        console.warn('⚠️  E-posta ayarları eksik. E-posta bildirimleri devre dışı.');
        return;
      }

      this.transporter = nodemailer.createTransporter(emailConfig);
      this.isConfigured = true;

      // Bağlantıyı test et
      this.transporter.verify((error, success) => {
        if (error) {
          console.error('❌ E-posta yapılandırma hatası:', error.message);
          this.isConfigured = false;
        } else {
          console.log('✅ E-posta servisi başarıyla yapılandırıldı');
        }
      });

    } catch (error) {
      console.error('❌ E-posta transporter başlatma hatası:', error.message);
      this.isConfigured = false;
    }
  }

  /**
   * E-posta gönder
   */
  async sendEmail(to, subject, html, options = {}) {
    if (!this.isConfigured) {
      console.warn('⚠️  E-posta servisi yapılandırılmamış, e-posta gönderilemiyor');
      return false;
    }

    try {
      const mailOptions = {
        from: `${process.env.FROM_NAME || 'Belge İmza Sistemi'} <${process.env.FROM_EMAIL || process.env.SMTP_USER}>`,
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        html,
        ...options
      };

      const info = await this.transporter.sendMail(mailOptions);
      
      // Log kaydı oluştur
      await Log.create({
        action: 'EMAIL_SENT',
        description: `E-posta gönderildi: ${subject}`,
        level: 'INFO',
        source: 'EMAIL',
        metadata: {
          to: mailOptions.to,
          subject,
          messageId: info.messageId,
          sentAt: new Date().toISOString()
        }
      });

      console.log('📧 E-posta başarıyla gönderildi:', info.messageId);
      return true;

    } catch (error) {
      console.error('❌ E-posta gönderim hatası:', error.message);
      
      // Hata log kaydı
      await Log.create({
        action: 'EMAIL_SENT',
        description: `E-posta gönderim hatası: ${subject}`,
        level: 'ERROR',
        errorMessage: error.message,
        source: 'EMAIL',
        metadata: {
          to: Array.isArray(to) ? to.join(', ') : to,
          subject,
          error: error.message
        }
      });

      return false;
    }
  }

  /**
   * İmza bildirimi e-postası gönder
   */
  async sendSignatureNotification(user, document, signFlow) {
    const subject = `İmza Bekleyen Belge: ${document.title}`;
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${subject}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2563eb; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .document-info { background: white; padding: 15px; margin: 15px 0; border-left: 4px solid #2563eb; }
          .priority-high { border-left-color: #dc2626; }
          .priority-urgent { border-left-color: #b91c1c; background: #fef2f2; }
          .button { display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 5px; margin: 10px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
          .deadline { color: #dc2626; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔔 İmza Bildirimi</h1>
          </div>
          
          <div class="content">
            <p>Sayın <strong>${user.firstName} ${user.lastName}</strong>,</p>
            
            <p>Size atanmış bir belge imza sırasında. Lütfen aşağıdaki belgeyi inceleyip imzalayınız.</p>
            
            <div class="document-info ${document.priority === 'Yüksek' ? 'priority-high' : ''} ${document.priority === 'Acil' ? 'priority-urgent' : ''}">
              <h3>📄 ${document.title}</h3>
              <p><strong>Belge Numarası:</strong> ${document.documentNumber || 'Belirtilmemiş'}</p>
              <p><strong>Açıklama:</strong> ${document.description || 'Açıklama bulunmuyor'}</p>
              <p><strong>Öncelik:</strong> ${document.priority}</p>
              <p><strong>İmza Sırası:</strong> ${signFlow.order}</p>
              ${signFlow.deadline ? `<p class="deadline"><strong>Son Tarih:</strong> ${new Date(signFlow.deadline).toLocaleDateString('tr-TR')}</p>` : ''}
            </div>
            
            <p>Belgeyi görüntülemek ve imzalamak için aşağıdaki bağlantıya tıklayınız:</p>
            
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/documents/${document.id}" class="button">
              Belgeyi Görüntüle ve İmzala
            </a>
            
            <p><small>Bu e-posta otomatik olarak gönderilmiştir. Lütfen yanıtlamayınız.</small></p>
          </div>
          
          <div class="footer">
            <p>© 2024 Belge İmza Yönetim Sistemi</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(user.email, subject, html);
  }

  /**
   * İmza tamamlanma bildirimi
   */
  async sendSignatureCompletedNotification(document, creator) {
    const subject = `Belge İmzaları Tamamlandı: ${document.title}`;
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${subject}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #16a34a; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .document-info { background: white; padding: 15px; margin: 15px 0; border-left: 4px solid #16a34a; }
          .button { display: inline-block; padding: 12px 24px; background: #16a34a; color: white; text-decoration: none; border-radius: 5px; margin: 10px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ İmza Süreci Tamamlandı</h1>
          </div>
          
          <div class="content">
            <p>Sayın <strong>${creator.firstName} ${creator.lastName}</strong>,</p>
            
            <p>Oluşturduğunuz belgenin tüm imza süreçleri başarıyla tamamlanmıştır.</p>
            
            <div class="document-info">
              <h3>📄 ${document.title}</h3>
              <p><strong>Belge Numarası:</strong> ${document.documentNumber || 'Belirtilmemiş'}</p>
              <p><strong>Tamamlanma Tarihi:</strong> ${new Date().toLocaleDateString('tr-TR')}</p>
            </div>
            
            <p>Belgeyi görüntülemek ve indirmek için:</p>
            
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/documents/${document.id}" class="button">
              Belgeyi Görüntüle
            </a>
            
            <p><small>Bu e-posta otomatik olarak gönderilmiştir.</small></p>
          </div>
          
          <div class="footer">
            <p>© 2024 Belge İmza Yönetim Sistemi</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(creator.email, subject, html);
  }

  /**
   * İmza reddi bildirimi
   */
  async sendSignatureRejectedNotification(document, creator, rejector, reason) {
    const subject = `Belge Reddedildi: ${document.title}`;
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${subject}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #dc2626; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .document-info { background: white; padding: 15px; margin: 15px 0; border-left: 4px solid #dc2626; }
          .rejection-reason { background: #fef2f2; padding: 15px; margin: 15px 0; border-radius: 5px; }
          .button { display: inline-block; padding: 12px 24px; background: #dc2626; color: white; text-decoration: none; border-radius: 5px; margin: 10px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>❌ Belge Reddedildi</h1>
          </div>
          
          <div class="content">
            <p>Sayın <strong>${creator.firstName} ${creator.lastName}</strong>,</p>
            
            <p>Oluşturduğunuz belge <strong>${rejector.firstName} ${rejector.lastName}</strong> tarafından reddedilmiştir.</p>
            
            <div class="document-info">
              <h3>📄 ${document.title}</h3>
              <p><strong>Belge Numarası:</strong> ${document.documentNumber || 'Belirtilmemiş'}</p>
              <p><strong>Reddeden:</strong> ${rejector.firstName} ${rejector.lastName} (${rejector.title || ''})</p>
              <p><strong>Red Tarihi:</strong> ${new Date().toLocaleDateString('tr-TR')}</p>
            </div>
            
            ${reason ? `
            <div class="rejection-reason">
              <h4>📝 Red Sebebi:</h4>
              <p>${reason}</p>
            </div>
            ` : ''}
            
            <p>Belgeyi incelemek ve gerekli düzenlemeleri yapmak için:</p>
            
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/documents/${document.id}" class="button">
              Belgeyi Görüntüle
            </a>
            
            <p><small>Bu e-posta otomatik olarak gönderilmiştir.</small></p>
          </div>
          
          <div class="footer">
            <p>© 2024 Belge İmza Yönetim Sistemi</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(creator.email, subject, html);
  }

  /**
   * Hatırlatma e-postası gönder
   */
  async sendReminderNotification(user, document, signFlow) {
    const subject = `Hatırlatma: İmza Bekleyen Belge - ${document.title}`;
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${subject}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f59e0b; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .document-info { background: white; padding: 15px; margin: 15px 0; border-left: 4px solid #f59e0b; }
          .button { display: inline-block; padding: 12px 24px; background: #f59e0b; color: white; text-decoration: none; border-radius: 5px; margin: 10px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
          .urgent { color: #dc2626; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⏰ İmza Hatırlatması</h1>
          </div>
          
          <div class="content">
            <p>Sayın <strong>${user.firstName} ${user.lastName}</strong>,</p>
            
            <p>Aşağıdaki belgenin imza sürecinde ${signFlow.reminderCount + 1}. hatırlatmasıdır.</p>
            
            <div class="document-info">
              <h3>📄 ${document.title}</h3>
              <p><strong>Belge Numarası:</strong> ${document.documentNumber || 'Belirtilmemiş'}</p>
              <p><strong>Öncelik:</strong> ${document.priority}</p>
              ${signFlow.deadline ? `<p class="urgent"><strong>Son Tarih:</strong> ${new Date(signFlow.deadline).toLocaleDateString('tr-TR')}</p>` : ''}
            </div>
            
            <p>Lütfen en kısa sürede belgeyi inceleyip imzalayınız.</p>
            
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/documents/${document.id}" class="button">
              Belgeyi İmzala
            </a>
            
            <p><small>Bu hatırlatma e-postasıdır. Lütfen yanıtlamayınız.</small></p>
          </div>
          
          <div class="footer">
            <p>© 2024 Belge İmza Yönetim Sistemi</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const sent = await this.sendEmail(user.email, subject, html);
    
    if (sent) {
      // Hatırlatma gönderim bilgisini güncelle
      await signFlow.sendReminder();
      
      // Log kaydı
      await Log.create({
        action: 'REMINDER_SENT',
        description: `${user.firstName} ${user.lastName} kullanıcısına hatırlatma gönderildi: ${document.title}`,
        level: 'INFO',
        userId: user.id,
        documentId: document.id,
        source: 'EMAIL',
        metadata: {
          reminderCount: signFlow.reminderCount + 1,
          signFlowId: signFlow.id
        }
      });
    }
    
    return sent;
  }

  /**
   * Toplu hatırlatma gönder
   */
  async sendBulkReminders() {
    if (!this.isConfigured) {
      console.warn('⚠️  E-posta servisi yapılandırılmamış, hatırlatmalar gönderilemedi');
      return 0;
    }

    try {
      const { SignFlow, Document, User } = models;
      
      // Hatırlatma gönderilmesi gereken kayıtları bul
      const pendingReminders = await SignFlow.findNeedingReminder();
      
      let sentCount = 0;
      
      for (const signFlow of pendingReminders) {
        try {
          const sent = await this.sendReminderNotification(
            signFlow.user,
            signFlow.document,
            signFlow
          );
          
          if (sent) {
            sentCount++;
          }
          
          // Rate limiting için kısa bekleme
          await new Promise(resolve => setTimeout(resolve, 1000));
          
        } catch (error) {
          console.error(`❌ Hatırlatma gönderim hatası (SignFlow ID: ${signFlow.id}):`, error.message);
        }
      }
      
      console.log(`📧 ${sentCount} hatırlatma e-postası gönderildi`);
      return sentCount;
      
    } catch (error) {
      console.error('❌ Toplu hatırlatma gönderim hatası:', error.message);
      return 0;
    }
  }

  /**
   * Test e-postası gönder
   */
  async sendTestEmail(to) {
    const subject = 'Test E-postası - Belge İmza Sistemi';
    const html = `
      <h2>Test E-postası</h2>
      <p>Bu bir test e-postasıdır. E-posta sistemi düzgün çalışıyor.</p>
      <p>Gönderim zamanı: ${new Date().toLocaleString('tr-TR')}</p>
    `;
    
    return await this.sendEmail(to, subject, html);
  }
}

// Singleton instance
const emailService = new EmailService();

module.exports = emailService; 