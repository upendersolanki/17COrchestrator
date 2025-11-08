'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { smsApi, remindersApi, boothsApi } from '@/lib/api';
import type { OutboundSMS } from '@shared/types/database.types';
import {
  MessageSquare,
  Send,
  Clock,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Filter,
  Loader2,
  Bell,
} from 'lucide-react';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'sent', label: 'Sent' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'failed', label: 'Failed' },
  { value: 'pending', label: 'Pending' },
];

const STATUS_STYLES: Record<string, { bg: string; text: string; icon: any }> = {
  sent: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Send },
  delivered: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle },
  failed: { bg: 'bg-red-100', text: 'text-red-800', icon: AlertCircle },
  pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock },
};

export default function MessagingPage() {
  const queryClient = useQueryClient();

  // Filters
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchBoothUid, setSearchBoothUid] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [limit] = useState(50);

  // Modals
  const [showBlastModal, setShowBlastModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);

  // Blast form
  const [blastMessage, setBlastMessage] = useState('');
  const [blastTemplate, setBlastTemplate] = useState('');

  // Build query params for logs
  const buildQueryParams = () => {
    const params: any = { page, limit };
    if (selectedStatus !== 'all') params.status = selectedStatus;
    if (searchBoothUid.trim()) params.booth_uid = searchBoothUid.trim();
    return params;
  };

  // Fetch SMS logs
  const { data: logsData, isLoading } = useQuery({
    queryKey: ['sms-logs', page, selectedStatus, searchBoothUid],
    queryFn: () => smsApi.getLogs(buildQueryParams()),
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Send initial blast mutation
  const blastMutation = useMutation({
    mutationFn: (data: { message: string; template_id?: string }) =>
      smsApi.blastInitial(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-logs'] });
      setShowBlastModal(false);
      setBlastMessage('');
      setBlastTemplate('');
    },
  });

  // Run reminders mutation
  const reminderMutation = useMutation({
    mutationFn: () => remindersApi.run(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-logs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setShowReminderModal(false);
    },
  });

  const handleSendBlast = async () => {
    if (!blastMessage.trim()) {
      alert('Please enter a message');
      return;
    }

    await blastMutation.mutateAsync({
      message: blastMessage,
      template_id: blastTemplate || undefined,
    });
  };

  const handleRunReminders = async () => {
    await reminderMutation.mutateAsync();
  };

  const resetFilters = () => {
    setSelectedStatus('all');
    setSearchBoothUid('');
    setPage(1);
  };

  const activeFiltersCount =
    (selectedStatus !== 'all' ? 1 : 0) + (searchBoothUid ? 1 : 0);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Messaging</h1>
            <p className="text-sm text-gray-600 mt-1">
              Send SMS notifications and view delivery status
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowReminderModal(true)}
              className="flex items-center gap-2 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Bell className="w-4 h-4" />
              Run Reminders
            </button>
            <button
              onClick={() => setShowBlastModal(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Send className="w-4 h-4" />
              Send SMS Blast
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="grid grid-cols-4 gap-6">
          <div className="bg-blue-50 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <Send className="w-8 h-8 text-blue-600" />
              <div>
                <p className="text-2xl font-bold text-blue-900">
                  {logsData?.stats?.sent || 0}
                </p>
                <p className="text-sm text-blue-700">Sent</p>
              </div>
            </div>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-8 h-8 text-green-600" />
              <div>
                <p className="text-2xl font-bold text-green-900">
                  {logsData?.stats?.delivered || 0}
                </p>
                <p className="text-sm text-green-700">Delivered</p>
              </div>
            </div>
          </div>
          <div className="bg-red-50 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-8 h-8 text-red-600" />
              <div>
                <p className="text-2xl font-bold text-red-900">
                  {logsData?.stats?.failed || 0}
                </p>
                <p className="text-sm text-red-700">Failed</p>
              </div>
            </div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <Clock className="w-8 h-8 text-yellow-600" />
              <div>
                <p className="text-2xl font-bold text-yellow-900">
                  {logsData?.stats?.pending || 0}
                </p>
                <p className="text-sm text-yellow-700">Pending</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-4">
          <input
            type="text"
            placeholder="Search by Booth UID..."
            value={searchBoothUid}
            onChange={(e) => setSearchBoothUid(e.target.value)}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />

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

          <button
            onClick={() => queryClient.invalidateQueries({ queryKey: ['sms-logs'] })}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {showFilters && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* SMS Logs Table */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : logsData?.data.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500">
            <MessageSquare className="w-12 h-12 mb-4 text-gray-400" />
            <p className="text-lg font-medium">No SMS logs found</p>
            <p className="text-sm mt-1">Send an SMS blast to get started</p>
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
                      Phone
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Message
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Sent At
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {logsData?.data.map((log: OutboundSMS & { booth?: any }) => {
                    const statusStyle = STATUS_STYLES[log.status] || STATUS_STYLES.pending;
                    const StatusIcon = statusStyle.icon;

                    return (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-medium text-gray-900">
                            {log.booth?.booth_uid || '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {log.phone_e164}
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900 max-w-md truncate">
                            {log.body}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyle.bg} ${statusStyle.text}`}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {log.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {log.sent_at ? new Date(log.sent_at).toLocaleString() : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {logsData && logsData.total > limit && (
              <div className="flex items-center justify-between mt-6 bg-white px-6 py-4 rounded-lg shadow">
                <div className="text-sm text-gray-700">
                  Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to{' '}
                  <span className="font-medium">{Math.min(page * limit, logsData.total)}</span>{' '}
                  of <span className="font-medium">{logsData.total}</span> results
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
                    disabled={page * limit >= logsData.total}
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

      {/* SMS Blast Modal */}
      {showBlastModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Send Initial SMS Blast</h3>
              <p className="text-sm text-gray-600 mt-1">
                Send upload link SMS to all booth contacts
              </p>
            </div>

            <div className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Template ID (optional)
                </label>
                <input
                  type="text"
                  value={blastTemplate}
                  onChange={(e) => setBlastTemplate(e.target.value)}
                  placeholder="DLT template ID"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Message *
                </label>
                <textarea
                  value={blastMessage}
                  onChange={(e) => setBlastMessage(e.target.value)}
                  placeholder="Enter your message here. Use {link} as placeholder for upload URL."
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Example: Please upload Form 17C Part I: {'{link}'}
                </p>
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-sm text-yellow-800">
                  <span className="font-medium">Warning:</span> This will send SMS to all booth
                  contacts. Make sure your message is correct before sending.
                </p>
              </div>
            </div>

            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg">
              <button
                onClick={() => setShowBlastModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSendBlast}
                disabled={blastMutation.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {blastMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Send Blast
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Run Reminders Modal */}
      {showReminderModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <Bell className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Run Reminder Cycle</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    This will send reminders to all booths that are past their cutoff time and
                    haven't submitted. Reminders will escalate to L1 and L2 contacts based on the
                    cycle number.
                  </p>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
                    <ul className="space-y-1">
                      <li>• Cycle 1: Send to workers</li>
                      <li>• Cycle 2: Send to workers + L1 supervisors</li>
                      <li>• Cycle 3+: Send to workers + L1 + L2 managers</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg">
              <button
                onClick={() => setShowReminderModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleRunReminders}
                disabled={reminderMutation.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {reminderMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Run Reminders
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
