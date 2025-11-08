'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { exportApi, acsApi } from '@/lib/api';
import type { AC } from '@shared/types/database.types';
import { BoothStatus } from '@shared/types/database.types';
import {
  Download,
  FileText,
  Users,
  Image as ImageIcon,
  Loader2,
  CheckCircle,
  Filter,
} from 'lucide-react';

const STATUS_OPTIONS: { value: BoothStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: BoothStatus.PENDING, label: 'Pending' },
  { value: BoothStatus.SUBMITTED_UNVERIFIED, label: 'Submitted (Unverified)' },
  { value: BoothStatus.VERIFIED, label: 'Verified' },
  { value: BoothStatus.INVALID, label: 'Invalid' },
];

export default function ExportsPage() {
  // Filters
  const [selectedAC, setSelectedAC] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<BoothStatus | 'all'>('all');
  const [showBoothFilters, setShowBoothFilters] = useState(false);
  const [showImageFilters, setShowImageFilters] = useState(false);

  // Loading states
  const [downloadingBooths, setDownloadingBooths] = useState(false);
  const [downloadingContacts, setDownloadingContacts] = useState(false);
  const [downloadingImages, setDownloadingImages] = useState(false);

  // Success states
  const [boothsExported, setBoothsExported] = useState(false);
  const [contactsExported, setContactsExported] = useState(false);
  const [imagesExported, setImagesExported] = useState(false);

  // Fetch ACs
  const { data: acs = [] } = useQuery<AC[]>({
    queryKey: ['acs'],
    queryFn: acsApi.getAll,
  });

  const handleExportBooths = async () => {
    setDownloadingBooths(true);
    setBoothsExported(false);

    try {
      const params: any = {};
      if (selectedAC !== 'all') params.ac_id = selectedAC;
      if (selectedStatus !== 'all') params.status = selectedStatus;

      const blob = await exportApi.exportBooths(params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `booths_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      setBoothsExported(true);
      setTimeout(() => setBoothsExported(false), 3000);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setDownloadingBooths(false);
    }
  };

  const handleExportContacts = async () => {
    setDownloadingContacts(true);
    setContactsExported(false);

    try {
      const params: any = {};
      if (selectedAC !== 'all') params.ac_id = selectedAC;

      const blob = await exportApi.exportContacts(params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contacts_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      setContactsExported(true);
      setTimeout(() => setContactsExported(false), 3000);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setDownloadingContacts(false);
    }
  };

  const handleExportImages = async () => {
    setDownloadingImages(true);
    setImagesExported(false);

    try {
      const params: any = {};
      if (selectedAC !== 'all') params.ac_id = selectedAC;
      if (selectedStatus !== 'all') params.status = selectedStatus;

      const blob = await exportApi.exportImages(params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `images_export_${new Date().toISOString().split('T')[0]}.zip`;
      a.click();
      URL.revokeObjectURL(url);

      setImagesExported(true);
      setTimeout(() => setImagesExported(false), 3000);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setDownloadingImages(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Data Exports</h1>
          <p className="text-sm text-gray-600 mt-1">
            Export booths, contacts, and images for analysis and reporting
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Export Booths Card */}
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
              <div className="flex items-center gap-3 text-white">
                <FileText className="w-6 h-6" />
                <div>
                  <h2 className="text-lg font-semibold">Export Booths Data</h2>
                  <p className="text-sm text-blue-100">
                    Download CSV with booth information and submission status
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              {/* Filters */}
              <button
                onClick={() => setShowBoothFilters(!showBoothFilters)}
                className="flex items-center gap-2 text-sm text-gray-700 hover:text-gray-900 mb-4"
              >
                <Filter className="w-4 h-4" />
                {showBoothFilters ? 'Hide Filters' : 'Show Filters'}
              </button>

              {showBoothFilters && (
                <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Assembly Constituency
                    </label>
                    <select
                      value={selectedAC}
                      onChange={(e) => setSelectedAC(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="all">All ACs</option>
                      {acs.map((ac) => (
                        <option key={ac.id} value={ac.id}>
                          {ac.ac_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status
                    </label>
                    <select
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value as BoothStatus | 'all')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Export Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800">
                  <span className="font-medium">Includes:</span> Booth UID, AC Name, Status,
                  Reminder Cycle, L1/L2 Contact Info, Submission Date, Image URL
                </p>
              </div>

              {/* Export Button */}
              <button
                onClick={handleExportBooths}
                disabled={downloadingBooths}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {downloadingBooths ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating CSV...
                  </>
                ) : boothsExported ? (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    Downloaded Successfully!
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    Download Booths CSV
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Export Contacts Card */}
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-green-600 to-green-700 px-6 py-4">
              <div className="flex items-center gap-3 text-white">
                <Users className="w-6 h-6" />
                <div>
                  <h2 className="text-lg font-semibold">Export Contacts Data</h2>
                  <p className="text-sm text-green-100">
                    Download CSV with all contacts and their roles
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              {/* Export Info */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-green-800">
                  <span className="font-medium">Includes:</span> Booth UID, Contact Name, Phone,
                  Role (Worker/L1/L2), AC Name
                </p>
              </div>

              {/* Export Button */}
              <button
                onClick={handleExportContacts}
                disabled={downloadingContacts}
                className="w-full flex items-center justify-center gap-2 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {downloadingContacts ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating CSV...
                  </>
                ) : contactsExported ? (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    Downloaded Successfully!
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    Download Contacts CSV
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Export Images Card */}
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-purple-600 to-purple-700 px-6 py-4">
              <div className="flex items-center gap-3 text-white">
                <ImageIcon className="w-6 h-6" />
                <div>
                  <h2 className="text-lg font-semibold">Export Form 17C Images</h2>
                  <p className="text-sm text-purple-100">
                    Download ZIP file containing all uploaded images
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              {/* Filters */}
              <button
                onClick={() => setShowImageFilters(!showImageFilters)}
                className="flex items-center gap-2 text-sm text-gray-700 hover:text-gray-900 mb-4"
              >
                <Filter className="w-4 h-4" />
                {showImageFilters ? 'Hide Filters' : 'Show Filters'}
              </button>

              {showImageFilters && (
                <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Assembly Constituency
                    </label>
                    <select
                      value={selectedAC}
                      onChange={(e) => setSelectedAC(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    >
                      <option value="all">All ACs</option>
                      {acs.map((ac) => (
                        <option key={ac.id} value={ac.id}>
                          {ac.ac_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status
                    </label>
                    <select
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value as BoothStatus | 'all')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Export Info */}
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-purple-800 mb-2">
                  <span className="font-medium">Includes:</span> All Form 17C Part I images with
                  booth UID in filename
                </p>
                <p className="text-xs text-purple-700">
                  Note: Large exports may take several minutes to generate
                </p>
              </div>

              {/* Export Button */}
              <button
                onClick={handleExportImages}
                disabled={downloadingImages}
                className="w-full flex items-center justify-center gap-2 bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {downloadingImages ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating ZIP...
                  </>
                ) : imagesExported ? (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    Downloaded Successfully!
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    Download Images ZIP
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Help Text */}
          <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
            <h3 className="font-medium text-gray-900 mb-2">Export Tips</h3>
            <ul className="text-sm text-gray-700 space-y-1">
              <li>• Use filters to export specific subsets of data</li>
              <li>• CSV files can be opened in Excel or Google Sheets</li>
              <li>• ZIP files contain images named with booth UIDs for easy identification</li>
              <li>• Exports are generated in real-time and reflect current database state</li>
              <li>• Large image exports may take time - please be patient</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
