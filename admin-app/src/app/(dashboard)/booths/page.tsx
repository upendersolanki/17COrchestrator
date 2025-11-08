'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { boothsApi, acsApi, boothUrlApi } from '@/lib/api';
import type { Booth, AC } from '@shared/types/database.types';
import { BoothStatus } from '@shared/types/database.types';
import {
  MapPin,
  Search,
  Filter,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
  Loader2,
  Eye,
  Link as LinkIcon,
  Copy,
  Check,
  Upload,
  Download,
  FileText,
} from 'lucide-react';
import Link from 'next/link';

const STATUS_OPTIONS: { value: BoothStatus | 'all'; label: string; color: string }[] = [
  { value: 'all', label: 'All Statuses', color: 'gray' },
  { value: BoothStatus.PENDING, label: 'Pending', color: 'yellow' },
  { value: BoothStatus.SUBMITTED_UNVERIFIED, label: 'Submitted (Unverified)', color: 'blue' },
  { value: BoothStatus.VERIFIED, label: 'Verified', color: 'green' },
  { value: BoothStatus.INVALID, label: 'Invalid', color: 'red' },
];

const STATUS_STYLES: Record<BoothStatus, { bg: string; text: string; icon: any }> = {
  pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock },
  submitted_unverified: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Eye },
  verified: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle },
  invalid: { bg: 'bg-red-100', text: 'text-red-800', icon: AlertCircle },
};

export default function BoothsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [selectedAC, setSelectedAC] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<BoothStatus | 'all'>('all');
  const [reminderCycleFilter, setReminderCycleFilter] = useState<number | 'all'>('all');
  const [filterDistrict, setFilterDistrict] = useState('');
  const [filterState, setFilterState] = useState('');
  const [filterElectionDate, setFilterElectionDate] = useState('');
  const [filterACActive, setFilterACActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Read AC filter from URL on mount
  useEffect(() => {
    const acParam = searchParams.get('ac');
    if (acParam) {
      setSelectedAC(acParam);
      setShowFilters(true); // Show filters when coming from AC page
    }
  }, [searchParams]);

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);

  // Modals
  const [deleteModalBooth, setDeleteModalBooth] = useState<Booth | null>(null);
  const [uploadLinkModal, setUploadLinkModal] = useState<{ booth: Booth; link: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showCSVUploadModal, setShowCSVUploadModal] = useState(false);
  const [csvFile, setCSVFile] = useState<File | null>(null);
  const [csvImportResults, setCSVImportResults] = useState<{
    total: number;
    created: number;
    skipped: number;
    errors: Array<{ row: number; booth_uid: string; error: string }>;
  } | null>(null);

  // Fetch ACs for filter
  const { data: acs = [] } = useQuery<AC[]>({
    queryKey: ['acs'],
    queryFn: acsApi.getAll,
  });

  // Compute unique districts and states from ACs
  const uniqueDistricts = useMemo(() => {
    if (!acs) return [];
    const districts = [...new Set(acs.map(ac => ac.district).filter(Boolean))];
    return districts.sort();
  }, [acs]);

  const uniqueStates = useMemo(() => {
    if (!acs) return [];
    const states = [...new Set(acs.map(ac => ac.state).filter(Boolean))];
    return states.sort();
  }, [acs]);

  const uniqueElectionDates = useMemo(() => {
    if (!acs) return [];
    const dates = [...new Set(acs.map(ac => ac.election_date).filter(Boolean))];
    return dates.sort();
  }, [acs]);

  // Build query params
  const buildQueryParams = () => {
    const params: any = { page, limit };
    if (selectedAC !== 'all') params.ac_id = selectedAC;
    if (selectedStatus !== 'all') params.status = selectedStatus;
    if (reminderCycleFilter !== 'all' && typeof reminderCycleFilter === 'number') {
      params.reminder_cycle_gte = reminderCycleFilter;
    }
    if (filterDistrict) params.district = filterDistrict;
    if (filterState) params.state = filterState;
    if (filterElectionDate) params.election_date = filterElectionDate;
    if (filterACActive !== 'all') params.ac_is_active = filterACActive === 'active';
    if (debouncedSearchQuery.trim()) params.search = debouncedSearchQuery.trim();
    return params;
  };

  // Fetch booths
  const { data: boothsData, isLoading } = useQuery({
    queryKey: ['booths', page, selectedAC, selectedStatus, reminderCycleFilter, filterDistrict, filterState, filterElectionDate, filterACActive, debouncedSearchQuery],
    queryFn: () => boothsApi.getAll(buildQueryParams()),
    placeholderData: (previousData) => previousData,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => boothsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booths'] });
      setDeleteModalBooth(null);
    },
  });

  // Get booth upload link mutation (token-based)
  const uploadLinkMutation = useMutation({
    mutationFn: (id: string) => boothsApi.getUploadLink(id),
    onSuccess: (data, boothId) => {
      const booth = boothsData?.data.find((b: Booth) => b.id === boothId);
      if (booth) {
        setUploadLinkModal({ booth, link: data.upload_link });
      }
    },
  });

  // CSV Import mutation
  const csvImportMutation = useMutation({
    mutationFn: (file: File) => boothsApi.bulkImportCSV(file),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['booths'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setCSVImportResults(data);
      setCSVFile(null);
    },
  });

  const handleDelete = (booth: Booth) => {
    setDeleteModalBooth(booth);
  };

  const confirmDelete = async () => {
    if (deleteModalBooth) {
      await deleteMutation.mutateAsync(deleteModalBooth.id);
    }
  };

  const handleGetUploadLink = (booth: Booth) => {
    uploadLinkMutation.mutate(booth.id);
  };

  const handleCopyLink = async () => {
    if (!uploadLinkModal?.link) return;

    try {
      // Try modern Clipboard API first (requires HTTPS or localhost)
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(uploadLinkModal.link);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
        return;
      }

      // Fallback to older method for HTTP contexts
      const textArea = document.createElement('textarea');
      textArea.value = uploadLinkModal.link;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();

      try {
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);

        if (successful) {
          setLinkCopied(true);
          setTimeout(() => setLinkCopied(false), 2000);
        } else {
          console.error('Failed to copy text using execCommand');
          alert('Failed to copy link. Please copy manually: ' + uploadLinkModal.link);
        }
      } catch (err) {
        document.body.removeChild(textArea);
        console.error('Failed to copy text:', err);
        alert('Failed to copy link. Please copy manually: ' + uploadLinkModal.link);
      }
    } catch (err) {
      console.error('Failed to copy link:', err);
      alert('Failed to copy link. Please copy manually: ' + uploadLinkModal.link);
    }
  };

  const closeUploadLinkModal = () => {
    setUploadLinkModal(null);
    setLinkCopied(false);
  };

  const handleCSVUpload = () => {
    setShowCSVUploadModal(true);
    setCSVImportResults(null);
    setCSVFile(null);
  };

  const handleCSVFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCSVFile(file);
    }
  };

  const handleCSVImport = async () => {
    if (!csvFile) {
      alert('Please select a CSV file');
      return;
    }
    await csvImportMutation.mutateAsync(csvFile);
  };

  const handleDownloadSample = () => {
    const csvContent = `ac_number,booth_number,booth_name
101,1,Sample Booth 1 - Government School
101,2,Sample Booth 2 - Community Center
101,3,Sample Booth 3 - Primary School
102,1,Sample Booth 1 - High School
102,2,Sample Booth 2 - Municipal Hall`;

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_booths.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedAC('all');
    setSelectedStatus('all');
    setReminderCycleFilter('all');
    setFilterDistrict('');
    setFilterState('');
    setFilterElectionDate('');
    setFilterACActive('all');
    setPage(1);
  };

  const activeFiltersCount =
    (selectedAC !== 'all' ? 1 : 0) +
    (selectedStatus !== 'all' ? 1 : 0) +
    (reminderCycleFilter !== 'all' ? 1 : 0) +
    (filterDistrict ? 1 : 0) +
    (filterState ? 1 : 0) +
    (filterElectionDate ? 1 : 0) +
    (filterACActive !== 'all' ? 1 : 0) +
    (debouncedSearchQuery ? 1 : 0);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Booths</h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage polling booths and their submission status
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleCSVUpload}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Upload CSV
            </button>
            <Link
              href="/booths/create"
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Booth
            </Link>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Booth ID, UID, Name, or AC Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Filter Toggle */}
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

        {/* Filter Panel */}
        {showFilters && (
          <div className="mt-4 grid grid-cols-7 gap-4 p-4 bg-gray-50 rounded-lg">
            {/* AC Filter */}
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

            {/* District Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">District</label>
              <select
                value={filterDistrict}
                onChange={(e) => setFilterDistrict(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Districts</option>
                {uniqueDistricts.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>
            </div>

            {/* State Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">State</label>
              <select
                value={filterState}
                onChange={(e) => setFilterState(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All States</option>
                {uniqueStates.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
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

            {/* Reminder Cycle Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reminder Cycle
              </label>
              <select
                value={reminderCycleFilter}
                onChange={(e) =>
                  setReminderCycleFilter(
                    e.target.value === 'all' ? 'all' : parseInt(e.target.value)
                  )
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All Cycles</option>
                <option value="0">Cycle 0 (No reminders)</option>
                <option value="1">Cycle 1</option>
                <option value="2">Cycle 2</option>
                <option value="3">Cycle 3+</option>
              </select>
            </div>

            {/* Election Date Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Election Date</label>
              <select
                value={filterElectionDate}
                onChange={(e) => setFilterElectionDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Dates</option>
                {uniqueElectionDates.map((date) => (
                  <option key={date} value={date}>
                    {(() => {
                      const [year, month, day] = date.split('-');
                      return `${month}/${day}/${year}`;
                    })()}
                  </option>
                ))}
              </select>
            </div>

            {/* AC Active Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">AC Status</label>
              <select
                value={filterACActive}
                onChange={(e) => setFilterACActive(e.target.value as 'all' | 'active' | 'inactive')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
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
        ) : boothsData?.data.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500">
            <MapPin className="w-12 h-12 mb-4 text-gray-400" />
            <p className="text-lg font-medium">No booths found</p>
            <p className="text-sm mt-1">Try adjusting your filters or create a new booth</p>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Booth UID
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      AC Number
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      AC Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      District
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      State
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Election Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      AC Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Cycle
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      L1 Contact
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      L2 Contact
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {boothsData?.data.map((booth: Booth & { ac?: AC; uploads?: any[] }) => {
                    // Calculate actual status based on upload verification (same logic as detail page)
                    let actualStatus = booth.status;
                    if (booth.status === 'verified' || booth.status === 'submitted_unverified') {
                      const uploads = booth.uploads || [];
                      const hasUploads = uploads.length > 0;

                      const allUploadsVerifiedAndValid = hasUploads && uploads.every((upload: any) =>
                        upload.manual_verified === true && upload.manual_is_valid === true
                      );

                      if (!allUploadsVerifiedAndValid) {
                        actualStatus = 'submitted_unverified';
                      } else {
                        actualStatus = 'verified';
                      }
                    }

                    const statusStyle = STATUS_STYLES[actualStatus];
                    const StatusIcon = statusStyle.icon;

                    return (
                      <tr
                        key={booth.id}
                        onClick={() => router.push(`/booths/${booth.id}`)}
                        className="hover:bg-gray-50 cursor-pointer"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-medium text-gray-900">{booth.booth_uid}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{booth.ac?.ac_number || '-'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{booth.ac?.ac_name || '-'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{booth.ac?.district || '-'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{booth.ac?.state || '-'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {booth.ac?.election_date ? (() => {
                              const [year, month, day] = booth.ac.election_date.split('-');
                              return `${month}/${day}/${year}`;
                            })() : '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded ${booth.ac?.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                            {booth.ac?.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyle.bg} ${statusStyle.text}`}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {statusStyle.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm text-gray-900">{booth.reminder_cycle}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {(booth as any).l1_contact_name || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {(booth as any).l2_contact_name || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleGetUploadLink(booth);
                              }}
                              className="text-blue-600 hover:text-blue-900"
                              title="Get Booth Link"
                            >
                              <LinkIcon className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(booth);
                              }}
                              className="text-red-600 hover:text-red-900"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {boothsData && boothsData.total > 0 && (
              <div className="flex items-center justify-between mt-6 bg-white px-6 py-4 rounded-lg shadow">
                <div className="flex items-center gap-4">
                  <div className="text-sm text-gray-700">
                    Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to{' '}
                    <span className="font-medium">
                      {Math.min(page * limit, boothsData.total)}
                    </span>{' '}
                    of <span className="font-medium">{boothsData.total}</span> results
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
                    disabled={page * limit >= boothsData.total}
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

      {/* Delete Confirmation Modal */}
      {deleteModalBooth && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Delete Booth</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Are you sure you want to delete booth{' '}
                    <span className="font-medium">{deleteModalBooth.booth_uid}</span>? This action
                    cannot be undone.
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg">
              <button
                onClick={() => setDeleteModalBooth(null)}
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

      {/* Booth Link Modal */}
      {uploadLinkModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <LinkIcon className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Booth Link</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Share this link with booth contacts to submit Form 17C data for booth{' '}
                    <span className="font-medium">{uploadLinkModal.booth.booth_uid}</span>
                  </p>

                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
                    <div className="flex items-center gap-3">
                      <code className="flex-1 text-sm text-gray-800 break-all">
                        {uploadLinkModal.link}
                      </code>
                      <button
                        onClick={handleCopyLink}
                        className="flex-shrink-0 flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                      >
                        {linkCopied ? (
                          <>
                            <Check className="w-4 h-4" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-xs text-blue-800">
                      <span className="font-semibold">Note:</span> This is a permanent link specific to this booth.
                      Share it with booth contacts to allow them to submit Form 17C data.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg">
              <button
                onClick={closeUploadLinkModal}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Upload Modal */}
      {showCSVUploadModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Bulk Import Booths from CSV</h3>
                <button
                  onClick={() => {
                    setShowCSVUploadModal(false);
                    setCSVImportResults(null);
                    setCSVFile(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6">
              {!csvImportResults ? (
                <div className="space-y-4">
                  {/* Download Sample */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <FileText className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-blue-900 mb-1">Need a template?</h4>
                        <p className="text-sm text-blue-700 mb-3">
                          Download our sample CSV file to see the required format. Required fields: ac_number, booth_number, booth_name
                        </p>
                        <button
                          onClick={handleDownloadSample}
                          className="flex items-center gap-2 text-sm bg-blue-600 text-white px-3 py-2 rounded-lg hover:bg-blue-700"
                        >
                          <Download className="w-4 h-4" />
                          Download Sample CSV
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* File Upload */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select CSV File
                    </label>
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleCSVFileChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    {csvFile && (
                      <p className="mt-2 text-sm text-gray-600">
                        Selected: <span className="font-medium">{csvFile.name}</span>
                      </p>
                    )}
                  </div>

                  {/* Instructions */}
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">CSV Format Instructions</h4>
                    <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                      <li>First row must be the header with column names</li>
                      <li>Required columns: ac_number, booth_number, booth_name</li>
                      <li>The AC must already exist in the system (use the AC number)</li>
                      <li>Duplicate booth UIDs will be skipped</li>
                      <li>Booth UID will be auto-generated as: ac_number-booth_number (e.g., 101-001)</li>
                      <li>Upload tokens will be automatically generated for each booth</li>
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Results Summary */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <div className="text-2xl font-bold text-blue-900">{csvImportResults.total}</div>
                      <div className="text-sm text-blue-700">Total Records</div>
                    </div>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="text-2xl font-bold text-green-900">{csvImportResults.created}</div>
                      <div className="text-sm text-green-700">Created</div>
                    </div>
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <div className="text-2xl font-bold text-yellow-900">{csvImportResults.skipped}</div>
                      <div className="text-sm text-yellow-700">Skipped</div>
                    </div>
                  </div>

                  {/* Errors */}
                  {csvImportResults.errors.length > 0 && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <h4 className="text-sm font-medium text-red-900 mb-3">
                        Errors ({csvImportResults.errors.length})
                      </h4>
                      <div className="max-h-60 overflow-auto space-y-2">
                        {csvImportResults.errors.map((error, idx) => (
                          <div key={idx} className="text-sm bg-white rounded p-2 border border-red-100">
                            <div className="font-medium text-red-900">
                              Row {error.row}: {error.booth_uid}
                            </div>
                            <div className="text-red-700">{error.error}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {csvImportResults.errors.length === 0 && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
                      <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                      <div>
                        <h4 className="text-sm font-medium text-green-900">Import Successful!</h4>
                        <p className="text-sm text-green-700">All records were imported without errors.</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg border-t border-gray-200">
              {!csvImportResults ? (
                <>
                  <button
                    onClick={() => {
                      setShowCSVUploadModal(false);
                      setCSVFile(null);
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCSVImport}
                    disabled={!csvFile || csvImportMutation.isPending}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {csvImportMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                    Upload & Import
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setShowCSVUploadModal(false);
                    setCSVImportResults(null);
                    setCSVFile(null);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
