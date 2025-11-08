'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { smsApi } from '@/lib/api';
import { MessageSquare, Search, RefreshCw, CheckCircle, XCircle, Clock, Trash, Square, CheckSquare } from 'lucide-react';

export default function SMSLogsPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const limit = 50;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Fetch SMS logs
  const { data: logsData, isLoading, refetch } = useQuery({
    queryKey: ['sms-logs', page, statusFilter],
    queryFn: () => smsApi.getAllLogs({ page, limit, status: statusFilter !== 'all' ? statusFilter : undefined }),
  });

  // Fetch SMS statistics (across all pages)
  const { data: stats } = useQuery({
    queryKey: ['sms-statistics', statusFilter],
    queryFn: () =>
      smsApi.getStatistics({
        status: statusFilter !== 'all' ? statusFilter : undefined,
      }),
  });

  // Resend SMS mutation
  const resendMutation = useMutation({
    mutationFn: smsApi.resend,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-logs'] });
      queryClient.invalidateQueries({ queryKey: ['sms-statistics'] });
      alert('SMS resent successfully!');
    },
  });

  // Update status mutation
  const updateStatusMutation = useMutation({
    mutationFn: smsApi.updateStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-logs'] });
      queryClient.invalidateQueries({ queryKey: ['sms-statistics'] });
      alert('SMS delivery status updated successfully!');
    },
    onError: (error: any) => {
      console.error('Update status error:', error);
      const errorMsg = error.response?.data?.message || error.message || 'Failed to update SMS status';
      alert(`Error: ${errorMsg}`);
    },
  });

  // Bulk delete mutation
  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => smsApi.bulkDelete(ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-logs'] });
      queryClient.invalidateQueries({ queryKey: ['sms-statistics'] });
      setSelectedIds(new Set());
    },
  });

  const logs = logsData?.data || [];
  const totalPages = logsData?.totalPages || 1;

  // Selection handlers
  const toggleSelectAll = () => {
    if (selectedIds.size === logs.length && logs.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(logs.map((log: any) => log.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) {
      alert('Please select SMS logs to delete');
      return;
    }

    if (confirm(`Are you sure you want to delete ${selectedIds.size} SMS log(s)? This action cannot be undone.`)) {
      await bulkDeleteMutation.mutateAsync(Array.from(selectedIds));
    }
  };

  // Filter logs by search term
  const filteredLogs = logs.filter((log: any) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      log.phone_e164?.toLowerCase().includes(search) ||
      log.body?.toLowerCase().includes(search) ||
      log.template?.toLowerCase().includes(search)
    );
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent':
      case 'delivered':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'pending':
        return <Clock className="h-5 w-5 text-yellow-600" />;
      default:
        return <MessageSquare className="h-5 w-5 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent':
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return <div className="p-8">Loading SMS logs...</div>;
  }

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">SMS Logs</h1>
          <p className="text-gray-600 mt-1">View history of all sent SMS messages</p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Total SMS</h3>
          <p className="text-3xl font-bold mt-2">{stats?.total || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Delivered</h3>
          <p className="text-3xl font-bold mt-2 text-green-600">
            {stats?.delivered || 0}
          </p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Sent</h3>
          <p className="text-3xl font-bold mt-2 text-blue-600">
            {stats?.sent || 0}
          </p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Failed</h3>
          <p className="text-3xl font-bold mt-2 text-red-600">
            {stats?.failed || 0}
          </p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Pending</h3>
          <p className="text-3xl font-bold mt-2 text-yellow-600">
            {stats?.pending || 0}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by phone, message, or template..."
              className="w-full pl-10 pr-4 py-2 border rounded"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-4 py-2 border rounded"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="sent">Sent</option>
              <option value="delivered">Delivered</option>
              <option value="undelivered">Undelivered</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Delete Button */}
      {selectedIds.size > 0 && (
        <div className="mb-4">
          <button
            onClick={handleBulkDelete}
            disabled={bulkDeleteMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
          >
            <Trash className="w-4 h-4" />
            Delete Selected ({selectedIds.size})
          </button>
        </div>
      )}

      {/* SMS Logs Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={toggleSelectAll}
                  className="flex items-center justify-center w-5 h-5 text-gray-500 hover:text-gray-700"
                >
                  {selectedIds.size === logs.length && logs.length > 0 ? (
                    <CheckSquare className="w-5 h-5" />
                  ) : (
                    <Square className="w-5 h-5" />
                  )}
                </button>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone Number</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Message</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Template</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Campaign/Rule</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Sent At</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                  No SMS logs found. Start sending messages to see them here!
                </td>
              </tr>
            ) : (
              filteredLogs.map((log: any) => (
                <tr key={log.id} className="hover:bg-gray-50">
                  <td className="px-4 py-4">
                    <button
                      onClick={() => toggleSelectOne(log.id)}
                      className="flex items-center justify-center w-5 h-5 text-gray-500 hover:text-gray-700"
                    >
                      {selectedIds.has(log.id) ? (
                        <CheckSquare className="w-5 h-5 text-blue-600" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-mono text-sm">{log.phone_e164}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="max-w-xs truncate text-sm text-gray-600" title={log.body}>
                      {log.body}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm">{log.template || 'Custom'}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm">
                      {log.campaign?.name || log.rule?.name || '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {getStatusIcon(log.status)}
                      <span className={`px-2 py-1 text-xs rounded-full ${getStatusColor(log.status)}`}>
                        {log.status}
                      </span>
                    </div>
                    {log.error && (
                      <div className="text-xs text-red-600 mt-1">{log.error}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-600">
                      {log.sent_at ? new Date(log.sent_at).toLocaleString() : 'N/A'}
                    </div>
                    {log.delivered_at && (
                      <div className="text-xs text-green-600">
                        Delivered: {new Date(log.delivered_at).toLocaleString()}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 border rounded hover:bg-gray-50 disabled:opacity-50"
          >
            Previous
          </button>
          <div className="px-4 py-2 border rounded bg-blue-50">
            Page {page} of {totalPages}
          </div>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-4 py-2 border rounded hover:bg-gray-50 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
