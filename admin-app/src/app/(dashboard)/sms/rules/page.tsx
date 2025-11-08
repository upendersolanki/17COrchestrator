'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { smsRulesApi, smsTemplatesApi, smsContactGroupsApi, acsApi, rolesApi } from '@/lib/api';
import { formatIST, formatISTForInput, convertISTToUTC } from '@/lib/ist-timezone';

export default function SmsRulesPage() {
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedRule, setSelectedRule] = useState<any | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  // Fetch rules
  const { data: rulesData, isLoading } = useQuery({
    queryKey: ['sms-rules'],
    queryFn: () => smsRulesApi.getAll(),
  });

  // Fetch templates for dropdown (get all templates, not just active ones)
  const { data: templatesData } = useQuery({
    queryKey: ['sms-templates'],
    queryFn: () => smsTemplatesApi.getAll(),
  });

  // Fetch groups for dropdown
  const { data: groupsData } = useQuery({
    queryKey: ['sms-contact-groups'],
    queryFn: () => smsContactGroupsApi.getAll(),
  });

  // Fetch ACs for booth-based rules
  const { data: acsData } = useQuery({
    queryKey: ['acs'],
    queryFn: () => acsApi.getAll(),
  });

  // Fetch roles for booth-based contact role filter
  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesApi.getAllActive(),
  });

  // Fetch statistics
  const { data: statsData } = useQuery({
    queryKey: ['sms-rules-statistics'],
    queryFn: () => smsRulesApi.getStatistics(),
  });

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    template_id: '',
    trigger_type: 'time_based',
    trigger_config: { time: '10:00', days: [1, 2, 3, 4, 5], start_date: '', fixed_date: '', fixed_time: '' },
    conditions: { contact_group_id: '', tag: '', custom_field: {}, booth_status: [] as string[], ac_ids: [] as string[], contact_role: '', include_escalation: false },
    frequency: 'daily',
    cooldown_minutes: 1440,
    daily_limit: null as number | null,
    hourly_limit: null as number | null,
    auto_pause_on_failure: true,
    failure_threshold_percent: 50,
    booth_targeting_enabled: false,
    scheduling_mode: 'ac_election_start_time',
  });

  const createMutation = useMutation({
    mutationFn: smsRulesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-rules'] });
      queryClient.invalidateQueries({ queryKey: ['sms-rules-statistics'] });
      setIsCreating(false);
      resetForm();
      alert('Rule created successfully!');
    },
    onError: (error: any) => {
      console.error('Failed to create rule:', error);
      alert(`Failed to create rule: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => smsRulesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-rules'] });
      setEditingId(null);
      setIsCreating(false);
      resetForm();
      alert('Rule updated successfully!');
    },
    onError: (error: any) => {
      console.error('Failed to update rule:', error);
      alert(`Failed to update rule: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  const activateMutation = useMutation({
    mutationFn: smsRulesApi.activate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-rules'] });
      queryClient.invalidateQueries({ queryKey: ['sms-rules-statistics'] });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: smsRulesApi.pause,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-rules'] });
      queryClient.invalidateQueries({ queryKey: ['sms-rules-statistics'] });
    },
  });

  const executeMutation = useMutation({
    mutationFn: smsRulesApi.execute,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sms-rules'] });
      alert(`Rule executed: ${data.total_sent} sent, ${data.total_failed} failed`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: smsRulesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-rules'] });
      queryClient.invalidateQueries({ queryKey: ['sms-rules-statistics'] });
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      template_id: '',
      trigger_type: 'time_based',
      trigger_config: { time: '10:00', days: [1, 2, 3, 4, 5], start_date: '', fixed_date: '', fixed_time: '' },
      conditions: { contact_group_id: '', tag: '', custom_field: {}, booth_status: [] as string[], ac_ids: [] as string[], contact_role: '', include_escalation: false },
      frequency: 'daily',
      cooldown_minutes: 1440,
      daily_limit: null as number | null,
      hourly_limit: null as number | null,
      auto_pause_on_failure: true,
      failure_threshold_percent: 50,
      booth_targeting_enabled: false,
      scheduling_mode: 'ac_election_start_time',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    console.log('Form submitted with data:', formData);
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (rule: any) => {
    setEditingId(rule.id);
    setIsCreating(true);
    const conditions = rule.conditions || {};

    setFormData({
      name: rule.name,
      description: rule.description || '',
      template_id: rule.template_id,
      trigger_type: rule.trigger_type,
      trigger_config: rule.trigger_config,
      conditions: {
        contact_group_id: conditions.contact_group_id || '',
        tag: conditions.tag || '',
        custom_field: conditions.custom_field || {},
        booth_status: conditions.booth_status || [],
        ac_ids: conditions.ac_ids || [],
        contact_role: conditions.contact_role || '',
        include_escalation: conditions.include_escalation || false,
      },
      frequency: rule.frequency,
      cooldown_minutes: rule.cooldown_minutes,
      daily_limit: rule.daily_limit,
      hourly_limit: rule.hourly_limit,
      auto_pause_on_failure: rule.auto_pause_on_failure,
      failure_threshold_percent: rule.failure_threshold_percent,
      booth_targeting_enabled: rule.booth_targeting_enabled || false,
      scheduling_mode: rule.scheduling_mode || 'ac_election_start_time',
    });
  };

  const handleDayToggle = (day: number) => {
    const days = formData.trigger_config.days || [];
    const newDays = days.includes(day)
      ? days.filter((d: number) => d !== day)
      : [...days, day];
    setFormData({
      ...formData,
      trigger_config: { ...formData.trigger_config, days: newDays },
    });
  };

  const rules = rulesData?.data || [];
  const templates = templatesData || [];
  const groups = groupsData || [];
  const acs = acsData || [];
  const roles = rolesData || [];
  const stats = statsData || {};

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'paused': return 'bg-yellow-100 text-yellow-800';
      case 'archived': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getTriggerTypeLabel = (type: string) => {
    switch (type) {
      case 'time_based': return 'Time-Based';
      case 'booth_based': return 'Booth-Based';
      default: return type;
    }
  };


  if (isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">SMS Automation Rules</h1>
          <p className="text-gray-600 mt-1">Set up automated SMS campaigns based on triggers</p>
        </div>
        <button
          onClick={() => {
            setIsCreating(!isCreating);
            if (isCreating) {
              setEditingId(null);
              resetForm();
            }
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          {isCreating ? 'Cancel' : '+ Create Rule'}
        </button>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Total Rules</h3>
          <p className="text-3xl font-bold mt-2">{stats.total_rules || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Active Rules</h3>
          <p className="text-3xl font-bold mt-2 text-green-600">{stats.active_rules || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Total Executions</h3>
          <p className="text-3xl font-bold mt-2">{stats.total_executions || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Success Rate</h3>
          <p className="text-3xl font-bold mt-2 text-blue-600">{stats.success_rate || 0}%</p>
        </div>
      </div>

      {/* Create/Edit Form */}
      {isCreating && (
        <div className="bg-white p-6 rounded-lg shadow mb-6">
          <h2 className="text-xl font-bold mb-4">{editingId ? 'Edit Rule' : 'Create New Rule'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Rule Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Template *</label>
                <select
                  value={formData.template_id}
                  onChange={(e) => setFormData({ ...formData, template_id: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                  required
                >
                  <option value="">Select Template</option>
                  {templates.length === 0 ? (
                    <option value="" disabled>No templates available - create one first</option>
                  ) : (
                    templates.map((template: any) => (
                      <option key={template.id} value={template.id}>
                        {template.name} {template.status ? `(${template.status})` : ''}
                      </option>
                    ))
                  )}
                </select>
                {templates.length === 0 && (
                  <p className="text-xs text-red-600 mt-1">Please create an SMS template first in SMS → Templates</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Trigger Type *</label>
                <select
                  value={formData.trigger_type}
                  onChange={(e) => setFormData({ ...formData, trigger_type: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                  required
                >
                  <option value="time_based">Time-Based</option>
                  <option value="booth_based">Booth-Based (SMS based on booth status)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Frequency *</label>
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                  required
                >
                  <option value="once">Once</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border rounded"
                rows={3}
              />
            </div>

            {/* Time Configuration for time_based */}
            {formData.trigger_type === 'time_based' && (
              <div className="border p-4 rounded bg-blue-50">
                <h3 className="font-medium mb-3">Time Configuration</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Execution Time (IST) *</label>
                    <input
                      type="time"
                      value={formData.trigger_config.time || '10:00'}
                      onChange={(e) => setFormData({
                        ...formData,
                        trigger_config: { ...formData.trigger_config, time: e.target.value },
                      })}
                      className="w-full px-3 py-2 border rounded"
                      required
                    />
                    <p className="text-xs text-blue-600 mt-1">🕒 Indian Standard Time (UTC+5:30)</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Start Date *</label>
                    <input
                      type="date"
                      value={formData.trigger_config.start_date || ''}
                      onChange={(e) => setFormData({
                        ...formData,
                        trigger_config: { ...formData.trigger_config, start_date: e.target.value },
                      })}
                      className="w-full px-3 py-2 border rounded"
                      required
                    />
                    <p className="text-xs text-gray-600 mt-1">
                      {formData.frequency === 'once'
                        ? 'Exact date and time for execution'
                        : 'Start date for the recurring series'}
                    </p>
                  </div>
                  {formData.frequency === 'weekly' && (
                    <div>
                      <label className="block text-sm font-medium mb-1">Days of Week</label>
                      <div className="flex gap-2">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => handleDayToggle(index)}
                            className={`px-3 py-2 rounded ${
                              formData.trigger_config.days?.includes(index)
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-200'
                            }`}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Booth-Based Targeting Configuration */}
            {(formData.trigger_type === 'booth_based' || formData.booth_targeting_enabled) && (
              <div className="border p-4 rounded bg-blue-50">
                <h3 className="font-medium mb-3 text-blue-800">Booth-Based Targeting</h3>

                <div className="mb-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.booth_targeting_enabled}
                      onChange={(e) => setFormData({ ...formData, booth_targeting_enabled: e.target.checked })}
                    />
                    <span className="text-sm font-medium">Enable Booth-Based Targeting</span>
                  </label>
                  <p className="text-xs text-gray-600 mt-1 ml-6">Target contacts based on booth status, AC, and role instead of contact groups</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Scheduling Mode</label>
                    <select
                      value={formData.scheduling_mode}
                      onChange={(e) => setFormData({ ...formData, scheduling_mode: e.target.value })}
                      className="w-full px-3 py-2 border rounded"
                    >
                      <option value="fixed_date_time">Fixed Date & Time</option>
                      <option value="ac_election_start_time">AC Election Start Time</option>
                      <option value="ac_election_end_time">AC Election End Time</option>
                    </select>
                    <p className="text-xs text-gray-600 mt-1">
                      {formData.scheduling_mode === 'fixed_date_time'
                        ? '📅 SMS sent at specified date and time (IST)'
                        : formData.scheduling_mode === 'ac_election_end_time'
                        ? '🕒 SMS sent at each AC\'s election end time (IST)'
                        : '🕒 SMS sent at each AC\'s election start time (IST)'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Booth Status Filter</label>
                    <div className="border rounded p-3 max-h-40 overflow-y-auto bg-white">
                      <div className="space-y-1">
                        {[
                          { value: 'pending', label: 'PENDING - Not submitted yet' },
                          { value: 'submitted_unverified', label: 'SUBMITTED_UNVERIFIED - Awaiting verification' },
                          { value: 'verified', label: 'VERIFIED - Approved' },
                          { value: 'invalid', label: 'INVALID - Rejected/needs resubmission' }
                        ].map((status) => (
                          <label key={status.value} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 p-1 rounded">
                            <input
                              type="checkbox"
                              checked={(formData.conditions.booth_status || []).includes(status.value)}
                              onChange={(e) => {
                                const currentStatuses = formData.conditions.booth_status || [];
                                const newStatuses = e.target.checked
                                  ? [...currentStatuses, status.value]
                                  : currentStatuses.filter((s: string) => s !== status.value);
                                setFormData({
                                  ...formData,
                                  conditions: { ...formData.conditions, booth_status: newStatuses },
                                });
                              }}
                            />
                            <span>{status.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">
                      {!formData.conditions.booth_status || formData.conditions.booth_status.length === 0
                        ? 'All booth statuses included'
                        : `Selected: ${formData.conditions.booth_status.length} status(es)`
                      }
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Target Assembly Constituencies</label>
                    <div className="border rounded p-3 max-h-40 overflow-y-auto bg-white">
                      <div className="mb-2">
                        <label className="flex items-center gap-2 font-medium text-sm text-blue-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.conditions.ac_ids && formData.conditions.ac_ids.length === acs.length && acs.length > 0}
                            onChange={(e) => {
                              if (e.target.checked) {
                                // Select all ACs
                                const allAcIds = acs.map((ac: any) => ac.id);
                                setFormData({
                                  ...formData,
                                  conditions: { ...formData.conditions, ac_ids: allAcIds },
                                });
                              } else {
                                // Deselect all ACs
                                setFormData({
                                  ...formData,
                                  conditions: { ...formData.conditions, ac_ids: [] },
                                });
                              }
                            }}
                          />
                          <span>All Assembly Constituencies</span>
                        </label>
                      </div>
                      <div className="border-t pt-2 space-y-1">
                        {acs.length === 0 ? (
                          <p className="text-xs text-gray-500">No ACs available</p>
                        ) : (
                          acs.map((ac: any) => (
                            <label key={ac.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 p-1 rounded">
                              <input
                                type="checkbox"
                                checked={(formData.conditions.ac_ids || []).includes(ac.id)}
                                onChange={(e) => {
                                  const currentIds = formData.conditions.ac_ids || [];
                                  const newIds = e.target.checked
                                    ? [...currentIds, ac.id]
                                    : currentIds.filter((id: string) => id !== ac.id);
                                  setFormData({
                                    ...formData,
                                    conditions: { ...formData.conditions, ac_ids: newIds },
                                  });
                                }}
                              />
                              <span>{ac.ac_name} ({ac.ac_number})</span>
                            </label>
                          ))
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">
                      {!formData.conditions.ac_ids || formData.conditions.ac_ids.length === 0
                        ? 'SMS will be sent to contacts from all ACs'
                        : formData.conditions.ac_ids.length === acs.length
                        ? 'All ACs selected'
                        : `Selected: ${formData.conditions.ac_ids.length} AC(s)`
                      }
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Contact Role</label>
                    <select
                      value={formData.conditions.contact_role || ''}
                      onChange={(e) => setFormData({
                        ...formData,
                        conditions: { ...formData.conditions, contact_role: e.target.value },
                      })}
                      className="w-full px-3 py-2 border rounded"
                    >
                      <option value="">All Roles</option>
                      {roles.length === 0 ? (
                        <option value="" disabled>No roles available</option>
                      ) : (
                        roles.map((role: any) => (
                          <option key={role.id} value={role.role_key}>
                            {role.role_name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.conditions.include_escalation || false}
                      onChange={(e) => setFormData({
                        ...formData,
                        conditions: { ...formData.conditions, include_escalation: e.target.checked },
                      })}
                    />
                    <span className="text-sm">Include Escalation Contacts (L1/L2 supervisors)</span>
                  </label>
                  <p className="text-xs text-gray-600 mt-1 ml-6">When checked, SMS will also be sent to L1 and L2 supervisors for matching booths</p>
                </div>

                {formData.scheduling_mode === 'ac_election_start_time' && (
                  <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                    <p className="text-sm text-yellow-800">
                      <strong>🕒 Note:</strong> With AC Election Start Time mode, SMS will be sent at each AC's election start time (IST).
                      Make sure ACs have election_date and election_start_time configured.
                    </p>
                  </div>
                )}

                {formData.scheduling_mode === 'ac_election_end_time' && (
                  <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                    <p className="text-sm text-yellow-800">
                      <strong>🕒 Note:</strong> With AC Election End Time mode, SMS will be sent at each AC's election end time (IST).
                      Make sure ACs have election_date and election_end_time configured.
                    </p>
                  </div>
                )}

                {formData.scheduling_mode === 'fixed_date_time' && (
                  <div className="mt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-1">Date *</label>
                        <input
                          type="date"
                          value={formData.trigger_config.fixed_date || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            trigger_config: { ...formData.trigger_config, fixed_date: e.target.value },
                          })}
                          className="w-full px-3 py-2 border rounded"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">Time (IST) *</label>
                        <input
                          type="time"
                          value={formData.trigger_config.fixed_time || ''}
                          onChange={(e) => setFormData({
                            ...formData,
                            trigger_config: { ...formData.trigger_config, fixed_time: e.target.value },
                          })}
                          className="w-full px-3 py-2 border rounded"
                          required
                        />
                      </div>
                    </div>
                    <p className="text-xs text-gray-600 mt-2">
                      📅 SMS will be sent to all selected booths at the specified date and time (IST)
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Target Filters */}
            <div className="border p-4 rounded">
              <h3 className="font-medium mb-3">Target Filters (Optional)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Contact Group</label>
                  <select
                    value={formData.conditions.contact_group_id || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      conditions: { ...formData.conditions, contact_group_id: e.target.value },
                    })}
                    className="w-full px-3 py-2 border rounded"
                  >
                    <option value="">All Groups</option>
                    {groups.map((group: any) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Tag Filter</label>
                  <input
                    type="text"
                    value={formData.conditions.tag || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      conditions: { ...formData.conditions, tag: e.target.value },
                    })}
                    className="w-full px-3 py-2 border rounded"
                    placeholder="Filter by tag"
                  />
                </div>
              </div>
            </div>

            {/* Rate Limiting */}
            <div className="border p-4 rounded">
              <h3 className="font-medium mb-3">Rate Limiting & Safety</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Cooldown (minutes)</label>
                  <input
                    type="number"
                    value={formData.cooldown_minutes}
                    onChange={(e) => setFormData({ ...formData, cooldown_minutes: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border rounded"
                    min="0"
                  />
                  <p className="text-xs text-gray-500 mt-1">Don't send to same contact within this time</p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Daily Limit</label>
                  <input
                    type="number"
                    value={formData.daily_limit || ''}
                    onChange={(e) => setFormData({ ...formData, daily_limit: (e.target.value ? parseInt(e.target.value) : null) as any })}
                    className="w-full px-3 py-2 border rounded"
                    min="0"
                    placeholder="No limit"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Hourly Limit</label>
                  <input
                    type="number"
                    value={formData.hourly_limit || ''}
                    onChange={(e) => setFormData({ ...formData, hourly_limit: (e.target.value ? parseInt(e.target.value) : null) as any })}
                    className="w-full px-3 py-2 border rounded"
                    min="0"
                    placeholder="No limit"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={formData.auto_pause_on_failure}
                    onChange={(e) => setFormData({ ...formData, auto_pause_on_failure: e.target.checked })}
                  />
                  <span className="text-sm">Auto-pause rule on high failure rate</span>
                </label>

                {formData.auto_pause_on_failure && (
                  <div className="ml-6">
                    <label className="block text-sm font-medium mb-1">Failure Threshold (%)</label>
                    <input
                      type="number"
                      value={formData.failure_threshold_percent}
                      onChange={(e) => setFormData({ ...formData, failure_threshold_percent: parseInt(e.target.value) })}
                      className="w-32 px-3 py-2 border rounded"
                      min="0"
                      max="100"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {editingId ? 'Update Rule' : 'Create Rule'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false);
                  setEditingId(null);
                  resetForm();
                }}
                className="bg-gray-200 px-4 py-2 rounded hover:bg-gray-300"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rules List */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rule Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Template</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Frequency</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Stats</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Next Run</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {rules.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-4 text-center text-gray-500">
                  No automation rules found. Create your first rule to get started!
                </td>
              </tr>
            ) : (
              rules.map((rule: any) => (
                <tr key={rule.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="font-medium">{rule.name}</div>
                    {rule.description && (
                      <div className="text-sm text-gray-500">{rule.description}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm">{rule.template?.name || 'N/A'}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm">{getTriggerTypeLabel(rule.trigger_type)}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm capitalize">{rule.frequency}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs rounded-full ${getStatusColor(rule.status)}`}>
                      {rule.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm">
                      <div>Executions: {rule.total_executions}</div>
                      <div className="text-green-600">Sent: {rule.total_sent}</div>
                      <div className="text-red-600">Failed: {rule.total_failed}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm">
                      {formatIST(rule.next_execution_at)}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => {
                          setSelectedRule(rule);
                          setShowDetailsModal(true);
                        }}
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        View Details
                      </button>

                      {rule.status === 'paused' && (
                        <button
                          onClick={() => {
                            if (confirm('Activate this rule?')) {
                              activateMutation.mutate(rule.id);
                            }
                          }}
                          className="text-green-600 hover:text-green-800 text-sm"
                        >
                          Activate
                        </button>
                      )}

                      {rule.status === 'active' && (
                        <button
                          onClick={() => {
                            if (confirm('Pause this rule?')) {
                              pauseMutation.mutate(rule.id);
                            }
                          }}
                          className="text-yellow-600 hover:text-yellow-800 text-sm"
                        >
                          Pause
                        </button>
                      )}

                      <button
                        onClick={() => {
                          if (confirm('Execute this rule now?')) {
                            executeMutation.mutate(rule.id);
                          }
                        }}
                        className="text-purple-600 hover:text-purple-800 text-sm"
                      >
                        Execute Now
                      </button>

                      <button
                        onClick={() => handleEdit(rule)}
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => {
                          if (confirm('Delete this rule permanently?')) {
                            deleteMutation.mutate(rule.id);
                          }
                        }}
                        className="text-red-600 hover:text-red-800 text-sm"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Rule Details Modal */}
      {showDetailsModal && selectedRule && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-2xl font-bold">{selectedRule.name}</h2>
              <button
                onClick={() => {
                  setShowDetailsModal(false);
                  setSelectedRule(null);
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-gray-700">Description</h3>
                <p className="text-gray-600">{selectedRule.description || 'No description'}</p>
              </div>

              <div>
                <h3 className="font-semibold text-gray-700">Configuration</h3>
                <div className="bg-gray-50 p-3 rounded">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><strong>Template:</strong> {selectedRule.template?.name}</div>
                    <div><strong>Type:</strong> {getTriggerTypeLabel(selectedRule.trigger_type)}</div>
                    <div><strong>Frequency:</strong> {selectedRule.frequency}</div>
                    <div><strong>Status:</strong> <span className={`px-2 py-1 rounded ${getStatusColor(selectedRule.status)}`}>{selectedRule.status}</span></div>
                    <div><strong>Cooldown:</strong> {selectedRule.cooldown_minutes} min</div>
                    <div><strong>Daily Limit:</strong> {selectedRule.daily_limit || 'None'}</div>
                    <div><strong>Hourly Limit:</strong> {selectedRule.hourly_limit || 'None'}</div>
                    <div><strong>Auto-pause:</strong> {selectedRule.auto_pause_on_failure ? 'Yes' : 'No'}</div>
                  </div>
                </div>
              </div>

              {/* Execution Schedule */}
              <div>
                <h3 className="font-semibold text-gray-700 mb-2">Execution Schedule</h3>
                <div className="bg-blue-50 p-4 rounded">
                  {selectedRule.next_execution_at ? (
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-700">Next Scheduled Execution:</span>
                        <span className="font-semibold text-blue-700">{formatIST(selectedRule.next_execution_at)}</span>
                      </div>
                      <div className="text-xs text-gray-600">
                        {selectedRule.trigger_type === 'booth_based'
                          ? `Will send to booths matching the configured criteria`
                          : selectedRule.conditions?.contact_group_id
                          ? `Will send to contacts in the selected group`
                          : `Will send to contacts matching the configured conditions`}
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-600 text-sm">
                      {selectedRule.status === 'active' ? 'No execution scheduled yet' : 'Rule is not active'}
                    </div>
                  )}
                </div>
              </div>

              {/* Execution History */}
              <div>
                <h3 className="font-semibold text-gray-700 mb-2">Execution History</h3>
                {selectedRule.total_executions > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-gray-50 p-3 rounded text-center">
                        <div className="text-2xl font-bold">{selectedRule.total_executions}</div>
                        <div className="text-sm text-gray-600">Total Executions</div>
                      </div>
                      <div className="bg-green-50 p-3 rounded text-center">
                        <div className="text-2xl font-bold text-green-600">{selectedRule.total_sent}</div>
                        <div className="text-sm text-gray-600">Messages Sent</div>
                      </div>
                      <div className="bg-red-50 p-3 rounded text-center">
                        <div className="text-2xl font-bold text-red-600">{selectedRule.total_failed}</div>
                        <div className="text-sm text-gray-600">Failed</div>
                      </div>
                    </div>
                    {selectedRule.last_executed_at && (
                      <div className="bg-gray-50 p-3 rounded">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-700">Last Executed:</span>
                          <span className="font-semibold">{formatIST(selectedRule.last_executed_at)}</span>
                        </div>
                        {selectedRule.total_executions > 0 && (
                          <div className="mt-2 text-xs text-gray-600">
                            Average per execution: {Math.round(selectedRule.total_sent / selectedRule.total_executions)} messages
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-gray-50 p-4 rounded text-center text-gray-600">
                    This rule has not been executed yet
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
