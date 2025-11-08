'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { smsTemplatesApi } from '@/lib/api';
import { Plus, Edit, Trash2, Save, X, Eye, CheckCircle, Archive } from 'lucide-react';

interface SmsTemplate {
  id: string;
  name: string;
  content: string;
  description: string;
  category: string;
  status: string;
  variables: string[];
  character_count: number;
  is_unicode: boolean;
  estimated_sms_count: number;
  dlt_template_id?: string;
  sender_id?: string;
  route: string;
  usage_count: number;
  created_at: string;
}

export default function SmsTemplatesPage() {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, string>>({});
  const [previewResult, setPreviewResult] = useState<{ message: string; sms_count: number } | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    content: '',
    description: '',
    category: 'custom',
    sender_id: '',
    dlt_template_id: '',
    route: 'q',
  });

  const { data: templates, isLoading } = useQuery<SmsTemplate[]>({
    queryKey: ['sms-templates'],
    queryFn: () => smsTemplatesApi.getAll(),
  });

  const createMutation = useMutation({
    mutationFn: smsTemplatesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-templates'] });
      setIsAdding(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => smsTemplatesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-templates'] });
      setEditingId(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: smsTemplatesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-templates'] });
    },
  });

  const activateMutation = useMutation({
    mutationFn: smsTemplatesApi.activate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-templates'] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: smsTemplatesApi.archive,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sms-templates'] });
    },
  });

  const previewMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, string> }) =>
      smsTemplatesApi.preview(id, data),
    onSuccess: (data) => {
      setPreviewResult(data);
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      content: '',
      description: '',
      category: 'custom',
      sender_id: '',
      dlt_template_id: '',
      route: 'q',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handlePreview = (template: SmsTemplate) => {
    setPreviewId(template.id);
    const data: Record<string, string> = {};
    template.variables.forEach((v) => {
      data[v] = `Sample ${v}`;
    });
    setPreviewData(data);
    previewMutation.mutate({ id: template.id, data });
  };

  if (isLoading) return <div className="p-6">Loading...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">SMS Templates</h1>
        <button
          onClick={() => {
            setIsAdding(true);
            setEditingId(null);
            resetForm();
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Template
        </button>
      </div>

      {(isAdding || editingId) && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">
            {editingId ? 'Edit Template' : 'New Template'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Template Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="custom">Custom</option>
                  <option value="promotional">Promotional</option>
                  <option value="transactional">Transactional</option>
                  <option value="reminder">Reminder</option>
                  <option value="alert">Alert</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Message Content (Use {'{'}variable{'}'} for dynamic fields)
              </label>
              <textarea
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg h-32"
                placeholder="Hi {name}, your payment of Rs.{amount} is due on {due_date}."
                required
              />
              <p className="text-sm text-gray-500 mt-1">
                Characters: {formData.content.length} | Estimated SMS: {Math.ceil(formData.content.length / 160)}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                placeholder="Optional description"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Sender ID</label>
                <input
                  type="text"
                  value={formData.sender_id}
                  onChange={(e) => setFormData({ ...formData, sender_id: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="TXTIND"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">DLT Template ID</label>
                <input
                  type="text"
                  value={formData.dlt_template_id}
                  onChange={(e) => setFormData({ ...formData, dlt_template_id: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Route</label>
                <select
                  value={formData.route}
                  onChange={(e) => setFormData({ ...formData, route: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="q">Quick (Promotional)</option>
                  <option value="dlt">DLT (Transactional)</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                <Save className="w-4 h-4" />
                {editingId ? 'Update' : 'Create'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setEditingId(null);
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

      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Name</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Category</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Content Preview</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Variables</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">SMS Count</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Status</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Usage</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {templates?.map((template) => (
              <tr key={template.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="font-medium text-gray-900">{template.name}</div>
                  {template.description && (
                    <div className="text-sm text-gray-500">{template.description}</div>
                  )}
                </td>
                <td className="px-6 py-4">
                  <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">
                    {template.category}
                  </span>
                </td>
                <td className="px-6 py-4 max-w-md">
                  <div className="text-sm text-gray-600 truncate">{template.content}</div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap gap-1">
                    {template.variables.map((v) => (
                      <span key={v} className="px-2 py-1 text-xs rounded bg-gray-100">
                        {'{'}
                        {v}
                        {'}'}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-6 py-4 text-sm">
                  {template.character_count} chars<br />
                  ~{template.estimated_sms_count} SMS
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`px-2 py-1 text-xs rounded-full ${
                      template.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : template.status === 'draft'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {template.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">{template.usage_count}x</td>
                <td className="px-6 py-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => handlePreview(template)}
                      className="text-blue-600 hover:text-blue-800"
                      title="Preview"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(template.id);
                        setIsAdding(false);
                        setFormData({
                          name: template.name,
                          content: template.content,
                          description: template.description,
                          category: template.category,
                          sender_id: template.sender_id || '',
                          dlt_template_id: template.dlt_template_id || '',
                          route: template.route,
                        });
                      }}
                      className="text-yellow-600 hover:text-yellow-800"
                      title="Edit"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    {template.status === 'draft' && (
                      <button
                        onClick={() => activateMutation.mutate(template.id)}
                        className="text-green-600 hover:text-green-800"
                        title="Activate"
                      >
                        <CheckCircle className="w-4 h-4" />
                      </button>
                    )}
                    {template.status === 'active' && (
                      <button
                        onClick={() => archiveMutation.mutate(template.id)}
                        className="text-gray-600 hover:text-gray-800"
                        title="Archive"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (confirm('Delete this template?')) {
                          deleteMutation.mutate(template.id);
                        }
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

      {previewResult && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full">
            <h3 className="text-lg font-semibold mb-4">Template Preview</h3>
            <div className="bg-gray-50 p-4 rounded-lg mb-4">
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{previewResult.message}</p>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Estimated SMS Count: {previewResult.sms_count}
            </p>
            <button
              onClick={() => {
                setPreviewId(null);
                setPreviewResult(null);
              }}
              className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
