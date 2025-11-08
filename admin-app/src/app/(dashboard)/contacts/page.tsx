'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { contactsApi, acsApi, boothsApi } from '@/lib/api';
import type { Contact, AC } from '@shared/types/database.types';
import { ContactRole } from '@shared/types/database.types';
import {
  Users,
  Search,
  Filter,
  Plus,
  Edit,
  Trash2,
  Upload,
  Download,
  Loader2,
  AlertCircle,
  X,
  CheckCircle,
  Phone,
  MapPin,
} from 'lucide-react';

const ROLE_OPTIONS: { value: string | 'all'; label: string }[] = [
  { value: 'all', label: 'All Roles' },
  { value: 'worker', label: 'Worker' },
  { value: 'l1_supervisor', label: 'L1 Supervisor' },
  { value: 'l2_manager', label: 'L2 Manager' },
];

export default function ContactsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [selectedAC, setSelectedAC] = useState<string>('all');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');
  const [selectedBooth, setSelectedBooth] = useState<string>('all');
  const [selectedRole, setSelectedRole] = useState<string | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);

  // Modals
  const [showImportModal, setShowImportModal] = useState(false);
  const [deleteModalContact, setDeleteModalContact] = useState<Contact | null>(null);
  const [detailViewContact, setDetailViewContact] = useState<Contact | null>(null);

  // CSV Import
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importProgress, setImportProgress] = useState<{
    total: number;
    success: number;
    failed: number;
    errors: string[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch ACs
  const { data: acs = [] } = useQuery<AC[]>({
    queryKey: ['acs'],
    queryFn: acsApi.getAll,
  });

  // Fetch Booths
  const { data: boothsData } = useQuery({
    queryKey: ['booths', selectedAC],
    queryFn: () => boothsApi.getAll({ ac_id: selectedAC !== 'all' ? selectedAC : undefined }),
    enabled: selectedAC !== 'all',
  });

  // Get unique districts from ACs
  const districts = Array.from(new Set(acs.map((ac) => ac.district))).sort();

  // Build query params
  const buildQueryParams = () => {
    const params: any = { page, limit };
    if (selectedAC !== 'all') params.ac_id = selectedAC;
    if (selectedDistrict !== 'all') params.district = selectedDistrict;
    if (selectedBooth !== 'all') params.booth_id = selectedBooth;
    if (selectedRole !== 'all') params.role = selectedRole;
    if (debouncedSearchQuery.trim()) params.search = debouncedSearchQuery.trim();
    return params;
  };

  // Fetch contacts
  const { data: contactsData, isLoading } = useQuery({
    queryKey: ['contacts', page, selectedAC, selectedDistrict, selectedBooth, selectedRole, debouncedSearchQuery],
    queryFn: () => contactsApi.getAll(buildQueryParams()),
    placeholderData: (previousData) => previousData,
  });

  const contacts = contactsData?.data || [];

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => contactsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      setDeleteModalContact(null);
    },
  });

  // Import mutation
  const [isImporting, setIsImporting] = useState(false);

  const handleDelete = (contact: Contact) => {
    setDeleteModalContact(contact);
  };

  const confirmDelete = async () => {
    if (deleteModalContact) {
      await deleteMutation.mutateAsync(deleteModalContact.id);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === 'text/csv') {
      setCsvFile(file);
      setImportProgress(null);
    } else {
      alert('Please select a valid CSV file');
    }
  };

  const parseCSVFile = (csvContent: string): any[] => {
    const lines = csvContent.trim().split('\n');
    const contacts = [];

    for (const line of lines) {
      // Skip empty lines and comment lines
      if (!line.trim() || line.trim().startsWith('#')) continue;

      // Skip header line
      if (line.includes('ac_number,booth_number,role')) continue;

      const parts = line.split(',').map((s) => s.trim());
      if (parts.length < 5) continue; // Need at least ac_number, booth_number, role, contact_name, phone

      const [
        ac_number,
        booth_number,
        role,
        contact_name,
        phone_e164,
        priority,
        language,
        escalation_l1_name,
        escalation_l1_role,
        escalation_l1_phone,
        escalation_l2_name,
        escalation_l2_role,
        escalation_l2_phone,
      ] = parts;

      contacts.push({
        ac_number: ac_number || '',
        booth_number: booth_number ? parseInt(booth_number) : 0,
        role: role || '',
        contact_name: contact_name || '',
        phone_e164: phone_e164 || '',
        priority: priority ? parseInt(priority) : 1,
        language: language || 'en',
        escalation_l1_name: escalation_l1_name || undefined,
        escalation_l1_role: escalation_l1_role || undefined,
        escalation_l1_phone: escalation_l1_phone || undefined,
        escalation_l2_name: escalation_l2_name || undefined,
        escalation_l2_role: escalation_l2_role || undefined,
        escalation_l2_phone: escalation_l2_phone || undefined,
      });
    }

    return contacts;
  };

  const handleImport = async () => {
    if (!csvFile || isImporting) return;

    setIsImporting(true);

    try {
      // Read CSV file content
      const fileContent = await csvFile.text();
      const contacts = parseCSVFile(fileContent);

      if (contacts.length === 0) {
        alert('No valid contacts found in CSV file');
        setIsImporting(false);
        return;
      }

      // Initialize progress
      const totalContacts = contacts.length;
      setImportProgress({
        total: totalContacts,
        success: 0,
        failed: 0,
        errors: [],
      });

      // Process contacts in chunks of 10 for better progress visibility
      const chunkSize = 10;
      let successCount = 0;
      let failedCount = 0;
      const allErrors: string[] = [];

      for (let i = 0; i < contacts.length; i += chunkSize) {
        const chunk = contacts.slice(i, Math.min(i + chunkSize, contacts.length));

        try {
          const response = await contactsApi.bulkImport({ data: chunk });

          successCount += response.success || 0;
          failedCount += response.failed || 0;

          if (response.errors && response.errors.length > 0) {
            response.errors.forEach((err: any) => {
              allErrors.push(`Row ${i + err.row}: ${err.error}`);
            });
          }

          // Update progress in real-time
          setImportProgress({
            total: totalContacts,
            success: successCount,
            failed: failedCount,
            errors: allErrors,
          });

          // Small delay to show progress
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error: any) {
          // If chunk fails entirely, count all as failed
          failedCount += chunk.length;
          allErrors.push(`Chunk ${Math.floor(i / chunkSize) + 1}: ${error.message || 'Upload failed'}`);

          setImportProgress({
            total: totalContacts,
            success: successCount,
            failed: failedCount,
            errors: allErrors,
          });
        }
      }

      // Refresh contacts list
      queryClient.invalidateQueries({ queryKey: ['contacts'] });

      // Clear file input
      setCsvFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error: any) {
      alert(`Error reading CSV file: ${error.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const downloadTemplate = () => {
    const csv = `ac_number,booth_number,role,contact_name,phone_e164,priority,language,escalation_l1_name,escalation_l1_role,escalation_l1_phone,escalation_l2_name,escalation_l2_role,escalation_l2_phone
001,1,worker,John Doe,+919876543210,1,en,Jane Smith,l1_supervisor,+919876543211,Bob Manager,l2_manager,+919876543212
001,2,l1_supervisor,Priya Sharma,+919988776655,1,hi,,,Suresh Singh,l2_manager,+919988776601`;

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contacts_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedAC('all');
    setSelectedDistrict('all');
    setSelectedBooth('all');
    setSelectedRole('all');
    setPage(1);
  };

  const activeFiltersCount =
    (selectedAC !== 'all' ? 1 : 0) +
    (selectedDistrict !== 'all' ? 1 : 0) +
    (selectedBooth !== 'all' ? 1 : 0) +
    (selectedRole !== 'all' ? 1 : 0) +
    (debouncedSearchQuery ? 1 : 0);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage booth workers, L1 supervisors, and L2 managers
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-2 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import CSV
            </button>
            <button
              onClick={() => router.push('/contacts/create')}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Contact
            </button>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors relative ${
              showFilters
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
            {activeFiltersCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {activeFiltersCount > 0 && (
            <button
              onClick={resetFilters}
              className="text-sm text-gray-600 hover:text-gray-900 underline"
            >
              Clear all
            </button>
          )}
        </div>

        {showFilters && (
          <div className="mt-4 grid grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Role</label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as ContactRole | 'all')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                District
              </label>
              <select
                value={selectedDistrict}
                onChange={(e) => {
                  setSelectedDistrict(e.target.value);
                  setSelectedAC('all');
                  setSelectedBooth('all');
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All Districts</option>
                {districts.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Assembly Constituency
              </label>
              <select
                value={selectedAC}
                onChange={(e) => {
                  setSelectedAC(e.target.value);
                  setSelectedBooth('all');
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All ACs</option>
                {acs
                  .filter((ac) => selectedDistrict === 'all' || ac.district === selectedDistrict)
                  .map((ac) => (
                    <option key={ac.id} value={ac.id}>
                      {ac.ac_name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Booth
              </label>
              <select
                value={selectedBooth}
                onChange={(e) => setSelectedBooth(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                disabled={selectedAC === 'all'}
              >
                <option value="all">All Booths</option>
                {boothsData?.data?.map((booth: any) => (
                  <option key={booth.id} value={booth.id}>
                    {booth.booth_uid} - {booth.booth_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : !contacts || contacts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500">
            <Users className="w-12 h-12 mb-4 text-gray-400" />
            <p className="text-lg font-medium">No contacts found</p>
            <p className="text-sm mt-1">Add contacts manually or import from CSV</p>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      AC
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Booth
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Phone
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Role
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      L1 Contact
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      L2 Contact
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {contacts.map((contact: Contact & { booth?: any }) => (
                    <tr
                      key={contact.id}
                      className="hover:bg-gray-50 cursor-pointer"
                      onClick={() => setDetailViewContact(contact)}
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                        {contact.booth?.ac?.ac_name || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                        {contact.booth?.booth_uid || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{contact.contact_name}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{contact.phone_e164}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                          {contact.role.replace(/_/g, ' ').toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                        {contact.escalation_l1_name || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                        {contact.escalation_l2_name || '-'}
                      </td>
                      <td
                        className="px-6 py-3 whitespace-nowrap text-right text-sm font-medium"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => (window.location.href = `/contacts/${contact.id}/edit`)}
                            className="text-gray-600 hover:text-gray-900"
                            title="Edit Contact"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(contact)}
                            className="text-red-600 hover:text-red-900"
                            title="Delete Contact"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {contactsData && contactsData.total > 0 && (
              <div className="flex items-center justify-between mt-6 bg-white px-6 py-4 rounded-lg shadow">
                <div className="flex items-center gap-4">
                  <div className="text-sm text-gray-700">
                    Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to{' '}
                    <span className="font-medium">
                      {Math.min(page * limit, contactsData.total)}
                    </span>{' '}
                    of <span className="font-medium">{contactsData.total}</span> results
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-700">Per page:</label>
                    <select
                      value={limit}
                      onChange={(e) => {
                        setLimit(Number(e.target.value));
                        setPage(1);
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={200}>200</option>
                      <option value={500}>500</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setPage((p) => p + 1)}
                    disabled={page * limit >= contactsData.total}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-gray-200 flex-shrink-0">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Import Contacts from CSV</h3>
                <button
                  onClick={() => setShowImportModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {/* Download Template */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                <div className="flex items-start gap-3">
                  <Download className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-blue-900 mb-1">
                      Download CSV Template
                    </p>
                    <p className="text-xs text-blue-700 mb-3">
                      Use this template to format your contacts data correctly
                    </p>
                    <button
                      onClick={downloadTemplate}
                      className="text-sm bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                    >
                      Download Template
                    </button>
                  </div>
                </div>
              </div>

              {/* File Upload */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select CSV File
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleFileSelect}
                  className="block w-full text-sm text-gray-500
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-lg file:border-0
                    file:text-sm file:font-medium
                    file:bg-blue-50 file:text-blue-700
                    hover:file:bg-blue-100
                    cursor-pointer"
                />
                {csvFile && (
                  <p className="mt-2 text-sm text-gray-600">
                    Selected: <span className="font-medium">{csvFile.name}</span>
                  </p>
                )}
              </div>

              {/* Import Progress */}
              {importProgress && (
                <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex items-center gap-3 mb-3">
                    {importProgress.success + importProgress.failed === importProgress.total ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : (
                      <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                    )}
                    <p className="font-medium text-gray-900">
                      {importProgress.success + importProgress.failed === importProgress.total
                        ? 'Import Complete'
                        : 'Importing Contacts...'}
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-3">
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                      <span>
                        Uploaded {importProgress.success + importProgress.failed} of {importProgress.total} contacts
                      </span>
                      <span>
                        {Math.round(((importProgress.success + importProgress.failed) / importProgress.total) * 100)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div
                        className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                        style={{
                          width: `${((importProgress.success + importProgress.failed) / importProgress.total) * 100}%`,
                        }}
                      ></div>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-4 mb-3">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-900">{importProgress.total}</p>
                      <p className="text-xs text-gray-500">Total</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">{importProgress.success}</p>
                      <p className="text-xs text-gray-500">Successful</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-red-600">{importProgress.failed}</p>
                      <p className="text-xs text-gray-500">Failed</p>
                    </div>
                  </div>

                  {/* Errors */}
                  {importProgress.errors.length > 0 && (
                    <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <p className="text-sm font-medium text-red-900 mb-2 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        Errors ({importProgress.errors.length}):
                      </p>
                      <ul className="text-xs text-red-700 space-y-1 max-h-32 overflow-auto">
                        {importProgress.errors.map((error, i) => (
                          <li key={i} className="font-mono">• {error}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* CSV Format Info */}
              <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
                <p className="font-medium text-gray-900 mb-2">CSV Format Requirements:</p>
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-gray-700 mb-1">Required Fields (*):</p>
                    <ul className="space-y-1 ml-4">
                      <li>• <span className="font-medium">Assembly Constituency Number:</span> AC number (e.g., 001, 002, 003) - must exist in system</li>
                      <li>• <span className="font-medium">Polling Booth Number:</span> Booth number within the AC (e.g., 1, 2, 3) - must exist for the specified AC</li>
                      <li>• <span className="font-medium">Role:</span> Role key from your Roles settings (e.g., worker, l1_supervisor, l2_manager)</li>
                      <li>• <span className="font-medium">Contact Name:</span> Full name of the contact person</li>
                      <li>• <span className="font-medium">Phone Number:</span> 10-digit mobile number in E.164 format with +91 prefix (e.g., +919876543210)</li>
                      <li>• <span className="font-medium">Preferred Language:</span> Language code - en, hi, mr, bn, te, ta, gu, kn, ml, or pa</li>
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-700 mb-1">Optional Fields:</p>
                    <ul className="space-y-1 ml-4">
                      <li>• <span className="font-medium">Priority:</span> Priority level (1-10, where 1 is highest). Default: 1</li>
                      <li>• <span className="font-medium">L1 Name:</span> L1 escalation contact name</li>
                      <li>• <span className="font-medium">L1 Role:</span> L1 escalation contact role key</li>
                      <li>• <span className="font-medium">L1 Phone:</span> L1 escalation phone number in E.164 format (+91...)</li>
                      <li>• <span className="font-medium">L2 Name:</span> L2 escalation contact name</li>
                      <li>• <span className="font-medium">L2 Role:</span> L2 escalation contact role key</li>
                      <li>• <span className="font-medium">L2 Phone:</span> L2 escalation phone number in E.164 format (+91...)</li>
                    </ul>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2 mt-2">
                    <p className="font-semibold text-blue-900 mb-1">Important Notes:</p>
                    <ul className="space-y-1 ml-4 text-blue-800">
                      <li>• AC Number and Booth Number must be entered separately (not as combined booth_uid)</li>
                      <li>• Phone numbers must include +91 prefix (e.g., +919876543210)</li>
                      <li>• Role keys must match exactly as defined in Settings → Roles</li>
                      <li>• Both AC and Booth must exist in the system before importing contacts</li>
                      <li>• Leave optional fields empty if not applicable</li>
                      <li>• Lines starting with # are treated as comments and ignored</li>
                    </ul>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded px-3 py-2 mt-2">
                    <p className="font-semibold text-green-900 mb-1">Example:</p>
                    <div className="font-mono text-green-800 text-xs">
                      <div>ac_number,booth_number,role,contact_name,phone_e164,...</div>
                      <div className="mt-1">001,1,worker,John Doe,+911234567890,1,en,...</div>
                      <div>001,2,worker,Jane Smith,+919876543210,1,hi,...</div>
                      <div>002,1,l1_supervisor,Bob Manager,+919988776655,1,en,...</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg border-t border-gray-200 flex-shrink-0">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-white"
              >
                Cancel
              </button>
              <button
                onClick={handleImport}
                disabled={!csvFile || isImporting}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isImporting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isImporting ? 'Importing...' : 'Import'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      {detailViewContact && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">Contact Details</h2>
              <button
                onClick={() => setDetailViewContact(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Primary Contact Info */}
              <div>
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                  Primary Contact
                </h3>
                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium text-gray-500">Name</label>
                      <p className="text-sm text-gray-900 mt-1">{detailViewContact.contact_name}</p>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500">Role</label>
                      <p className="text-sm text-gray-900 mt-1">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                          {detailViewContact.role.replace(/_/g, ' ').toUpperCase()}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        Primary Phone
                      </label>
                      <p className="text-sm text-gray-900 mt-1">{detailViewContact.phone_e164}</p>
                    </div>
                    {detailViewContact.phone_secondary && (
                      <div>
                        <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          Secondary Phone
                        </label>
                        <p className="text-sm text-gray-900 mt-1">{detailViewContact.phone_secondary}</p>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        Booth
                      </label>
                      <p className="text-sm text-gray-900 mt-1">
                        {(detailViewContact as any).booth?.booth_uid || '-'}
                      </p>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500">Language</label>
                      <p className="text-sm text-gray-900 mt-1">
                        {detailViewContact.language || 'English'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* L1 Escalation Contact */}
              {(detailViewContact.escalation_l1_name || detailViewContact.escalation_l1_phone || (detailViewContact as any).escalation_l1_role) && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                    L1 Escalation Contact
                  </h3>
                  <div className="bg-orange-50 rounded-lg p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-medium text-gray-500">Name</label>
                        <p className="text-sm text-gray-900 mt-1">
                          {detailViewContact.escalation_l1_name || '-'}
                        </p>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-gray-500">Role</label>
                        <p className="text-sm text-gray-900 mt-1">
                          {(detailViewContact as any).escalation_l1_role || '-'}
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        Phone
                      </label>
                      <p className="text-sm text-gray-900 mt-1">
                        {detailViewContact.escalation_l1_phone || '-'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* L2 Escalation Contact */}
              {(detailViewContact.escalation_l2_name || detailViewContact.escalation_l2_phone || (detailViewContact as any).escalation_l2_role) && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                    L2 Escalation Contact
                  </h3>
                  <div className="bg-red-50 rounded-lg p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-medium text-gray-500">Name</label>
                        <p className="text-sm text-gray-900 mt-1">
                          {detailViewContact.escalation_l2_name || '-'}
                        </p>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-gray-500">Role</label>
                        <p className="text-sm text-gray-900 mt-1">
                          {(detailViewContact as any).escalation_l2_role || '-'}
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        Phone
                      </label>
                      <p className="text-sm text-gray-900 mt-1">
                        {detailViewContact.escalation_l2_phone || '-'}
                        </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Metadata */}
              <div>
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                  Additional Information
                </h3>
                <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-xs text-gray-600">
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className={detailViewContact.active ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
                      {detailViewContact.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Priority:</span>
                    <span className="font-medium">{detailViewContact.priority || 'Normal'}</span>
                  </div>
                  {detailViewContact.created_at && (
                    <div className="flex justify-between">
                      <span>Created:</span>
                      <span>{new Date(detailViewContact.created_at).toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 border-t border-gray-200">
              <button
                onClick={() => setDetailViewContact(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-white"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setDetailViewContact(null);
                  window.location.href = `/contacts/${detailViewContact.id}/edit`;
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"
              >
                <Edit className="w-4 h-4" />
                Edit Contact
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalContact && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Delete Contact</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Are you sure you want to delete{' '}
                    <span className="font-medium">{deleteModalContact.contact_name}</span>? This
                    action cannot be undone.
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg">
              <button
                onClick={() => setDeleteModalContact(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
              >
                {deleteMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
