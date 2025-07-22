/**
 * Reports Page Component
 * İstatistikler ve analiz raporları sayfası
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { documentAPI } from '../services/api';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
// Adım 1: Font yükleme yardımcısını import ediyoruz.
import { registerRobotoFont } from '../utils/pdfFonts';

const ReportsPage = () => {
  const { user } = useAuth();
  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('month');

  useEffect(() => {
    loadReportData();
  }, [selectedPeriod]);

  const loadReportData = async () => {
    setIsLoading(true);
    try {
      const response = await documentAPI.getReport(selectedPeriod);
      setReportData(response.data);
    } catch (error) {
      toast.error('Rapor verileri yüklenirken bir hata oluştu.');
      console.error('Rapor yükleme hatası:', error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Adım 2: Fonksiyonu 'async' olarak işaretliyoruz çünkü font yüklemesi bekleyeceğiz.
  const exportReport = async (format) => {
    if (!reportData) {
      toast.error('Rapor verisi bulunamadı.');
      return;
    }

    toast.success(`${format.toUpperCase()} formatında rapor indiriliyor...`);

    const doc = new jsPDF();
    
    // Adım 3: PDF'i oluşturduktan hemen sonra fontu kaydedip yüklenmesini bekliyoruz.
    await registerRobotoFont(doc);

    // Adım 4: Belgenin tamamında özel fontumuzu varsayılan olarak ayarlıyoruz.
    // Bu satır, bundan sonraki tüm 'text' ve 'autoTable' işlemlerinin bu fontu kullanmasını sağlar.
    doc.setFont('Roboto-Regular', 'normal');

    const tableStartY = 40;

    // Başlık
    doc.setFontSize(18);
    doc.text('Belge Yönetim Sistemi Raporu', 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Rapor Tarihi: ${new Date().toLocaleDateString('tr-TR')}`, 14, 30);

    // ... (autoTable ve diğer PDF oluşturma kodları)
    // autoTable otomatik olarak doc.setFont ile ayarlanan fontu kullanacaktır.
    autoTable(doc, {
      startY: tableStartY,
      head: [['Özet İstatistikler', 'Değer']],
      body: [
        ['Toplam Belge', reportData?.summary?.totalDocuments || 0],
        ['Tamamlanan', reportData?.summary?.completedDocuments || 0],
        ['Bekleyen', reportData?.summary?.pendingDocuments || 0],
        ['Reddedilen', reportData?.summary?.rejectedDocuments || 0],
        ['Verimlilik', `%${(reportData?.summary?.efficiency || 0).toFixed(1)}`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [22, 160, 133] },
    });

    autoTable(doc, {
        // ... (diğer autoTable konfigürasyonları)
    });
    
    // ...

    doc.save(`Belge_Yonetim_Raporu_${selectedPeriod}.pdf`);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Raporlar yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Raporlar ve İstatistikler</h1>
          <p className="text-gray-600 mt-1">
            Belge yönetimi performans analizi ve istatistikleri
          </p>
        </div>
        <div className="flex space-x-3">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="week">Bu Hafta</option>
            <option value="month">Bu Ay</option>
            <option value="quarter">Bu Çeyrek</option>
            <option value="year">Bu Yıl</option>
          </select>
          <button
            onClick={() => exportReport('pdf')}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center"
          >
            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            PDF İndir
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Toplam Belge</p>
              <p className="text-2xl font-semibold text-gray-900">{reportData?.summary?.totalDocuments}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Tamamlanan</p>
              <p className="text-2xl font-semibold text-gray-900">{reportData?.summary?.completedDocuments}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <svg className="h-6 w-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Verimlilik</p>
              <p className="text-2xl font-semibold text-gray-900">%{reportData?.summary?.efficiency}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts and Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Document Status Chart */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Belge Durumu Dağılımı</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Tamamlanan</span>
              <div className="flex items-center">
                <div className="w-32 bg-gray-200 rounded-full h-2 mr-3">
                  <div 
                    className="bg-green-600 h-2 rounded-full" 
                    style={{ width: `${(reportData?.summary?.completedDocuments / reportData?.summary?.totalDocuments) * 100}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium">{reportData?.summary?.completedDocuments}</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Bekleyen</span>
              <div className="flex items-center">
                <div className="w-32 bg-gray-200 rounded-full h-2 mr-3">
                  <div 
                    className="bg-yellow-600 h-2 rounded-full" 
                    style={{ width: `${(reportData?.summary?.pendingDocuments / reportData?.summary?.totalDocuments) * 100}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium">{reportData?.summary?.pendingDocuments}</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Reddedilen</span>
              <div className="flex items-center">
                <div className="w-32 bg-gray-200 rounded-full h-2 mr-3">
                  <div 
                    className="bg-red-600 h-2 rounded-full" 
                    style={{ width: `${(reportData?.summary?.rejectedDocuments / reportData?.summary?.totalDocuments) * 100}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium">{reportData?.summary?.rejectedDocuments}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Document Types */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Belge Türleri</h3>
          <div className="space-y-3">
            {reportData?.documentTypes?.map((type, index) => (
              <div key={index} className="flex items-center justify-between">
                <span className="text-sm text-gray-600">{type.type}</span>
                <div className="flex items-center">
                  <span className="text-sm font-medium mr-2">{type.count}</span>
                  <span className="text-xs text-gray-500">(%{type.percentage})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Department Statistics */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Departman İstatistikleri</h3>
        </div>
        <div className="p-6">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Departman
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Toplam
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tamamlanan
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Bekleyen
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Başarı Oranı
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {reportData?.departmentStats?.map((dept, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {dept.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {dept.total}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600">
                      {dept.completed}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-yellow-600">
                      {dept.pending}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      %{((dept.completed / dept.total) * 100).toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Performans Metrikleri</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-blue-50 rounded-lg p-4">
            <div className="flex items-center">
              <svg className="h-8 w-8 text-blue-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-blue-900">Ortalama İşlem Süresi</p>
                <p className="text-2xl font-bold text-blue-600">{reportData?.summary?.averageProcessingTime} gün</p>
              </div>
            </div>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <div className="flex items-center">
              <svg className="h-8 w-8 text-green-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-green-900">Sistem Verimliliği</p>
                <p className="text-2xl font-bold text-green-600">%{reportData?.summary?.efficiency}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportsPage; 