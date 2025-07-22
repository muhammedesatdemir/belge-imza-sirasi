/**
 * User Model - Kullanıcı Modeli
 * Sistem kullanıcılarını ve rollerini yönetir
 */

const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');

module.exports = (sequelize) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: 'Kullanıcı benzersiz kimlik numarası'
    },
    firstName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Ad alanı boş olamaz'
        },
        len: {
          args: [2, 100],
          msg: 'Ad en az 2, en fazla 100 karakter olmalıdır'
        }
      },
      comment: 'Kullanıcının adı'
    },
    lastName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Soyad alanı boş olamaz'
        },
        len: {
          args: [2, 100],
          msg: 'Soyad en az 2, en fazla 100 karakter olmalıdır'
        }
      },
      comment: 'Kullanıcının soyadı'
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: {
        msg: 'Bu e-posta adresi zaten kullanılıyor'
      },
      validate: {
        isEmail: {
          msg: 'Geçerli bir e-posta adresi giriniz'
        },
        notEmpty: {
          msg: 'E-posta alanı boş olamaz'
        }
      },
      comment: 'Kullanıcının e-posta adresi (benzersiz)'
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Şifre alanı boş olamaz'
        },
        len: {
          args: [6, 255],
          msg: 'Şifre en az 6 karakter olmalıdır'
        }
      },
      comment: 'Kullanıcının hash\'lenmiş şifresi'
    },
    role: {
      type: DataTypes.ENUM('Hazırlayan', 'İnceleyen', 'İmzalayan', 'Yönetici'),
      allowNull: false,
      defaultValue: 'İmzalayan',
      validate: {
        isIn: {
          args: [['Hazırlayan', 'İnceleyen', 'İmzalayan', 'Yönetici']],
          msg: 'Geçersiz kullanıcı rolü'
        }
      },
      comment: 'Kullanıcının sistem rolü'
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: true,
      comment: 'Kullanıcının ünvanı/pozisyonu'
    },
    department: {
      type: DataTypes.STRING(200),
      allowNull: true,
      comment: 'Kullanıcının departmanı'
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
      validate: {
        is: {
          args: /^[\+]?[(]?[\d\s\-\(\)]{10,20}$/,
          msg: 'Geçerli bir telefon numarası giriniz'
        }
      },
      comment: 'Kullanıcının telefon numarası'
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: 'Kullanıcının aktiflik durumu'
    },
    lastLoginAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Son giriş tarihi'
    },
    emailVerifiedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'E-posta doğrulama tarihi'
    }
  }, {
    tableName: 'users',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['email']
      },
      {
        fields: ['role']
      },
      {
        fields: ['isActive']
      }
    ],
    hooks: {
      // Şifre hash'leme - kayıt öncesi
      beforeCreate: async (user, options) => {
        if (user.password) {
          const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
          user.password = await bcrypt.hash(user.password, saltRounds);
        }
      },
      // Şifre hash'leme - güncelleme öncesi
      beforeUpdate: async (user, options) => {
        if (user.changed('password')) {
          const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
          user.password = await bcrypt.hash(user.password, saltRounds);
        }
      }
    }
  });

  // Instance metodları
  User.prototype.getFullName = function() {
    return `${this.firstName} ${this.lastName}`;
  };

  User.prototype.checkPassword = async function(password) {
    return await bcrypt.compare(password, this.password);
  };

  User.prototype.updateLastLogin = async function() {
    this.lastLoginAt = new Date();
    await this.save();
  };

  User.prototype.toJSON = function() {
    const values = Object.assign({}, this.get());
    delete values.password; // Şifreyi JSON'da gizle
    return values;
  };

  // Sınıf metodları
  User.findByEmail = async function(email) {
    return await this.findOne({
      where: { email: email.toLowerCase() }
    });
  };

  User.findActiveUsers = async function() {
    return await this.findAll({
      where: { isActive: true },
      order: [['firstName', 'ASC'], ['lastName', 'ASC']]
    });
  };

  User.findByRole = async function(role) {
    return await this.findAll({
      where: { role, isActive: true },
      order: [['firstName', 'ASC'], ['lastName', 'ASC']]
    });
  };

  User.getRoleHierarchy = function() {
    return {
      'Yönetici': 4,
      'Hazırlayan': 3,
      'İnceleyen': 2,
      'İmzalayan': 1
    };
  };

  User.prototype.hasPermission = function(requiredRole) {
    const hierarchy = User.getRoleHierarchy();
    return hierarchy[this.role] >= hierarchy[requiredRole];
  };

  return User;
}; 