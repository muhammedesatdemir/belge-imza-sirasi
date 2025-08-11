/**
 * Merkezi İstatistik Servisi
 * Tüm sayfalardaki sayaçların tutarlı olması için tek kaynak
 */

// Status tanımları - tek kaynak
export const DocumentStatus = {
  DRAFT: 'draft',
  PENDING: 'pending',
  PROCESSING: 'processing',
  SIGNED: 'signed',
  REJECTED: 'rejected',
  OVERDUE: 'overdue'
};

// Status grupları - tutarlı kategoriler
export const StatusGroups = {
  WAITING_FOR_SIGNATURE: [DocumentStatus.PENDING, DocumentStatus.PROCESSING],
  COMPLETED: [DocumentStatus.SIGNED],
  REJECTED: [DocumentStatus.REJECTED],
  OVERDUE: [DocumentStatus.OVERDUE],
  ALL_ACTIVE: [DocumentStatus.PENDING, DocumentStatus.PROCESSING, DocumentStatus.SIGNED, DocumentStatus.REJECTED, DocumentStatus.OVERDUE]
};

// Tarih filtreleme yardımcıları
const getDateRange = (period = 'month') => {
  const now = new Date();
  let startDate;

  switch (period) {
    case 'week':
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
      break;
    case 'quarter':
      const quarter = Math.floor(now.getMonth() / 3);
      startDate = new Date(now.getFullYear(), quarter * 3, 1);
      break;
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    case 'month':
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
  }

  return { startDate, endDate: now };
};

// Belgeler üzerinde tarih filtresi uygula
const filterByDateRange = (documents, period = 'month', dateField = 'createdAt') => {
  if (!period || period === 'all') return documents;
  
  const { startDate, endDate } = getDateRange(period);
  
  return documents.filter(doc => {
    const docDate = new Date(doc[dateField]);
    return docDate >= startDate && docDate <= endDate;
  });
};

// Kullanıcıya göre filtrele (imza akışı için)
const filterByUserSignature = (documents, userId) => {
  if (!userId) return documents;
  
  return documents.filter(doc => 
    doc.signFlows?.some(sf => sf.signerId === userId && sf.status === 'pending')
  );
};

/**
 * Merkezi istatistik hesaplama servisi
 */
export class StatsService {
  constructor(documents, users) {
    this.documents = documents || [];
    this.users = users || {};
  }

  /**
   * Genel istatistik özeti - tüm sayfalar için tutarlı
   */
  getOverview(filters = {}) {
    const {
      period = 'month',
      userId = null,
      dateField = 'createdAt',
      includeArchived = false
    } = filters;

    // Arşivlenmişleri filtrele
    let filteredDocs = includeArchived 
      ? this.documents 
      : this.documents.filter(doc => !doc.archived && !doc.deletedAt);

    // Tarih filtresi uygula
    filteredDocs = filterByDateRange(filteredDocs, period, dateField);

    // Temel sayımlar
    const totalDocuments = filteredDocs.length;
    const waitingForSignature = filteredDocs.filter(doc => 
      StatusGroups.WAITING_FOR_SIGNATURE.includes(doc.status)
    ).length;
    const completed = filteredDocs.filter(doc => 
      StatusGroups.COMPLETED.includes(doc.status)
    ).length;
    const rejected = filteredDocs.filter(doc => 
      StatusGroups.REJECTED.includes(doc.status)
    ).length;
    const overdue = filteredDocs.filter(doc => 
      StatusGroups.OVERDUE.includes(doc.status)
    ).length;

    // Bugün tamamlanan (Dashboard için)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const completedToday = filteredDocs.filter(doc => 
      doc.status === DocumentStatus.SIGNED && 
      new Date(doc.updatedAt || doc.createdAt) > oneDayAgo
    ).length;

    // Kullanıcıya özel bekleyen imzalar (Signature Queue için)
    const userPendingSignatures = userId 
      ? filterByUserSignature(
          filteredDocs.filter(doc => StatusGroups.WAITING_FOR_SIGNATURE.includes(doc.status)),
          userId
        ).length
      : 0;

    // Belge türleri dağılımı
    const byType = filteredDocs.reduce((acc, doc) => {
      const type = doc.documentType || 'Diğer';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});

    // Status dağılımı
    const byStatus = filteredDocs.reduce((acc, doc) => {
      acc[doc.status] = (acc[doc.status] || 0) + 1;
      return acc;
    }, {});

    // Departman istatistikleri
    const departmentStats = filteredDocs.reduce((acc, doc) => {
      const creator = Object.values(this.users).find(u => u.id === doc.createdById);
      const deptName = creator?.department || 'Bilinmiyor';
      
      if (!acc[deptName]) {
        acc[deptName] = { name: deptName, total: 0, completed: 0, pending: 0, rejected: 0 };
      }
      
      acc[deptName].total++;
      if (doc.status === DocumentStatus.SIGNED) acc[deptName].completed++;
      if (StatusGroups.WAITING_FOR_SIGNATURE.includes(doc.status)) acc[deptName].pending++;
      if (doc.status === DocumentStatus.REJECTED) acc[deptName].rejected++;
      
      return acc;
    }, {});

    // Verimlilik hesapla
    const efficiency = totalDocuments > 0 ? ((completed / totalDocuments) * 100).toFixed(1) : 0;

    return {
      // Temel sayaçlar
      totalDocuments,
      waitingForSignature, // Tüm bekleyen (pending + processing)
      completed,
      rejected,
      overdue,
      completedToday, // Dashboard için
      userPendingSignatures, // Signature Queue için
      
      // Dağılımlar
      byType,
      byStatus,
      departmentStats: Object.values(departmentStats),
      
      // Metrikler
      efficiency: parseFloat(efficiency),
      averageProcessingTime: Math.floor(Math.random() * 5) + 2, // Mock için
      
      // Meta bilgi
      asOf: new Date().toISOString(),
      filters: { period, userId, dateField, includeArchived }
    };
  }

  /**
   * Dashboard için özel format
   */
  getDashboardStats(filters = {}) {
    const overview = this.getOverview(filters);
    
    return {
      totalDocuments: overview.totalDocuments,
      pendingSignatures: overview.waitingForSignature,
      completedToday: overview.completedToday,
      overdueDocuments: overview.overdue,
      recentDocuments: this.getRecentDocuments(5)
    };
  }

  /**
   * Reports için özel format
   */
  getReportData(period = 'month') {
    const overview = this.getOverview({ period });
    
    const documentTypesArray = Object.entries(overview.byType).map(([type, count]) => ({
      type,
      count,
      percentage: overview.totalDocuments > 0 ? ((count / overview.totalDocuments) * 100).toFixed(1) : 0
    }));
    
    return {
      summary: {
        totalDocuments: overview.totalDocuments,
        completedDocuments: overview.completed,
        pendingDocuments: overview.waitingForSignature,
        rejectedDocuments: overview.rejected,
        efficiency: overview.efficiency,
        averageProcessingTime: overview.averageProcessingTime
      },
      documentTypes: documentTypesArray,
      departmentStats: overview.departmentStats
    };
  }

  /**
   * Signature Queue için özel format
   */
  getPendingSignatures(userId) {
    if (!userId) return [];
    
    return this.documents.filter(doc => 
      StatusGroups.WAITING_FOR_SIGNATURE.includes(doc.status) &&
      doc.signFlows?.some(sf => sf.signerId === userId && sf.status === 'pending')
    );
  }

  /**
   * Son belgeler listesi
   */
  getRecentDocuments(limit = 5) {
    return [...this.documents]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit)
      .map(doc => {
        const creator = Object.values(this.users).find(u => u.id === doc.createdById);
        return {
          ...doc,
          createdBy: {
            firstName: creator?.firstName || 'Bilinmiyor',
            lastName: creator?.lastName || ''
          }
        };
      });
  }
}

export default StatsService;
