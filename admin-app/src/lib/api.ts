import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

// Create axios instance
export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add auth token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  },
};

// ACs API
export const acsApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/acs', { params });
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/acs/${id}`);
    return data;
  },
  getStats: async (id: string) => {
    const { data } = await api.get(`/acs/${id}/stats`);
    return data;
  },
  create: async (acData: any) => {
    const { data } = await api.post('/acs', acData);
    return data;
  },
  update: async (id: string, acData: any) => {
    const { data } = await api.patch(`/acs/${id}`, acData);
    return data;
  },
  delete: async (id: string) => {
    const { data} = await api.delete(`/acs/${id}`);
    return data;
  },
  bulkUpdateStatus: async (ac_ids: string[], is_active: boolean) => {
    const { data } = await api.post('/acs/bulk-update-status', { ac_ids, is_active });
    return data;
  },
  bulkImportCSV: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post('/acs/bulk-import-csv', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return data;
  },
};

// Booths API
export const boothsApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/booths', { params });
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/booths/${id}`);
    return data;
  },
  create: async (boothData: any) => {
    const { data } = await api.post('/booths', boothData);
    return data;
  },
  bulkCreate: async (booths: any[]) => {
    const { data } = await api.post('/booths/bulk', { booths });
    return data;
  },
  update: async (id: string, boothData: any) => {
    const { data } = await api.patch(`/booths/${id}`, boothData);
    return data;
  },
  verify: async (id: string, verifyData: any) => {
    const { data } = await api.post(`/booths/${id}/verify`, verifyData);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/booths/${id}`);
    return data;
  },
  getUploadLink: async (id: string) => {
    const { data } = await api.get(`/booths/${id}/upload-link`);
    return data;
  },
  bulkImportCSV: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post('/booths/bulk-import-csv', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return data;
  },
};

// Contacts API
export const contactsApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/contacts', { params });
    return data;
  },
  getByBooth: async (boothId: string) => {
    const { data } = await api.get(`/contacts/booth/${boothId}`);
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/contacts/${id}`);
    return data;
  },
  create: async (contactData: any) => {
    const { data } = await api.post('/contacts', contactData);
    return data;
  },
  bulkImport: async (importData: any) => {
    const { data } = await api.post('/contacts/bulk-import', importData);
    return data;
  },
  update: async (id: string, contactData: any) => {
    const { data } = await api.patch(`/contacts/${id}`, contactData);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/contacts/${id}`);
    return data;
  },
};

// Roles API
export const rolesApi = {
  getAll: async () => {
    const { data } = await api.get('/roles');
    return data;
  },
  getAllActive: async () => {
    const { data } = await api.get('/roles/active');
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/roles/${id}`);
    return data;
  },
  create: async (roleData: any) => {
    const { data } = await api.post('/roles', roleData);
    return data;
  },
  update: async (id: string, roleData: any) => {
    const { data } = await api.patch(`/roles/${id}`, roleData);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/roles/${id}`);
    return data;
  },
  seedDefault: async () => {
    const { data } = await api.post('/roles/seed');
    return data;
  },
};

// Languages API
export const languagesApi = {
  getAll: async () => {
    const { data } = await api.get('/languages');
    return data;
  },
  getAllActive: async () => {
    const { data } = await api.get('/languages/active');
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/languages/${id}`);
    return data;
  },
  create: async (languageData: any) => {
    const { data } = await api.post('/languages', languageData);
    return data;
  },
  update: async (id: string, languageData: any) => {
    const { data } = await api.patch(`/languages/${id}`, languageData);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/languages/${id}`);
    return data;
  },
  seedDefault: async () => {
    const { data } = await api.post('/languages/seed');
    return data;
  },
};

// SMS API
export const smsApi = {
  blastInitial: async (blastData: any) => {
    const { data } = await api.post('/sms/blast-initial', blastData);
    return data;
  },
  getLogs: async (boothId: string) => {
    const { data } = await api.get('/sms/logs', { params: { booth_id: boothId } });
    return data;
  },
  getAllLogs: async (params?: any) => {
    const { data } = await api.get('/sms/logs/all', { params });
    return data;
  },
  getStatistics: async (params?: any) => {
    const { data } = await api.get('/sms/logs/statistics', { params });
    return data;
  },
  bulkDelete: async (ids: string[]) => {
    const { data } = await api.post('/sms/logs/bulk-delete', { ids });
    return data;
  },
  sendCustom: async (smsData: { phones: string[]; message: string; templateId?: string }) => {
    const { data } = await api.post('/sms/send-custom', smsData);
    return data;
  },
  resend: async (id: string) => {
    const { data } = await api.post(`/sms/${id}/resend`);
    return data;
  },
  updateStatus: async (id: string) => {
    const { data } = await api.post(`/sms/${id}/update-status`);
    return data;
  },
};

// Reminders API
export const remindersApi = {
  run: async () => {
    const { data } = await api.post('/sms/reminders/run');
    return data;
  },
  queue: async () => {
    const { data } = await api.post('/sms/reminders/queue');
    return data;
  },
};

// Dashboard API
export const dashboardApi = {
  getStats: async (params?: { state?: string; election_date?: string }) => {
    const { data } = await api.get('/dashboard/stats', { params });
    return data;
  },
  getTimeline: async () => {
    const { data } = await api.get('/dashboard/timeline');
    return data;
  },
};

// Export API
export const exportApi = {
  exportBooths: async (params?: any) => {
    const response = await api.get('/exports/booths', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
  exportContacts: async (params?: any) => {
    const response = await api.get('/exports/contacts', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
  exportImages: async (params?: any) => {
    const response = await api.get('/exports/images', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};

// Health API
export const healthApi = {
  check: async () => {
    const { data } = await api.get('/health');
    return data;
  },
};

// SMS Templates API
export const smsTemplatesApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/sms-templates', { params });
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/sms-templates/${id}`);
    return data;
  },
  create: async (templateData: any) => {
    const { data } = await api.post('/sms-templates', templateData);
    return data;
  },
  update: async (id: string, templateData: any) => {
    const { data } = await api.put(`/sms-templates/${id}`, templateData);
    return data;
  },
  delete: async (id: string) => {
    const { data} = await api.delete(`/sms-templates/${id}`);
    return data;
  },
  activate: async (id: string) => {
    const { data } = await api.post(`/sms-templates/${id}/activate`);
    return data;
  },
  archive: async (id: string) => {
    const { data } = await api.post(`/sms-templates/${id}/archive`);
    return data;
  },
  preview: async (id: string, previewData: any) => {
    const { data } = await api.post(`/sms-templates/${id}/preview`, previewData);
    return data;
  },
};

// SMS Contacts API
export const smsContactsApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/sms-contacts', { params });
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/sms-contacts/${id}`);
    return data;
  },
  getByGroup: async (groupId: string) => {
    const { data } = await api.get(`/sms-contacts/by-group/${groupId}`);
    return data;
  },
  getByTag: async (tag: string) => {
    const { data } = await api.get(`/sms-contacts/by-tag/${tag}`);
    return data;
  },
  create: async (contactData: any) => {
    const { data } = await api.post('/sms-contacts', contactData);
    return data;
  },
  update: async (id: string, contactData: any) => {
    const { data } = await api.put(`/sms-contacts/${id}`, contactData);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/sms-contacts/${id}`);
    return data;
  },
  bulkImport: async (importData: any) => {
    const { data } = await api.post('/sms-contacts/bulk-import', importData);
    return data;
  },
  export: async (params?: any) => {
    const response = await api.get('/sms-contacts/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
  getAvailableBoothContacts: async () => {
    const { data } = await api.get('/sms-contacts/booth-contacts/available');
    return data;
  },
  syncFromBoothContacts: async (params?: {
    contact_ids?: string[];
    active_only?: boolean;
    update_existing?: boolean;
  }) => {
    const { data } = await api.post('/sms-contacts/sync-from-booth-contacts', params);
    return data;
  },
};

// SMS Contact Groups API
export const smsContactGroupsApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/sms-contact-groups', { params });
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/sms-contact-groups/${id}`);
    return data;
  },
  getStatistics: async () => {
    const { data } = await api.get('/sms-contact-groups/statistics');
    return data;
  },
  create: async (groupData: any) => {
    const { data } = await api.post('/sms-contact-groups', groupData);
    return data;
  },
  update: async (id: string, groupData: any) => {
    const { data } = await api.put(`/sms-contact-groups/${id}`, groupData);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/sms-contact-groups/${id}`);
    return data;
  },
};

// SMS Campaigns API
export const smsCampaignsApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/sms-campaigns', { params });
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/sms-campaigns/${id}`);
    return data;
  },
  getStatistics: async () => {
    const { data } = await api.get('/sms-campaigns/statistics');
    return data;
  },
  create: async (campaignData: any) => {
    const { data } = await api.post('/sms-campaigns', campaignData);
    return data;
  },
  execute: async (id: string) => {
    const { data } = await api.post(`/sms-campaigns/${id}/execute`);
    return data;
  },
  cancel: async (id: string) => {
    const { data } = await api.post(`/sms-campaigns/${id}/cancel`);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/sms-campaigns/${id}`);
    return data;
  },
};

// SMS Rules API
export const smsRulesApi = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/sms-rules', { params });
    return data;
  },
  getOne: async (id: string) => {
    const { data } = await api.get(`/sms-rules/${id}`);
    return data;
  },
  getStatistics: async () => {
    const { data } = await api.get('/sms-rules/statistics');
    return data;
  },
  create: async (ruleData: any) => {
    const { data } = await api.post('/sms-rules', ruleData);
    return data;
  },
  update: async (id: string, ruleData: any) => {
    const { data } = await api.put(`/sms-rules/${id}`, ruleData);
    return data;
  },
  activate: async (id: string) => {
    const { data } = await api.post(`/sms-rules/${id}/activate`);
    return data;
  },
  pause: async (id: string) => {
    const { data } = await api.post(`/sms-rules/${id}/pause`);
    return data;
  },
  archive: async (id: string) => {
    const { data } = await api.post(`/sms-rules/${id}/archive`);
    return data;
  },
  execute: async (id: string) => {
    const { data } = await api.post(`/sms-rules/${id}/execute`);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await api.delete(`/sms-rules/${id}`);
    return data;
  },
};

// App Settings API
export const appSettingsApi = {
  getAll: async (category?: string) => {
    const { data } = await api.get('/app-settings', {
      params: category ? { category } : undefined
    });
    return data;
  },
  getByKey: async (key: string) => {
    const { data } = await api.get(`/app-settings/${key}`);
    return data;
  },
  getBoothBaseUrl: async () => {
    const { data } = await api.get('/app-settings/booth/base-url');
    return data;
  },
  update: async (key: string, settingData: { setting_value: any; description?: string }) => {
    const { data } = await api.put(`/app-settings/${key}`, settingData);
    return data;
  },
};

// Booth URL API
export const boothUrlApi = {
  getBoothUrl: async (boothId: string) => {
    const { data } = await api.get(`/booths/${boothId}/booth-url`);
    return data;
  },
};

// Uploads API
export const uploadsApi = {
  verifyUploads: async (uploadIds: string[], isValid: boolean, remarks?: string) => {
    const { data } = await api.post('/upload/verify', {
      upload_ids: uploadIds,
      is_valid: isValid,
      remarks,
    });
    return data;
  },
  deleteUploads: async (uploadIds: string[]) => {
    const { data } = await api.delete('/upload', {
      data: {
        upload_ids: uploadIds,
      },
    });
    return data;
  },
};

// User Management API
export const usersApi = {
  invite: async (userData: { email: string; name: string; role: string }) => {
    const { data } = await api.post('/auth/invite', userData);
    return data;
  },
  validateInvitation: async (token: string) => {
    const { data } = await api.post('/auth/validate-invitation', { token });
    return data;
  },
  acceptInvitation: async (token: string, password: string) => {
    const { data } = await api.post('/auth/accept-invitation', { token, password });
    return data;
  },
  resendInvitation: async (userId: string) => {
    const { data } = await api.post('/auth/invitations/resend', { userId });
    return data;
  },
  cancelInvitation: async (userId: string) => {
    const { data } = await api.post('/auth/invitations/cancel', { userId });
    return data;
  },
  getPendingInvitations: async () => {
    const { data } = await api.post('/auth/invitations/pending');
    return data;
  },
  getAllUsers: async () => {
    const { data } = await api.post('/auth/users/all');
    return data;
  },
  changePassword: async (currentPassword: string, newPassword: string) => {
    const { data } = await api.post('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return data;
  },
  deleteUser: async (userId: string) => {
    const { data } = await api.delete(`/auth/users/${userId}`);
    return data;
  },
};

// Password Reset API
export const passwordResetApi = {
  requestReset: async (email: string) => {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data;
  },
  resetPassword: async (token: string, newPassword: string) => {
    const { data } = await api.post('/auth/reset-password', { token, newPassword });
    return data;
  },
};

// Email Verification API
export const emailVerificationApi = {
  verifyEmail: async (token: string) => {
    const { data } = await api.post('/auth/verify-email', { token });
    return data;
  },
  resendVerification: async (email: string) => {
    const { data } = await api.post('/auth/resend-verification', { email });
    return data;
  },
};
