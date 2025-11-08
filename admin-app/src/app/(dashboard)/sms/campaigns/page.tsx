'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { smsCampaignsApi, smsTemplatesApi, smsContactsApi, smsContactGroupsApi } from '@/lib/api';
import { Plus, Send, X, Eye, XCircle, Trash2, BarChart3 } from 'lucide-react';

interface SmsCampaign {
  id: string;
  name: string;
  description?: string;
  template_id: string;
  type: string;
  status: string;
  targets: {
    contact_ids: string[];
    group_ids: string[];
  };
  scheduled_at?: string;
  started_at?: string;
  completed_at?: string;
  total_recipients: number;
  total_sent: number;
  total_delivered: number;
  total_failed: number;
  total_pending: number;
  estimated_cost: number;
  actual_cost: number;
  error_log: Array<{ phone: string; error: string }>;
  template: any;
  created_at: string;
}

export default function SmsCampaignsPage() {
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [viewingCampaign, setViewingCampaign] = useState<SmsCampaign | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    template_id: '',
    type: 'manual',
    targets: {
      contact_ids: [] as string[],
      group_ids: [] as string[],
    },
    scheduled_at: '',
  });

  const { data: campaigns, isLoading } = useQuery<{ data: SmsCampaign[] }>({
    queryKey: ['sms-campaigns'],
    queryFn: () => smsCampaignsApi.getAll(),
  });

  const { data: templates } = useQuery({
    queryKey: ['sms-templates'],
    queryFn: () => smsTemplatesApi.getAll({ status: 'active' }),
  });

  const { data: contactsResponse } = useQuery({
    queryKey: ['sms-contacts'],
    queryFn: () => smsContactsApi.getAll(),
  });

  const { data: groups } = useQuery({
    queryKey: ['sms-contact-groups'],
    queryFn: () => smsContactGroupsApi.getAll(),
  });

  const { data: statistics } = useQuery({
    queryKey: ['sms-campaigns-statistics'],
    queryFn: () => smsCampaignsApi.getStatistics(),
  });

  const createMutation = useMutation({
    mutationFn: smsCampaignsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-campaigns'] });
      setIsCreating(false);
      resetForm();
      alert('Campaign created successfully!');
    },
    onError: (error: any) => {
      console.error('Failed to create campaign:', error);
      alert(`Failed to create campaign: ${error.response?.data?.message || error.message}`);
    },
  });

  const executeMutation = useMutation({
    mutationFn: smsCampaignsApi.execute,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['sms-campaigns'] });
      alert(`Campaign executed: ${result.total_sent} sent, ${result.total_failed} failed`);
    },
    onError: (error: any) => {
      console.error('Failed to execute campaign:', error);
      alert(`Failed to execute campaign: ${error.response?.data?.message || error.message}`);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: smsCampaignsApi.cancel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-campaigns'] });
      alert('Campaign cancelled');
    },
    onError: (error: any) => {
      console.error('Failed to cancel campaign:', error);
      alert(`Failed to cancel campaign: ${error.response?.data?.message || error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: smsCampaignsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-campaigns'] });
    },
    onError: (error: any) => {
      console.error('Failed to delete campaign:', error);
      alert(`Failed to delete campaign: ${error.response?.data?.message || error.message}`);
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      template_id: '',
      type: 'manual',
      targets: {
        contact_ids: [],
        group_ids: [],
      },
      scheduled_at: '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.targets.contact_ids.length === 0 && formData.targets.group_ids.length === 0) {
      alert('Please select at least one contact or group');
      return;
    }

    createMutation.mutate(formData);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'sending':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'scheduled':
        return 'bg-purple-100 text-purple-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  const contacts = contactsResponse?.data || [];

  if (isLoading) return <div className="p-6">Loading...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">SMS Campaigns</h1>
          <p className="text-sm text-gray-600 mt-1">
            Total: {campaigns?.data?.length || 0} campaigns
          </p>
        </div>
        <button
          onClick={() => setIsCreating(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          New Campaign
        </button>
      </div>

      {/* Statistics */}
      {statistics && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-md p-4">
            <div className="text-sm text-gray-600">Total Campaigns</div>
            <div className="text-2xl font-bold">{statistics.total_campaigns}</div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-4">
            <div className="text-sm text-gray-600">Active</div>
            <div className="text-2xl font-bold text-blue-600">{statistics.active_campaigns}</div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-4">
            <div className="text-sm text-gray-600">SMS Sent</div>
            <div className="text-2xl font-bold text-green-600">{statistics.total_sms_sent}</div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-4">
            <div className="text-sm text-gray-600">Success Rate</div>
            <div className="text-2xl font-bold text-purple-600">{statistics.success_rate}%</div>
          </div>
        </div>
      )}

      {/* Create Campaign Form */}
      {isCreating && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Create New Campaign</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Campaign Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Template *</label>
                <select
                  value={formData.template_id}
                  onChange={(e) => setFormData({ ...formData, template_id: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                >
                  <option value="">Select a template</option>
                  {templates?.map((template: any) => (
                    <option key={template.id} value={template.id}>
                      {template.name} ({template.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg h-20"
                placeholder="Optional campaign description"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Select Contacts</label>
                <div className="border rounded-lg p-3 max-h-40 overflow-y-auto">
                  {contacts.map((contact: any) => (
                    <label key={contact.id} className="flex items-center gap-2 mb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.targets.contact_ids.includes(contact.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              targets: {
                                ...formData.targets,
                                contact_ids: [...formData.targets.contact_ids, contact.id],
                              },
                            });
                          } else {
                            setFormData({
                              ...formData,
                              targets: {
                                ...formData.targets,
                                contact_ids: formData.targets.contact_ids.filter(
                                  (id) => id !== contact.id
                                ),
                              },
                            });
                          }
                        }}
                      />
                      <span className="text-sm">{contact.name} ({contact.phone_e164})</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Select Groups</label>
                <div className="border rounded-lg p-3 max-h-40 overflow-y-auto">
                  {groups?.map((group: any) => (
                    <label key={group.id} className="flex items-center gap-2 mb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.targets.group_ids.includes(group.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              targets: {
                                ...formData.targets,
                                group_ids: [...formData.targets.group_ids, group.id],
                              },
                            });
                          } else {
                            setFormData({
                              ...formData,
                              targets: {
                                ...formData.targets,
                                group_ids: formData.targets.group_ids.filter(
                                  (id) => id !== group.id
                                ),
                              },
                            });
                          }
                        }}
                      />
                      <span
                        className="px-2 py-1 rounded-full text-sm"
                        style={{ backgroundColor: group.color + '20', color: group.color }}
                      >
                        {group.name} ({group.member_count})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                <strong>Selected Recipients:</strong> {formData.targets.contact_ids.length} contacts,{' '}
                {formData.targets.group_ids.length} groups
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"
                disabled={createMutation.isPending}
              >
                <Plus className="w-4 h-4" />
                Create Campaign
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false);
                  resetForm();
                }}
                className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Campaigns List */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Campaign</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Template</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Recipients</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Progress</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Status</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {campaigns?.data?.map((campaign) => (
              <tr key={campaign.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="font-medium text-gray-900">{campaign.name}</div>
                  {campaign.description && (
                    <div className="text-sm text-gray-500">{campaign.description}</div>
                  )}
                  <div className="text-xs text-gray-400 mt-1">
                    Created: {new Date(campaign.created_at).toLocaleDateString()}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm text-gray-900">{campaign.template?.name || 'N/A'}</div>
                  <div className="text-xs text-gray-500">{campaign.template?.category}</div>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {campaign.total_recipients} total
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm">
                    <div className="text-green-600">✓ {campaign.total_sent} sent</div>
                    <div className="text-blue-600">→ {campaign.total_pending} pending</div>
                    <div className="text-red-600">✗ {campaign.total_failed} failed</div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 text-xs rounded-full ${getStatusColor(campaign.status)}`}>
                    {campaign.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setViewingCampaign(campaign)}
                      className="text-blue-600 hover:text-blue-800"
                      title="View Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {campaign.status === 'draft' && (
                      <button
                        onClick={() => {
                          if (confirm(`Execute campaign "${campaign.name}"? This will send SMS to all recipients.`)) {
                            executeMutation.mutate(campaign.id);
                          }
                        }}
                        className="text-green-600 hover:text-green-800"
                        title="Execute Campaign"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                    {(campaign.status === 'completed' || campaign.status === 'failed') && (
                      <button
                        onClick={() => {
                          if (confirm(`Re-execute campaign "${campaign.name}"? This will send SMS to all recipients again.`)) {
                            executeMutation.mutate(campaign.id);
                          }
                        }}
                        className="text-green-600 hover:text-green-800"
                        title="Re-execute Campaign"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                    {(campaign.status === 'scheduled' || campaign.status === 'draft') && (
                      <button
                        onClick={() => {
                          if (confirm('Cancel this campaign?')) {
                            cancelMutation.mutate(campaign.id);
                          }
                        }}
                        className="text-orange-600 hover:text-orange-800"
                        title="Cancel Campaign"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                    {(campaign.status === 'cancelled' || campaign.status === 'completed' || campaign.status === 'failed') && (
                      <button
                        onClick={() => {
                          if (confirm('Delete this campaign?')) {
                            deleteMutation.mutate(campaign.id);
                          }
                        }}
                        className="text-red-600 hover:text-red-800"
                        title="Delete Campaign"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Campaign Details Modal */}
      {viewingCampaign && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">{viewingCampaign.name}</h3>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-600">Template</div>
                  <div className="font-medium">{viewingCampaign.template?.name}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Status</div>
                  <span className={`px-2 py-1 text-xs rounded-full ${getStatusColor(viewingCampaign.status)}`}>
                    {viewingCampaign.status}
                  </span>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Total Recipients</div>
                  <div className="font-medium">{viewingCampaign.total_recipients}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Sent / Failed</div>
                  <div className="font-medium">
                    <span className="text-green-600">{viewingCampaign.total_sent}</span> /{' '}
                    <span className="text-red-600">{viewingCampaign.total_failed}</span>
                  </div>
                </div>
              </div>

              {viewingCampaign.error_log && viewingCampaign.error_log.length > 0 && (
                <div>
                  <div className="text-sm text-gray-600 mb-2">Errors ({viewingCampaign.error_log.length})</div>
                  <div className="max-h-40 overflow-y-auto border rounded-lg p-3 bg-red-50">
                    {viewingCampaign.error_log.map((error, index) => (
                      <div key={index} className="text-sm mb-2">
                        <span className="font-medium">{error.phone}:</span> {error.error}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {viewingCampaign.template?.content && (
                <div>
                  <div className="text-sm text-gray-600 mb-2">Template Content</div>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-sm whitespace-pre-wrap">{viewingCampaign.template.content}</p>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setViewingCampaign(null)}
              className="mt-4 bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
