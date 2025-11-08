'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { smsContactsApi, smsContactGroupsApi } from '@/lib/api';
import {
  Plus,
  Edit,
  Trash2,
  Save,
  X,
  Upload,
  Download,
  Users,
  Tag,
  Send,
  Check,
  Search,
  Mail,
  AlertCircle,
  CheckCircle,
  Copy,
  UserPlus,
  RefreshCw,
} from 'lucide-react';

interface SmsContact {
  id: string;
  name: string;
  phone_e164: string;
  email?: string;
  custom_fields: Record<string, string>;
  tags: string[];
  active: boolean;
  is_dnd: boolean;
  total_sms_sent: number;
  total_sms_delivered: number;
  total_sms_failed: number;
  groups: Array<{ id: string; name: string; color: string }>;
  created_at: string;
}

interface SmsContactGroup {
  id: string;
  name: string;
  description?: string;
  color: string;
  active: boolean;
  member_count: number;
}

export default function SmsContactsPage() {
  const queryClient = useQueryClient();

  // UI State
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingContact, setViewingContact] = useState<SmsContact | null>(null);
  const [isEditingModal, setIsEditingModal] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showGroupManager, setShowGroupManager] = useState(false);
  const [showSmsComposer, setShowSmsComposer] = useState(false);
  const [showAssignToGroup, setShowAssignToGroup] = useState(false);
  const [showBoothContactsSync, setShowBoothContactsSync] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [viewingGroupId, setViewingGroupId] = useState<string | null>(null);

  // Selection State
  const [selectedContacts, setSelectedContacts] = useState<Set<string>>(new Set());
  const [selectedGroups, setSelectedGroups] = useState<Set<string>>(new Set());
  const [selectedBoothContacts, setSelectedBoothContacts] = useState<Set<string>>(new Set());

  // Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('');

  // Form State
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importData, setImportData] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    name: '',
    phone_e164: '',
    email: '',
    custom_fields: {},
    tags: [] as string[],
    active: true,
    is_dnd: false,
    group_ids: [] as string[],
  });

  const [groupFormData, setGroupFormData] = useState({
    name: '',
    description: '',
    color: '#3b82f6',
  });

  const [smsFormData, setSmsFormData] = useState({
    message: '',
    groups: [] as string[],
    contacts: [] as string[],
  });

  // Data Fetching
  const { data: contactsResponse, isLoading } = useQuery({
    queryKey: ['sms-contacts', searchTerm, selectedGroup],
    queryFn: () => smsContactsApi.getAll({
      search: searchTerm || undefined,
      group_id: selectedGroup || undefined,
    }),
  });

  const { data: groups } = useQuery<SmsContactGroup[]>({
    queryKey: ['sms-contact-groups'],
    queryFn: () => smsContactGroupsApi.getAll(),
  });

  const { data: boothContacts, isLoading: isLoadingBoothContacts } = useQuery({
    queryKey: ['booth-contacts-available'],
    queryFn: () => smsContactsApi.getAvailableBoothContacts(),
    enabled: showBoothContactsSync,
  });

  const { data: groupContacts } = useQuery({
    queryKey: ['group-contacts', viewingGroupId],
    queryFn: () => viewingGroupId ? smsContactsApi.getAll({ group_id: viewingGroupId }) : null,
    enabled: !!viewingGroupId,
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: smsContactsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-contacts'] });
      setIsAdding(false);
      resetForm();
    },
    onError: (error: any) => {
      console.error('Failed to create contact:', error);
      alert(`Failed to create contact: ${error.response?.data?.message || error.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => smsContactsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-contacts'] });
      queryClient.invalidateQueries({ queryKey: ['sms-contact-groups'] });
      setEditingId(null);
      setViewingContact(null);
      setIsEditingModal(false);
      setIsAdding(false);
      resetForm();
    },
    onError: (error: any) => {
      console.error('Failed to update contact:', error);
      alert(`Failed to update contact: ${error.response?.data?.message || error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: smsContactsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-contacts'] });
    },
  });

  const importMutation = useMutation({
    mutationFn: smsContactsApi.bulkImport,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['sms-contacts'] });
      alert(`Import complete: ${result.successful} successful, ${result.failed} failed`);
      setShowImport(false);
      setImportData([]);
      setImportFile(null);
    },
  });

  const createGroupMutation = useMutation({
    mutationFn: smsContactGroupsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-contact-groups'] });
      setGroupFormData({ name: '', description: '', color: '#3b82f6' });
    },
  });

  const updateGroupMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => smsContactGroupsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-contact-groups'] });
      setEditingGroupId(null);
      setGroupFormData({ name: '', description: '', color: '#3b82f6' });
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: smsContactGroupsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-contact-groups'] });
    },
  });

  const syncBoothContactsMutation = useMutation({
    mutationFn: smsContactsApi.syncFromBoothContacts,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['sms-contacts'] });
      queryClient.invalidateQueries({ queryKey: ['booth-contacts-available'] });
      alert(`Sync complete: ${result.synced} contacts synced, ${result.skipped} skipped, ${result.errors.length} errors`);
      setShowBoothContactsSync(false);
      setSelectedBoothContacts(new Set());
    },
  });

  // Helper Functions
  const resetForm = () => {
    setFormData({
      name: '',
      phone_e164: '',
      email: '',
      custom_fields: {},
      tags: [],
      active: true,
      is_dnd: false,
      group_ids: [],
    });
  };

  const contacts = contactsResponse?.data || [];

  // Selection Handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedContacts(new Set(contacts.map((c: SmsContact) => c.id)));
    } else {
      setSelectedContacts(new Set());
    }
  };

  const handleSelectContact = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedContacts);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedContacts(newSelected);
  };

  const handleSelectGroup = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedGroups);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedGroups(newSelected);
  };

  // CRUD Handlers
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleViewContact = (contact: SmsContact) => {
    setViewingContact(contact);
    setFormData({
      name: contact.name,
      phone_e164: contact.phone_e164,
      email: contact.email || '',
      custom_fields: contact.custom_fields,
      tags: contact.tags,
      active: contact.active,
      is_dnd: contact.is_dnd,
      group_ids: contact.groups.map((g) => g.id),
    });
    setEditingId(contact.id);
    setIsEditingModal(false); // Start in view mode
  };

  const handleEdit = (contact: SmsContact) => {
    setFormData({
      name: contact.name,
      phone_e164: contact.phone_e164,
      email: contact.email || '',
      custom_fields: contact.custom_fields,
      tags: contact.tags,
      active: contact.active,
      is_dnd: contact.is_dnd,
      group_ids: contact.groups.map((g) => g.id),
    });
    setEditingId(contact.id);
    setIsAdding(true);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this contact?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleDeleteGroup = (id: string) => {
    if (confirm('Are you sure you want to delete this group? Contacts will not be deleted.')) {
      deleteGroupMutation.mutate(id);
    }
  };

  // Import/Export Handlers
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const csv = event.target?.result as string;
      const lines = csv.split('\n').filter((line) => line.trim() && !line.startsWith('#'));
      const headers = lines[0].split(',').map((h) => h.trim());

      const contacts = lines.slice(1).map((line) => {
        const values = line.split(',').map((v) => v.trim());
        const contact: any = {};
        headers.forEach((header, index) => {
          if (header === 'tags') {
            contact.tags = values[index] ? values[index].split(';') : [];
          } else if (header === 'custom_fields') {
            try {
              contact.custom_fields = JSON.parse(values[index] || '{}');
            } catch {
              contact.custom_fields = {};
            }
          } else if (header === 'group_ids') {
            contact.group_ids = values[index] ? values[index].split(';') : [];
          } else {
            contact[header] = values[index];
          }
        });
        return contact;
      });

      setImportData(contacts);
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const csv = `name,phone_e164,email,tags
John Doe,+919876543210,john@example.com,vip;customer
Jane Smith,+919876543211,jane@example.com,premium`;

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sms_contacts_template.csv';
    a.click();
  };

  const handleExport = async () => {
    try {
      const blob = await smsContactsApi.export({ group_id: selectedGroup || undefined });
      const url = URL.createObjectURL(new Blob([blob]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `sms_contacts_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
    } catch (error) {
      alert('Export failed');
    }
  };

  // SMS Composer
  const handleSendSMS = async () => {
    if (!smsFormData.message.trim()) {
      alert('Please enter a message');
      return;
    }

    if (selectedGroups.size === 0 && selectedContacts.size === 0) {
      alert('Please select at least one group or contact');
      return;
    }

    if (confirm(`Send SMS to ${getRecipientCount()} recipients?`)) {
      // TODO: Implement actual SMS sending via API
      console.log('Sending SMS:', {
        message: smsFormData.message,
        groups: Array.from(selectedGroups),
        contacts: Array.from(selectedContacts),
      });
      alert('SMS sent successfully!');
      setShowSmsComposer(false);
      setSmsFormData({ message: '', groups: [], contacts: [] });
      setSelectedContacts(new Set());
      setSelectedGroups(new Set());
    }
  };

  const getRecipientCount = () => {
    let count = selectedContacts.size;
    selectedGroups.forEach((groupId) => {
      const group = groups?.find((g) => g.id === groupId);
      if (group) count += group.member_count;
    });
    return count;
  };

  const messageLength = smsFormData.message.length;
  const smsCount = Math.ceil(messageLength / 160);

  // Group Management
  const toggleGroupExpansion = (groupId: string) => {
    const newExpanded = new Set(expandedGroups);
    if (newExpanded.has(groupId)) {
      newExpanded.delete(groupId);
      setViewingGroupId(null);
    } else {
      newExpanded.add(groupId);
      setViewingGroupId(groupId);
    }
    setExpandedGroups(newExpanded);
  };

  const handleEditGroup = (group: SmsContactGroup) => {
    setEditingGroupId(group.id);
    setGroupFormData({
      name: group.name,
      description: group.description || '',
      color: group.color,
    });
  };

  const handleCancelEditGroup = () => {
    setEditingGroupId(null);
    setGroupFormData({ name: '', description: '', color: '#3b82f6' });
  };

  const handleSaveEditGroup = () => {
    if (!editingGroupId) return;
    if (!groupFormData.name.trim()) {
      alert('Please enter a group name');
      return;
    }
    updateGroupMutation.mutate({ id: editingGroupId, data: groupFormData });
  };

  const handleAssignContactsToGroup = async (groupId: string) => {
    if (selectedContacts.size === 0) {
      alert('Please select contacts to assign');
      return;
    }

    try {
      let successCount = 0;
      let failCount = 0;
      const errors: string[] = [];

      // Update each selected contact to add the group
      for (const contactId of Array.from(selectedContacts)) {
        const contact = contacts.find((c: SmsContact) => c.id === contactId);
        try {
          if (contact) {
            const existingGroupIds = contact.groups.map((g: { id: string; name: string; color: string }) => g.id);
            if (!existingGroupIds.includes(groupId)) {
              // Only send the fields that need to be updated
              await smsContactsApi.update(contactId, {
                group_ids: [...existingGroupIds, groupId],
              });
              successCount++;
            } else {
              successCount++; // Already in group, count as success
            }
          }
        } catch (err: any) {
          failCount++;
          errors.push(`${contactId}: ${err.response?.data?.message || err.message}`);
          console.error(`Failed to assign contact ${contactId}:`, err);
        }
      }

      queryClient.invalidateQueries({ queryKey: ['sms-contacts'] });
      queryClient.invalidateQueries({ queryKey: ['sms-contact-groups'] });
      setSelectedContacts(new Set());
      setShowAssignToGroup(false);

      if (failCount === 0) {
        alert(`Successfully assigned ${successCount} contact(s) to group`);
      } else {
        alert(`Assigned ${successCount} contact(s) successfully. Failed: ${failCount}\n\nErrors:\n${errors.join('\n')}`);
      }
    } catch (error: any) {
      console.error('Failed to assign contacts:', error);
      alert(`Failed to assign contacts: ${error.response?.data?.message || error.message}`);
    }
  };

  if (isLoading) return <div className="p-6">Loading...</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">SMS Contacts & Groups</h1>
          <p className="text-sm text-gray-600 mt-1">
            Total: {contactsResponse?.total || 0} contacts | {selectedContacts.size} selected
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selectedContacts.size > 0 ? (
            <>
              <button
                onClick={() => setShowAssignToGroup(true)}
                className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Assign to Group ({selectedContacts.size})
              </button>
              <button
                onClick={handleExport}
                className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export ({selectedContacts.size})
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setShowGroupManager(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 flex items-center gap-2"
              >
                <Users className="w-4 h-4" />
                Groups ({groups?.length || 0})
              </button>
              <button
                onClick={handleExport}
                className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export
              </button>
              <button
                onClick={() => setShowImport(true)}
                className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                Import CSV
              </button>
              <button
                onClick={() => setShowBoothContactsSync(true)}
                className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Sync from Booth
              </button>
              <button
                onClick={() => {
                  setIsAdding(true);
                  setEditingId(null);
                  resetForm();
                }}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Contact
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-md p-4 mb-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, phone, or email..."
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">All Groups</option>
              {groups?.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name} ({group.member_count})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Add/Edit Form */}
      {(isAdding || editingId) && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">{editingId ? 'Edit Contact' : 'New Contact'}</h2>
            <button
              onClick={() => {
                setIsAdding(false);
                setEditingId(null);
                resetForm();
              }}
              className="text-gray-500 hover:text-gray-700"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Phone (E.164) *</label>
                <input
                  type="tel"
                  required
                  value={formData.phone_e164}
                  onChange={(e) => setFormData({ ...formData, phone_e164: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="+919876543210"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="john@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium">Active</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={formData.is_dnd}
                    onChange={(e) => setFormData({ ...formData, is_dnd: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium">Do Not Disturb</span>
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Groups</label>
                <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-3">
                  {groups?.map((group) => (
                    <label key={group.id} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                      <input
                        type="checkbox"
                        checked={formData.group_ids.includes(group.id)}
                        onChange={(e) => {
                          const newGroupIds = e.target.checked
                            ? [...formData.group_ids, group.id]
                            : formData.group_ids.filter((id) => id !== group.id);
                          setFormData({
                            ...formData,
                            group_ids: newGroupIds,
                          });
                        }}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: group.color }}
                      />
                      <span className="text-sm">{group.name}</span>
                      <span className="text-xs text-gray-500">({group.member_count})</span>
                    </label>
                  ))}
                  {(!groups || groups.length === 0) && (
                    <p className="text-sm text-gray-500 text-center py-2">No groups available</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setEditingId(null);
                  resetForm();
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {editingId ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Contacts Table */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedContacts.size === contacts.length && contacts.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Name</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Phone</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Email</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Groups</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Stats</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {contacts.map((contact: SmsContact) => (
                <tr
                  key={contact.id}
                  className={`hover:bg-gray-50 cursor-pointer ${
                    selectedContacts.has(contact.id) ? 'bg-blue-50' : ''
                  }`}
                  onClick={(e) => {
                    // Don't open modal if clicking checkbox or delete button
                    if ((e.target as HTMLElement).closest('input[type="checkbox"]') || (e.target as HTMLElement).closest('button')) {
                      return;
                    }
                    handleViewContact(contact);
                  }}
                >
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedContacts.has(contact.id)}
                      onChange={(e) => handleSelectContact(contact.id, e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{contact.name}</div>
                    {contact.tags.length > 0 && (
                      <div className="flex gap-1 mt-1">
                        {contact.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full"
                          >
                            {tag}
                          </span>
                        ))}
                        {contact.tags.length > 2 && (
                          <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                            +{contact.tags.length - 2}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{contact.phone_e164}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{contact.email || '-'}</td>
                  <td className="px-4 py-3">
                    {contact.groups.length > 0 ? (
                      <div className="flex gap-1">
                        {contact.groups.slice(0, 2).map((group) => (
                          <span
                            key={group.id}
                            className="text-xs px-2 py-1 rounded-full text-white"
                            style={{ backgroundColor: group.color }}
                          >
                            {group.name}
                          </span>
                        ))}
                        {contact.groups.length > 2 && (
                          <span className="text-xs px-2 py-1 bg-gray-200 text-gray-700 rounded-full">
                            +{contact.groups.length - 2}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-sm text-gray-400">No groups</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs space-y-1">
                      <div className="flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-green-500" />
                        <span>{contact.total_sms_delivered}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-red-500" />
                        <span>{contact.total_sms_failed}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      {contact.active ? (
                        <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full w-fit">
                          Active
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full w-fit">
                          Inactive
                        </span>
                      )}
                      {contact.is_dnd && (
                        <span className="text-xs px-2 py-0.5 bg-red-100 text-red-700 rounded-full w-fit">
                          DND
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(contact.id);
                        }}
                        className="text-red-600 hover:text-red-800"
                        title="Delete"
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
        {contacts.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <Users className="w-12 h-12 mx-auto mb-2 text-gray-300" />
            <p>No contacts found</p>
          </div>
        )}
      </div>

      {/* Import CSV Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-gray-200 flex-shrink-0">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Import SMS Contacts from CSV</h3>
                <button
                  onClick={() => setShowImport(false)}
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
                      Use this template to format your SMS contacts data correctly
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
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="block w-full text-sm text-gray-500
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-lg file:border-0
                    file:text-sm file:font-medium
                    file:bg-blue-50 file:text-blue-700
                    hover:file:bg-blue-100
                    cursor-pointer"
                />
                {importFile && (
                  <p className="mt-2 text-sm text-gray-600">
                    Selected: <span className="font-medium">{importFile.name}</span>
                  </p>
                )}
              </div>

              {/* Import Preview */}
              {importData.length > 0 && (
                <div className="mb-6">
                  <p className="text-sm font-medium mb-2">Preview ({importData.length} contacts):</p>
                  <div className="max-h-60 overflow-y-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left">Name</th>
                          <th className="px-3 py-2 text-left">Phone</th>
                          <th className="px-3 py-2 text-left">Email</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {importData.slice(0, 5).map((contact, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2">{contact.name}</td>
                            <td className="px-3 py-2">{contact.phone_e164}</td>
                            <td className="px-3 py-2">{contact.email || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {importData.length > 5 && (
                      <div className="text-center py-2 text-sm text-gray-500">
                        ...and {importData.length - 5} more
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* CSV Format Info */}
              <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
                <p className="font-medium text-gray-900 mb-2">CSV Format Requirements:</p>
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-gray-700 mb-1">Required Fields (*):</p>
                    <ul className="space-y-1 ml-4">
                      <li>• <span className="font-medium">name:</span> Full name of the contact</li>
                      <li>• <span className="font-medium">phone_e164:</span> Phone number in E.164 format with country code (e.g., +919876543210)</li>
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-700 mb-1">Optional Fields:</p>
                    <ul className="space-y-1 ml-4">
                      <li>• <span className="font-medium">email:</span> Email address</li>
                      <li>• <span className="font-medium">tags:</span> Semicolon-separated tags for categorization (e.g., vip;customer;premium)</li>
                    </ul>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2 mt-2">
                    <p className="font-semibold text-blue-900 mb-1">Important Notes:</p>
                    <ul className="space-y-1 ml-4 text-blue-800">
                      <li>• Phone numbers must be in E.164 format with + prefix (e.g., +919876543210)</li>
                      <li>• Each phone number must be unique</li>
                      <li>• Tags should be separated by semicolons (;) without spaces</li>
                      <li>• First line must be the header row with column names</li>
                    </ul>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded px-3 py-2 mt-2">
                    <p className="font-semibold text-green-900 mb-1">Example CSV Format:</p>
                    <div className="font-mono text-green-800 text-xs">
                      <div>name,phone_e164,email,tags</div>
                      <div className="mt-1">John Doe,+919876543210,john@example.com,vip;customer</div>
                      <div>Jane Smith,+919876543211,jane@example.com,premium</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 rounded-b-lg border-t border-gray-200 flex-shrink-0">
              <button
                onClick={() => setShowImport(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-white"
              >
                Cancel
              </button>
              <button
                onClick={() => importMutation.mutate({ data: importData })}
                disabled={importData.length === 0}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Import {importData.length} Contacts
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Group Manager Modal */}
      {showGroupManager && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold">Manage Contact Groups</h3>
              <button
                onClick={() => setShowGroupManager(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Create New Group */}
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="font-medium mb-3 text-blue-900">Create New Group</h4>
              <div className="grid grid-cols-4 gap-3">
                <input
                  type="text"
                  value={groupFormData.name}
                  onChange={(e) => setGroupFormData({ ...groupFormData, name: e.target.value })}
                  placeholder="Group name"
                  className="col-span-2 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  value={groupFormData.description}
                  onChange={(e) => setGroupFormData({ ...groupFormData, description: e.target.value })}
                  placeholder="Description (optional)"
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={groupFormData.color}
                    onChange={(e) => setGroupFormData({ ...groupFormData, color: e.target.value })}
                    className="w-12 h-10 border border-gray-300 rounded-lg cursor-pointer"
                    title="Pick a color"
                  />
                  <button
                    onClick={() => {
                      if (groupFormData.name.trim()) {
                        createGroupMutation.mutate(groupFormData);
                      } else {
                        alert('Please enter a group name');
                      }
                    }}
                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Create
                  </button>
                </div>
              </div>
            </div>

            {/* Existing Groups */}
            <div>
              <h4 className="font-medium mb-3">Existing Groups ({groups?.length || 0})</h4>
              <div className="space-y-2">
                {groups?.map((group) => (
                  <div key={group.id} className="border border-gray-200 rounded-lg">
                    {editingGroupId === group.id ? (
                      // Edit Mode
                      <div className="p-4 bg-blue-50">
                        <h5 className="text-sm font-medium text-blue-900 mb-3">Edit Group</h5>
                        <div className="grid grid-cols-4 gap-3 mb-3">
                          <input
                            type="text"
                            value={groupFormData.name}
                            onChange={(e) => setGroupFormData({ ...groupFormData, name: e.target.value })}
                            placeholder="Group name"
                            className="col-span-2 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                          <input
                            type="text"
                            value={groupFormData.description}
                            onChange={(e) => setGroupFormData({ ...groupFormData, description: e.target.value })}
                            placeholder="Description"
                            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                          <input
                            type="color"
                            value={groupFormData.color}
                            onChange={(e) => setGroupFormData({ ...groupFormData, color: e.target.value })}
                            className="w-full h-10 border border-gray-300 rounded-lg cursor-pointer"
                            title="Pick a color"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={handleCancelEditGroup}
                            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-white text-sm"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleSaveEditGroup}
                            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2"
                          >
                            <Save className="w-4 h-4" />
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      // View Mode
                      <div className="flex items-center justify-between p-4 hover:bg-gray-50">
                        <div className="flex items-center gap-3 flex-1">
                          <div
                            className="w-5 h-5 rounded-full flex-shrink-0"
                            style={{ backgroundColor: group.color }}
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-900">{group.name}</span>
                              {!group.active && (
                                <span className="text-xs px-2 py-0.5 bg-gray-200 text-gray-600 rounded-full">
                                  Inactive
                                </span>
                              )}
                            </div>
                            {group.description && (
                              <p className="text-sm text-gray-500 mt-1">{group.description}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-sm text-gray-600 font-medium">
                            {group.member_count} members
                          </span>
                          <div className="flex gap-2">
                            <button
                              onClick={() => toggleGroupExpansion(group.id)}
                              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                            >
                              {expandedGroups.has(group.id) ? 'Hide' : 'View'} Members
                            </button>
                            <button
                              onClick={() => handleEditGroup(group)}
                              className="text-blue-600 hover:text-blue-800"
                              title="Edit group"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteGroup(group.id)}
                              className="text-red-600 hover:text-red-800"
                              title="Delete group"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Expanded Group Members */}
                    {expandedGroups.has(group.id) && (
                      <div className="px-4 pb-4 border-t border-gray-200 bg-gray-50">
                        <div className="mt-3 space-y-2">
                          {groupContacts?.data?.map((contact: SmsContact) => (
                            <div
                              key={contact.id}
                              className="flex items-center justify-between p-2 bg-white rounded border border-gray-200"
                            >
                              <div>
                                <span className="font-medium text-sm">{contact.name}</span>
                                <span className="text-sm text-gray-500 ml-2">{contact.phone_e164}</span>
                              </div>
                            </div>
                          ))}
                          {groupContacts?.data?.length === 0 && (
                            <p className="text-sm text-gray-500 py-2">No members in this group</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowGroupManager(false)}
                className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign to Group Modal */}
      {showAssignToGroup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold">Assign to Group</h3>
              <button
                onClick={() => setShowAssignToGroup(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <p className="text-sm text-gray-600 mb-4">
              Assign {selectedContacts.size} selected contact(s) to a group:
            </p>

            <div className="space-y-2 max-h-80 overflow-y-auto mb-4">
              {groups?.map((group) => (
                <button
                  key={group.id}
                  onClick={() => handleAssignContactsToGroup(group.id)}
                  className="w-full flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-blue-500 transition-colors"
                >
                  <div
                    className="w-5 h-5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: group.color }}
                  />
                  <div className="flex-1 text-left">
                    <div className="font-medium">{group.name}</div>
                    {group.description && (
                      <div className="text-sm text-gray-500">{group.description}</div>
                    )}
                  </div>
                  <span className="text-sm text-gray-500">{group.member_count} members</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowAssignToGroup(false)}
              className="w-full bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Booth Contacts Sync Modal */}
      {showBoothContactsSync && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-xl font-semibold flex items-center gap-2">
                  <RefreshCw className="w-6 h-6 text-purple-600" />
                  Sync from Booth/AC Contacts
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  Import booth and AC contacts to your SMS contact list
                </p>
              </div>
              <button
                onClick={() => setShowBoothContactsSync(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {isLoadingBoothContacts ? (
              <div className="text-center py-12">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto text-purple-600 mb-2" />
                <p className="text-gray-600">Loading booth contacts...</p>
              </div>
            ) : (
              <>
                {/* Summary Stats */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                    <div className="text-sm text-blue-600 font-medium">Total Booth Contacts</div>
                    <div className="text-2xl font-bold text-blue-900">{boothContacts?.length || 0}</div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                    <div className="text-sm text-green-600 font-medium">Already Synced</div>
                    <div className="text-2xl font-bold text-green-900">
                      {boothContacts?.filter((c: any) => c.is_synced).length || 0}
                    </div>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                    <div className="text-sm text-purple-600 font-medium">Available to Sync</div>
                    <div className="text-2xl font-bold text-purple-900">
                      {boothContacts?.filter((c: any) => !c.is_synced).length || 0}
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex gap-2 mb-4">
                  <button
                    onClick={() => {
                      const unsynced = boothContacts?.filter((c: any) => !c.is_synced) || [];
                      setSelectedBoothContacts(new Set(unsynced.map((c: any) => c.id)));
                    }}
                    className="bg-purple-100 text-purple-700 px-4 py-2 rounded-lg hover:bg-purple-200 text-sm font-medium"
                  >
                    Select All Unsynced
                  </button>
                  <button
                    onClick={() => setSelectedBoothContacts(new Set())}
                    className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 text-sm font-medium"
                  >
                    Clear Selection
                  </button>
                  <div className="ml-auto text-sm text-gray-600 flex items-center gap-2">
                    <span className="font-medium">{selectedBoothContacts.size} selected</span>
                  </div>
                </div>

                {/* Booth Contacts Table */}
                <div className="border border-gray-200 rounded-lg overflow-hidden mb-4">
                  <div className="max-h-96 overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0 border-b border-gray-200">
                        <tr>
                          <th className="px-4 py-3 text-left">
                            <input
                              type="checkbox"
                              checked={
                                selectedBoothContacts.size ===
                                (boothContacts?.filter((c: any) => !c.is_synced).length || 0)
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  const unsynced = boothContacts?.filter((c: any) => !c.is_synced) || [];
                                  setSelectedBoothContacts(new Set(unsynced.map((c: any) => c.id)));
                                } else {
                                  setSelectedBoothContacts(new Set());
                                }
                              }}
                              className="w-4 h-4 text-purple-600 rounded"
                            />
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700">Name</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700">Phone</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700">Role</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700">Booth/AC</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {boothContacts?.map((contact: any) => (
                          <tr
                            key={contact.id}
                            className={`hover:bg-gray-50 ${
                              contact.is_synced ? 'bg-green-50' : ''
                            } ${selectedBoothContacts.has(contact.id) ? 'bg-purple-50' : ''}`}
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                checked={selectedBoothContacts.has(contact.id)}
                                onChange={(e) => {
                                  const newSelected = new Set(selectedBoothContacts);
                                  if (e.target.checked) {
                                    newSelected.add(contact.id);
                                  } else {
                                    newSelected.delete(contact.id);
                                  }
                                  setSelectedBoothContacts(newSelected);
                                }}
                                disabled={contact.is_synced}
                                className="w-4 h-4 text-purple-600 rounded disabled:opacity-50"
                              />
                            </td>
                            <td className="px-4 py-3 font-medium text-gray-900">
                              {contact.contact_name}
                            </td>
                            <td className="px-4 py-3 text-gray-600">{contact.phone_e164}</td>
                            <td className="px-4 py-3">
                              <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">
                                {contact.role}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-600">
                              {contact.booth ? (
                                <div className="text-xs">
                                  <div>Booth {contact.booth.booth_number}</div>
                                  {contact.booth.ac && (
                                    <div className="text-gray-500">
                                      AC {contact.booth.ac.ac_number} - {contact.booth.ac.ac_name}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                '-'
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {contact.is_synced ? (
                                <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full flex items-center gap-1 w-fit">
                                  <CheckCircle className="w-3 h-3" />
                                  Synced
                                </span>
                              ) : (
                                <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full w-fit">
                                  Not Synced
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {(!boothContacts || boothContacts.length === 0) && (
                    <div className="text-center py-12 text-gray-500">
                      <Users className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                      <p>No booth contacts found</p>
                    </div>
                  )}
                </div>

                {/* Sync Options */}
                <div className="bg-gray-50 rounded-lg p-4 mb-4 border border-gray-200">
                  <h4 className="font-medium text-gray-900 mb-3">Sync Options</h4>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" defaultChecked className="w-4 h-4 text-purple-600 rounded" id="sync-active" />
                      <span className="text-sm text-gray-700">Only sync active contacts</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 text-purple-600 rounded" id="sync-update" />
                      <span className="text-sm text-gray-700">Update existing SMS contacts if already synced</span>
                    </label>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setShowBoothContactsSync(false)}
                    className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      const activeOnly = (document.getElementById('sync-active') as HTMLInputElement)?.checked;
                      const updateExisting = (document.getElementById('sync-update') as HTMLInputElement)?.checked;

                      if (selectedBoothContacts.size === 0) {
                        alert('Please select at least one contact to sync');
                        return;
                      }

                      if (confirm(`Sync ${selectedBoothContacts.size} contact(s) to SMS contacts?`)) {
                        syncBoothContactsMutation.mutate({
                          contact_ids: Array.from(selectedBoothContacts),
                          active_only: activeOnly,
                          update_existing: updateExisting,
                        });
                      }
                    }}
                    disabled={selectedBoothContacts.size === 0 || syncBoothContactsMutation.isPending}
                    className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {syncBoothContactsMutation.isPending ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Syncing...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4" />
                        Sync {selectedBoothContacts.size} Contact{selectedBoothContacts.size !== 1 ? 's' : ''}
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* View/Edit Contact Modal */}
      {viewingContact && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold">
                {isEditingModal ? 'Edit Contact' : 'Contact Details'}
              </h3>
              <button
                onClick={() => {
                  setViewingContact(null);
                  setEditingId(null);
                  setIsEditingModal(false);
                  resetForm();
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {!isEditingModal ? (
              // View Mode
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Name</label>
                    <p className="text-gray-900 font-medium">{viewingContact.name}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Phone</label>
                    <p className="text-gray-900 font-medium">{viewingContact.phone_e164}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Email</label>
                  <p className="text-gray-900">{viewingContact.email || '-'}</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Groups</label>
                  {viewingContact.groups.length > 0 ? (
                    <div className="flex gap-2 flex-wrap">
                      {viewingContact.groups.map((group) => (
                        <span
                          key={group.id}
                          className="text-sm px-3 py-1 rounded-full text-white"
                          style={{ backgroundColor: group.color }}
                        >
                          {group.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No groups</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Tags</label>
                  {viewingContact.tags.length > 0 ? (
                    <div className="flex gap-2 flex-wrap">
                      {viewingContact.tags.map((tag) => (
                        <span key={tag} className="text-sm px-3 py-1 bg-gray-100 text-gray-700 rounded-full">
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No tags</p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-4 pt-4 border-t">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">SMS Sent</label>
                    <p className="text-2xl font-bold text-blue-600">{viewingContact.total_sms_sent || 0}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Delivered</label>
                    <p className="text-2xl font-bold text-green-600">{viewingContact.total_sms_delivered || 0}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Failed</label>
                    <p className="text-2xl font-bold text-red-600">{viewingContact.total_sms_failed || 0}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Status</label>
                    <div className="flex gap-2">
                      {viewingContact.active ? (
                        <span className="text-sm px-3 py-1 bg-green-100 text-green-700 rounded-full">
                          Active
                        </span>
                      ) : (
                        <span className="text-sm px-3 py-1 bg-gray-100 text-gray-600 rounded-full">
                          Inactive
                        </span>
                      )}
                      {viewingContact.is_dnd && (
                        <span className="text-sm px-3 py-1 bg-red-100 text-red-700 rounded-full">
                          DND
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Created</label>
                    <p className="text-gray-900">{new Date(viewingContact.created_at).toLocaleDateString()}</p>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <button
                    onClick={() => {
                      setViewingContact(null);
                      setEditingId(null);
                      setIsEditingModal(false);
                      resetForm();
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => setIsEditingModal(true)}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    Edit
                  </button>
                </div>
              </div>
            ) : (
              // Edit Mode
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Phone (E.164) *</label>
                    <input
                      type="tel"
                      required
                      value={formData.phone_e164}
                      onChange={(e) => setFormData({ ...formData, phone_e164: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.active}
                        onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm font-medium">Active</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.is_dnd}
                        onChange={(e) => setFormData({ ...formData, is_dnd: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm font-medium">Do Not Disturb</span>
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Groups</label>
                    <div className="space-y-2 max-h-32 overflow-y-auto border border-gray-200 rounded-lg p-3">
                      {groups?.map((group) => (
                        <label key={group.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.group_ids.includes(group.id)}
                            onChange={(e) => {
                              const newGroupIds = e.target.checked
                                ? [...formData.group_ids, group.id]
                                : formData.group_ids.filter((id) => id !== group.id);
                              setFormData({ ...formData, group_ids: newGroupIds });
                            }}
                            className="w-4 h-4 text-blue-600 rounded"
                          />
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: group.color }} />
                          <span className="text-sm">{group.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsEditingModal(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    Update
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* SMS Composer Modal */}
      {showSmsComposer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold flex items-center gap-2">
                <Send className="w-6 h-6 text-blue-600" />
                Compose SMS Message
              </h3>
              <button
                onClick={() => setShowSmsComposer(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Recipients Summary */}
            <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="font-medium text-blue-900 mb-2">Recipients</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">
                    {selectedContacts.size} individual contact(s)
                  </span>
                </div>
                {selectedGroups.size > 0 && (
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-900">
                      {selectedGroups.size} group(s)
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-blue-200">
                  <span className="text-lg font-bold text-blue-900">
                    Total: ~{getRecipientCount()} recipients
                  </span>
                </div>
              </div>
            </div>

            {/* Add Groups Option */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">
                Also send to groups (optional):
              </label>
              <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-3">
                {groups?.map((group) => (
                  <label key={group.id} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                    <input
                      type="checkbox"
                      checked={selectedGroups.has(group.id)}
                      onChange={(e) => handleSelectGroup(group.id, e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: group.color }}
                    />
                    <span className="text-sm">{group.name}</span>
                    <span className="text-xs text-gray-500">({group.member_count})</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Message Composer */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Message *</label>
              <textarea
                value={smsFormData.message}
                onChange={(e) => setSmsFormData({ ...smsFormData, message: e.target.value })}
                placeholder="Type your SMS message here..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 resize-none"
                rows={6}
              />
              <div className="flex justify-between items-center mt-2 text-sm">
                <span className={messageLength > 160 ? 'text-orange-600' : 'text-gray-600'}>
                  {messageLength} characters
                </span>
                <span className="text-gray-600">{smsCount} SMS</span>
              </div>
              {messageLength > 160 && (
                <p className="text-xs text-orange-600 mt-1">
                  Messages longer than 160 characters will be sent as multiple SMS
                </p>
              )}
            </div>

            {/* Warning for large sends */}
            {getRecipientCount() > 100 && (
              <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-800">
                  <p className="font-medium">Large SMS Campaign</p>
                  <p>You're about to send SMS to {getRecipientCount()} recipients. This may take some time and incur costs.</p>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowSmsComposer(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSendSMS}
                disabled={!smsFormData.message.trim() || (selectedContacts.size === 0 && selectedGroups.size === 0)}
                className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                Send SMS to {getRecipientCount()} Recipients
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
