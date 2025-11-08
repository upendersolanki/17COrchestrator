'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { acsApi, appSettingsApi } from '@/lib/api';
import type { AC } from '@shared/types/database.types';
import {
  MapPinned,
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle,
  X,
  Building2,
  CheckSquare,
  Square,
  Power,
  PowerOff,
  Upload,
  Download,
  FileText,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ACsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAC, setEditingAC] = useState<AC | null>(null);
  const [deleteModalAC, setDeleteModalAC] = useState<AC | null>(null);
  const [showCSVUploadModal, setShowCSVUploadModal] = useState(false);
  const [csvFile, setCSVFile] = useState<File | null>(null);
  const [csvImportResults, setCSVImportResults] = useState<{
    total: number;
    created: number;
    skipped: number;
    errors: Array<{ row: number; ac_number: string; error: string }>;
  } | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');

  // Filter state
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterElectionDate, setFilterElectionDate] = useState('');
  const [filterState, setFilterState] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('');

  // Bulk selection state
  const [selectedACIds, setSelectedACIds] = useState<string[]>([]);

  // Toast/notification state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // States management
  const [states, setStates] = useState<string[]>([]);

  // Fetch states from settings
  const { data: statesData } = useQuery({
    queryKey: ['states'],
    queryFn: () => appSettingsApi.getByKey('states'),
  });

  // Update states when data is fetched
  useEffect(() => {
    if (statesData?.setting_value) {
      try {
        const parsedStates = JSON.parse(statesData.setting_value);
        setStates(Array.isArray(parsedStates) ? parsedStates : []);
      } catch (e) {
        setStates([]);
      }
    } else if (statesData === null) {
      // Setting doesn't exist yet, start with empty array
      setStates([]);
    }
  }, [statesData]);

  // Form state
  const [formData, setFormData] = useState({
    ac_number: '',
    ac_name: '',
    district: '',
    state: '',
    election_date: '',
    election_start_time: '07:00',
    election_end_time: '18:00',
  });

  // Fetch ACs
  const { data: acs, isLoading } = useQuery<AC[]>({
    queryKey: ['acs', searchQuery, filterStatus, filterElectionDate, filterState, filterDistrict],
    queryFn: () => {
      const params: any = {};
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (filterStatus !== 'all') params.is_active = filterStatus === 'active';
      if (filterElectionDate) params.election_date = filterElectionDate;
      if (filterState) params.state = filterState;
      if (filterDistrict) params.district = filterDistrict;
      return acsApi.getAll(params);
    },
    staleTime: 30000, // Consider data fresh for 30 seconds
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => acsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acs'] });
      setShowCreateModal(false);
      resetForm();
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: typeof formData }) =>
      acsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acs'] });
      setEditingAC(null);
      resetForm();
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => acsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acs'] });
      setDeleteModalAC(null);
    },
  });

  // Bulk update status mutation
  const bulkUpdateStatusMutation = useMutation({
    mutationFn: ({ ac_ids, is_active }: { ac_ids: string[]; is_active: boolean }) =>
      acsApi.bulkUpdateStatus(ac_ids, is_active),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['acs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setSelectedACIds([]);
      const action = variables.is_active ? 'activated' : 'deactivated';
      setToast({
        message: `Successfully ${action} ${variables.ac_ids.length} AC${variables.ac_ids.length > 1 ? 's' : ''}`,
        type: 'success',
      });
      // Auto-hide toast after 3 seconds
      setTimeout(() => setToast(null), 3000);
    },
    onError: (error: any) => {
      setToast({
        message: error.response?.data?.message || 'Failed to update AC status',
        type: 'error',
      });
      setTimeout(() => setToast(null), 5000);
    },
  });

  // CSV Import mutation
  const csvImportMutation = useMutation({
    mutationFn: (file: File) => acsApi.bulkImportCSV(file),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['acs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setCSVImportResults(data);
      setCSVFile(null);
      setToast({
        message: `Successfully imported ${data.created} AC${data.created > 1 ? 's' : ''}`,
        type: 'success',
      });
      setTimeout(() => setToast(null), 3000);
    },
    onError: (error: any) => {
      setToast({
        message: error.response?.data?.message || 'Failed to import CSV',
        type: 'error',
      });
      setTimeout(() => setToast(null), 5000);
    },
  });

  const resetForm = () => {
    setFormData({
      ac_number: '',
      ac_name: '',
      district: '',
      state: states.length > 0 ? states[0] : '',
      election_date: '',
      election_start_time: '07:00',
      election_end_time: '18:00',
    });
  };

  const handleCreate = () => {
    resetForm();
    setShowCreateModal(true);
  };

  const handleEdit = (ac: AC) => {
    setFormData({
      ac_number: ac.ac_number,
      ac_name: ac.ac_name,
      district: ac.district || '',
      state: states.length > 0 ? states[0] : '',
      election_date: ac.election_date || '',
      election_start_time: ac.election_start_time || '07:00',
      election_end_time: ac.election_end_time || '18:00',
    });
    setEditingAC(ac);
  };

  const handleDelete = (ac: AC) => {
    setDeleteModalAC(ac);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.ac_number.trim() || !formData.ac_name.trim()) {
      alert('AC Number and Name are required');
      return;
    }

    if (!formData.state.trim()) {
      alert('State is required');
      return;
    }

    if (!formData.election_date) {
      alert('Poll Date is required');
      return;
    }

    if (editingAC) {
      await updateMutation.mutateAsync({ id: editingAC.id, data: formData });
    } else {
      await createMutation.mutateAsync(formData);
    }
  };

  const confirmDelete = async () => {
    if (deleteModalAC) {
      await deleteMutation.mutateAsync(deleteModalAC.id);
    }
  };

  const calculateStats = (ac: AC & { total_booths?: number; submitted_booths?: number; verified_booths?: number }) => {
    const total = ac.total_booths || 0;
    const submitted = ac.submitted_booths || 0;
    const verified = ac.verified_booths || 0;
    const submissionRate = total > 0 ? Math.round((submitted / total) * 100) : 0;
    const verificationRate = total > 0 ? Math.round((verified / total) * 100) : 0;
    return { submissionRate, verificationRate };
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedACIds.length === (acs?.length || 0)) {
      setSelectedACIds([]);
    } else {
      setSelectedACIds(acs?.map((ac) => ac.id) || []);
    }
  };

  const handleSelectAC = (acId: string) => {
    setSelectedACIds((prev) =>
      prev.includes(acId) ? prev.filter((id) => id !== acId) : [...prev, acId]
    );
  };

  const handleBulkActivate = async () => {
    if (selectedACIds.length === 0) return;
    await bulkUpdateStatusMutation.mutateAsync({ ac_ids: selectedACIds, is_active: true });
  };

  const handleBulkDeactivate = async () => {
    if (selectedACIds.length === 0) return;
    await bulkUpdateStatusMutation.mutateAsync({ ac_ids: selectedACIds, is_active: false });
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
    const csvContent = `ac_number,ac_name,district,state,election_date,election_start_time,election_end_time,is_active
101,Sample AC 1,Sample District 1,Bihar,2025-02-15,07:00:00,18:00:00,true
102,Sample AC 2,Sample District 2,Bihar,2025-02-15,07:00:00,18:00:00,true
103,Sample AC 3,Sample District 1,Bihar,2025-02-15,07:00:00,18:00:00,false`;

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_acs.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  // Extract unique values for filters
  const uniqueDistricts = useMemo(() => {
    if (!acs) return [];
    const districts = [...new Set(acs.map(ac => ac.district).filter(Boolean))];
    return districts.sort();
  }, [acs]);

  const uniqueElectionDates = useMemo(() => {
    if (!acs) return [];
    const dates = [...new Set(acs.map(ac => ac.election_date).filter(Boolean))];
    return dates.sort();
  }, [acs]);

  return (
    <div className="flex flex-col h-full">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-lg flex items-center gap-2 ${
          toast.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
        }`}>
          {toast.type === 'success' ? (
            <CheckCircle className="w-5 h-5" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
          <span className="font-medium">{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Assembly Constituencies</h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage Assembly Constituencies (ACs) and view booth statistics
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
            <button
              onClick={handleCreate}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add AC
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar and Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-4 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by AC Number, Name, or District..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Status Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | 'active' | 'inactive')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* Election Date Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Election Date</label>
            <select
              value={filterElectionDate}
              onChange={(e) => setFilterElectionDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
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

          {/* State Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">State</label>
            <select
              value={filterState}
              onChange={(e) => setFilterState(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="">All States</option>
              {states.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </div>

          {/* District Filter */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">District</label>
            <select
              value={filterDistrict}
              onChange={(e) => setFilterDistrict(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="">All Districts</option>
              {uniqueDistricts.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bulk Actions */}
        <div className="flex items-center gap-4 mt-4">
          {selectedACIds.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 font-medium">
                {selectedACIds.length} selected
              </span>
              <button
                onClick={handleBulkActivate}
                disabled={bulkUpdateStatusMutation.isPending}
                className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {bulkUpdateStatusMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Power className="w-4 h-4" />
                )}
                Activate
              </button>
              <button
                onClick={handleBulkDeactivate}
                disabled={bulkUpdateStatusMutation.isPending}
                className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {bulkUpdateStatusMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <PowerOff className="w-4 h-4" />
                )}
                Deactivate
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : !acs || acs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500">
            <Building2 className="w-12 h-12 mb-4 text-gray-400" />
            <p className="text-lg font-medium">No Assembly Constituencies found</p>
            <p className="text-sm mt-1">Create your first AC to get started</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <button
                      onClick={handleSelectAll}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      {selectedACIds.length === acs?.length && acs.length > 0 ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    AC
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Poll Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Timings
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Booths
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Submission
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Verification
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {acs.map((ac: AC & { total_booths?: number; submitted_booths?: number; verified_booths?: number }) => {
                  const { submissionRate, verificationRate } = calculateStats(ac);

                  return (
                    <tr
                      key={ac.id}
                      className="hover:bg-gray-50 cursor-pointer"
                    >
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleSelectAC(ac.id)}
                          className="text-gray-500 hover:text-gray-700"
                        >
                          {selectedACIds.includes(ac.id) ? (
                            <CheckSquare className="w-5 h-5 text-blue-600" />
                          ) : (
                            <Square className="w-5 h-5" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="flex items-center">
                          <div className={`w-3 h-3 rounded-full ${
                            ac.is_active ? 'bg-green-500' : 'bg-red-500'
                          }`} title={ac.is_active ? 'Active' : 'Inactive'}></div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="font-medium text-gray-900">{ac.ac_number}</div>
                      </td>
                      <td className="px-4 py-3" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="text-sm font-medium text-gray-900">{ac.ac_name}</div>
                        <div className="text-xs text-gray-500">{ac.district || '-'}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="text-sm text-gray-900">
                          {ac.election_date ? (() => {
                            const [year, month, day] = ac.election_date.split('-');
                            return `${month}/${day}/${year}`;
                          })() : '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="text-xs text-gray-900">
                          {ac.election_start_time || '-'} - {ac.election_end_time || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="text-sm text-gray-900">{ac.total_booths || 0}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-200 rounded-full h-2 w-16">
                            <div
                              className="bg-blue-600 h-2 rounded-full"
                              style={{ width: `${submissionRate}%` }}
                            ></div>
                          </div>
                          <span className="text-xs font-medium text-gray-900 min-w-[2.5rem]">
                            {submissionRate}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={() => router.push(`/acs/${ac.id}`)}>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-200 rounded-full h-2 w-16">
                            <div
                              className="bg-green-600 h-2 rounded-full"
                              style={{ width: `${verificationRate}%` }}
                            ></div>
                          </div>
                          <span className="text-xs font-medium text-gray-900 min-w-[2.5rem]">
                            {verificationRate}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleEdit(ac)}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(ac)}
                            className="text-red-600 hover:text-red-900"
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
        )}
      </div>

      {/* Create/Edit Modal */}
      {(showCreateModal || editingAC) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">
                  {editingAC ? 'Edit Assembly Constituency' : 'Create Assembly Constituency'}
                </h3>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setEditingAC(null);
                    resetForm();
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    AC Number *
                  </label>
                  <input
                    type="text"
                    value={formData.ac_number}
                    onChange={(e) => setFormData({ ...formData, ac_number: e.target.value })}
                    placeholder="e.g., 001"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    AC Name *
                  </label>
                  <input
                    type="text"
                    value={formData.ac_name}
                    onChange={(e) => setFormData({ ...formData, ac_name: e.target.value })}
                    placeholder="e.g., Khairatabad"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    District
                  </label>
                  <input
                    type="text"
                    value={formData.district}
                    onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                    placeholder="e.g., Hyderabad"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">State *</label>
                  {states.length > 0 ? (
                    <select
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    >
                      <option value="">Select a state</option>
                      {states.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50">
                      <p className="text-sm text-gray-500">
                        No states configured. Please add states in{' '}
                        <Link href="/settings" className="text-blue-600 hover:text-blue-700 underline">
                          Settings → General
                        </Link>
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Poll Date *
                  </label>
                  <input
                    type="date"
                    value={formData.election_date}
                    onChange={(e) => setFormData({ ...formData, election_date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Start Time (IST) *
                    </label>
                    <input
                      type="time"
                      value={formData.election_start_time}
                      onChange={(e) => setFormData({ ...formData, election_start_time: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      End Time (IST) *
                    </label>
                    <input
                      type="time"
                      value={formData.election_end_time}
                      onChange={(e) => setFormData({ ...formData, election_end_time: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setEditingAC(null);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  {editingAC ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalAC && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    Delete Assembly Constituency
                  </h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Are you sure you want to delete{' '}
                    <span className="font-medium">
                      {deleteModalAC.ac_name} ({deleteModalAC.ac_number})
                    </span>
                    ? This will also delete all associated booths and contacts. This action cannot
                    be undone.
                  </p>
                  {(deleteModalAC as any).total_booths && (deleteModalAC as any).total_booths > 0 && (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      <p className="text-sm text-yellow-800">
                        <span className="font-medium">Warning:</span> This AC has{' '}
                        {(deleteModalAC as any).total_booths} booth(s) associated with it.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg">
              <button
                onClick={() => setDeleteModalAC(null)}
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

      {/* CSV Upload Modal */}
      {showCSVUploadModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Bulk Import ACs from CSV</h3>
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
                          Download our sample CSV file to see the required format. Required fields: ac_number, ac_name, district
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
                      <li>Required columns: ac_number, ac_name, district</li>
                      <li>Optional columns: state (default: Bihar), election_date, election_start_time, election_end_time, is_active</li>
                      <li>Duplicate AC numbers will be skipped</li>
                      <li>Times should be in HH:MM:SS format (e.g., 07:00:00)</li>
                      <li>Dates should be in YYYY-MM-DD format (e.g., 2025-02-15)</li>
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
                              Row {error.row}: {error.ac_number}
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
