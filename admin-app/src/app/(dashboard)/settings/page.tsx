'use client';
// Settings page
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Settings,
  Bell,
  Lock,
  MessageSquare,
  Calendar,
  Save,
  AlertCircle,
  CheckCircle2,
  Smartphone,
  Mail,
  Clock,
  Link as LinkIcon,
  MapPin,
  Plus,
  X,
  Loader2,
  UserCog,
  Edit,
  Trash2,
  Globe
} from 'lucide-react';
import { getUser } from '@/lib/auth';
import { appSettingsApi, rolesApi, languagesApi } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SmsApiSettings } from './sms-api-settings';

export default function SettingsPage() {
  const user = getUser();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Booth Base URL state
  const [boothBaseUrl, setBoothBaseUrl] = useState('');

  // Fetch booth base URL from API
  const { data: boothBaseUrlData, isLoading: loadingBoothBaseUrl } = useQuery({
    queryKey: ['booth-base-url'],
    queryFn: () => appSettingsApi.getByKey('booth_base_url'),
  });

  // Update booth base URL when data is fetched
  useEffect(() => {
    if (boothBaseUrlData?.setting_value) {
      setBoothBaseUrl(boothBaseUrlData.setting_value);
    }
  }, [boothBaseUrlData]);

  // Mutation to update booth base URL
  const updateBoothBaseUrlMutation = useMutation({
    mutationFn: (url: string) => appSettingsApi.update('booth_base_url', {
      setting_value: url,
      description: 'Base URL for generating booth links'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth-base-url'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  // States management
  const [states, setStates] = useState<string[]>([]);
  const [newState, setNewState] = useState('');
  const [addingState, setAddingState] = useState(false);

  // Fetch states from API
  const { data: statesData, isLoading: loadingStates } = useQuery({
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

  // Mutation to update states
  const updateStatesMutation = useMutation({
    mutationFn: (statesList: string[]) => appSettingsApi.update('states', {
      setting_value: JSON.stringify(statesList),
      description: 'List of states for Assembly Constituencies'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['states'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const handleAddState = () => {
    const trimmedState = newState.trim();
    if (trimmedState && !states.includes(trimmedState)) {
      const newStates = [...states, trimmedState];
      setStates(newStates);
      updateStatesMutation.mutate(newStates);
      setNewState('');
      setAddingState(false);
    }
  };

  const handleRemoveState = (stateToRemove: string) => {
    const newStates = states.filter(s => s !== stateToRemove);
    setStates(newStates);
    updateStatesMutation.mutate(newStates);
  };

  // General Settings
  const [generalSettings, setGeneralSettings] = useState({
    appName: 'Form 17C Admin',
    organizationName: 'Election Commission',
    supportEmail: 'support@form17c.com',
    timezone: 'Asia/Kolkata',
  });

  // Election Settings
  const [electionSettings, setElectionSettings] = useState({
    defaultStartTime: '07:00',
    defaultEndTime: '18:00',
    autoRemindersEnabled: true,
    reminderInterval: 60,
  });

  // SMS Settings
  const [smsSettings, setSmsSettings] = useState({
    provider: 'AWS SNS',
    senderName: 'FORM17C',
    dailyLimit: 10000,
    enableAutoSMS: true,
  });

  // Notification Settings
  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    smsNotifications: true,
    urgentAlerts: true,
    dailyDigest: true,
    digestTime: '09:00',
  });

  // Roles Management
  interface Role {
    id: string;
    role_key: string;
    role_name: string;
    description: string;
    active: boolean;
  }

  const [isAddingRole, setIsAddingRole] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleFormData, setRoleFormData] = useState({
    role_key: '',
    role_name: '',
    description: '',
    active: true,
  });

  // Fetch roles
  const { data: roles, isLoading: loadingRoles } = useQuery<Role[]>({
    queryKey: ['roles'],
    queryFn: rolesApi.getAll,
  });

  // Create role mutation
  const createRoleMutation = useMutation({
    mutationFn: rolesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setIsAddingRole(false);
      resetRoleForm();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  // Update role mutation
  const updateRoleMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      rolesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setEditingRoleId(null);
      resetRoleForm();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  // Delete role mutation
  const deleteRoleMutation = useMutation({
    mutationFn: rolesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const resetRoleForm = () => {
    setRoleFormData({
      role_key: '',
      role_name: '',
      description: '',
      active: true,
    });
  };

  const handleAddRole = () => {
    setIsAddingRole(true);
    setEditingRoleId(null);
    resetRoleForm();
  };

  const handleEditRole = (role: Role) => {
    setEditingRoleId(role.id);
    setIsAddingRole(false);
    setRoleFormData({
      role_key: role.role_key,
      role_name: role.role_name,
      description: role.description,
      active: role.active,
    });
  };

  const handleCancelRole = () => {
    setIsAddingRole(false);
    setEditingRoleId(null);
    resetRoleForm();
  };

  const handleSubmitRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRoleId) {
      updateRoleMutation.mutate({ id: editingRoleId, data: roleFormData });
    } else {
      createRoleMutation.mutate(roleFormData);
    }
  };

  const handleDeleteRole = (id: string) => {
    if (confirm('Are you sure you want to delete this role?')) {
      deleteRoleMutation.mutate(id);
    }
  };

  // Languages Management
  interface Language {
    id: string;
    language_code: string;
    language_name: string;
    native_name: string | null;
    active: boolean;
    sort_order: number;
  }

  const [isAddingLanguage, setIsAddingLanguage] = useState(false);
  const [editingLanguageId, setEditingLanguageId] = useState<string | null>(null);
  const [languageFormData, setLanguageFormData] = useState({
    language_code: '',
    language_name: '',
    native_name: '',
    active: true,
    sort_order: 0,
  });

  // Fetch languages
  const { data: languages, isLoading: loadingLanguages } = useQuery<Language[]>({
    queryKey: ['languages'],
    queryFn: languagesApi.getAll,
  });

  // Create language mutation
  const createLanguageMutation = useMutation({
    mutationFn: languagesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['languages'] });
      setIsAddingLanguage(false);
      resetLanguageForm();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  // Update language mutation
  const updateLanguageMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      languagesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['languages'] });
      setEditingLanguageId(null);
      resetLanguageForm();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  // Delete language mutation
  const deleteLanguageMutation = useMutation({
    mutationFn: languagesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['languages'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  // Seed default languages mutation
  const seedLanguagesMutation = useMutation({
    mutationFn: languagesApi.seedDefault,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['languages'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const resetLanguageForm = () => {
    setLanguageFormData({
      language_code: '',
      language_name: '',
      native_name: '',
      active: true,
      sort_order: 0,
    });
  };

  const handleAddLanguage = () => {
    setIsAddingLanguage(true);
    setEditingLanguageId(null);
    resetLanguageForm();
  };

  const handleEditLanguage = (language: Language) => {
    setEditingLanguageId(language.id);
    setIsAddingLanguage(false);
    setLanguageFormData({
      language_code: language.language_code,
      language_name: language.language_name,
      native_name: language.native_name || '',
      active: language.active,
      sort_order: language.sort_order,
    });
  };

  const handleCancelLanguage = () => {
    setIsAddingLanguage(false);
    setEditingLanguageId(null);
    resetLanguageForm();
  };

  const handleSubmitLanguage = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingLanguageId) {
      updateLanguageMutation.mutate({ id: editingLanguageId, data: languageFormData });
    } else {
      createLanguageMutation.mutate(languageFormData);
    }
  };

  const handleDeleteLanguage = (id: string) => {
    if (confirm('Are you sure you want to delete this language?')) {
      deleteLanguageMutation.mutate(id);
    }
  };

  const handleSeedDefaultLanguages = () => {
    if (confirm('This will seed default Indian languages. Continue?')) {
      seedLanguagesMutation.mutate();
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Save booth base URL
      await updateBoothBaseUrlMutation.mutateAsync(boothBaseUrl);

      // TODO: Save other settings
      // Simulate API call for other settings
      await new Promise(resolve => setTimeout(resolve, 500));

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      console.error('Error saving settings:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">
            Manage your application settings and preferences
          </p>
        </div>
        {saved && (
          <Badge className="bg-green-600">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Settings saved successfully
          </Badge>
        )}
      </div>

      {/* User Info Card */}
      <Card className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950 dark:to-purple-950 border-blue-200">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <span className="text-white text-2xl font-bold">
                {user?.name?.charAt(0).toUpperCase() || 'A'}
              </span>
            </div>
            <div>
              <CardTitle>{user?.name || 'Administrator'}</CardTitle>
              <CardDescription className="mt-1">
                <Badge variant="secondary" className="capitalize">{user?.role || 'Administrator'}</Badge>
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Settings Tabs */}
      <Tabs defaultValue="general" className="space-y-6">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="general">
            <Settings className="h-4 w-4 mr-2" />
            General
          </TabsTrigger>
          <TabsTrigger value="election">
            <Calendar className="h-4 w-4 mr-2" />
            Election
          </TabsTrigger>
          <TabsTrigger value="sms-api">
            <MessageSquare className="h-4 w-4 mr-2" />
            SMS & API
          </TabsTrigger>
          <TabsTrigger value="roles">
            <UserCog className="h-4 w-4 mr-2" />
            Contact Roles
          </TabsTrigger>
          <TabsTrigger value="languages">
            <Globe className="h-4 w-4 mr-2" />
            Languages
          </TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LinkIcon className="h-5 w-5" />
                Booth URL Configuration
              </CardTitle>
              <CardDescription>
                Configure the base URL for generating dynamic booth links
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="boothBaseUrl">
                  Booth Base URL
                </Label>
                <Input
                  id="boothBaseUrl"
                  type="url"
                  placeholder="https://example.com"
                  value={boothBaseUrl}
                  onChange={(e) => setBoothBaseUrl(e.target.value)}
                  disabled={loadingBoothBaseUrl}
                />
                <p className="text-xs text-muted-foreground">
                  Base URL used to generate booth links. Format: {boothBaseUrl || 'https://example.com'}/&#123;booth_id&#125;
                </p>
              </div>
              <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 rounded-lg">
                <div className="flex gap-3">
                  <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-blue-900 dark:text-blue-100">URL Format Information</p>
                    <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                      Each booth will have a unique URL following the pattern: <code className="bg-white px-1 py-0.5 rounded">&#123;baseUrl&#125;/&#123;uniqueBoothId&#125;</code>
                    </p>
                    <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                      Example: If base URL is &quot;https://example.com&quot; and booth UID is &quot;002-002&quot;, the generated URL will be: <code className="bg-white px-1 py-0.5 rounded">https://example.com/002-002</code>
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                States Management
              </CardTitle>
              <CardDescription>
                Configure states for Assembly Constituencies
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingStates ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {states.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No states configured. Add states to use them in Assembly Constituencies.</p>
                    ) : (
                      states.map((state) => (
                        <Badge key={state} variant="secondary" className="px-3 py-1.5 text-sm">
                          {state}
                          <button
                            onClick={() => handleRemoveState(state)}
                            className="ml-2 hover:text-red-600"
                            title="Remove state"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))
                    )}
                  </div>

                  {addingState ? (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter state name (e.g., Bihar)"
                        value={newState}
                        onChange={(e) => setNewState(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleAddState()}
                        autoFocus
                      />
                      <Button onClick={handleAddState} size="sm">
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                      <Button
                        onClick={() => {
                          setAddingState(false);
                          setNewState('');
                        }}
                        variant="outline"
                        size="sm"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      onClick={() => setAddingState(true)}
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add State
                    </Button>
                  )}

                  <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 rounded-lg">
                    <div className="flex gap-3">
                      <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-blue-900 dark:text-blue-100">State Configuration</p>
                        <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                          States configured here will appear in the dropdown when creating or editing Assembly Constituencies (ACs).
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Election Settings */}
        <TabsContent value="election" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Default Election Settings</CardTitle>
              <CardDescription>
                Configure default values for new assembly constituencies
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="startTime">
                    <Clock className="h-4 w-4 inline mr-2" />
                    Default Start Time (IST)
                  </Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={electionSettings.defaultStartTime}
                    onChange={(e) => setElectionSettings({ ...electionSettings, defaultStartTime: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">
                    <Clock className="h-4 w-4 inline mr-2" />
                    Default End Time (IST)
                  </Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={electionSettings.defaultEndTime}
                    onChange={(e) => setElectionSettings({ ...electionSettings, defaultEndTime: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SMS & API Settings */}
        <TabsContent value="sms-api" className="space-y-4">
          <SmsApiSettings />
        </TabsContent>

        {/* Contact Roles Settings */}
        <TabsContent value="roles" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Contact Roles Management</CardTitle>
                  <CardDescription>
                    Configure roles for contacts in the system
                  </CardDescription>
                </div>
                <Button
                  onClick={handleAddRole}
                  disabled={isAddingRole || editingRoleId !== null}
                  variant="default"
                  size="sm"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Role
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add/Edit Form */}
              {(isAddingRole || editingRoleId) && (
                <div className="bg-gray-50 rounded-lg border p-4 mb-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-4">
                    {editingRoleId ? 'Edit Role' : 'Add New Role'}
                  </h3>
                  <form onSubmit={handleSubmitRole} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="role_key">Role Key *</Label>
                        <Input
                          id="role_key"
                          type="text"
                          value={roleFormData.role_key}
                          onChange={(e) =>
                            setRoleFormData({ ...roleFormData, role_key: e.target.value })
                          }
                          placeholder="e.g., worker, supervisor"
                          required
                          disabled={!!editingRoleId}
                        />
                        <p className="text-xs text-muted-foreground">
                          Unique identifier (cannot be changed after creation)
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="role_name">Role Name *</Label>
                        <Input
                          id="role_name"
                          type="text"
                          value={roleFormData.role_name}
                          onChange={(e) =>
                            setRoleFormData({ ...roleFormData, role_name: e.target.value })
                          }
                          placeholder="e.g., Worker, Supervisor"
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role_description">Description</Label>
                      <textarea
                        id="role_description"
                        value={roleFormData.description}
                        onChange={(e) =>
                          setRoleFormData({ ...roleFormData, description: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                        placeholder="Brief description of the role"
                        rows={3}
                      />
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="role_active"
                        checked={roleFormData.active}
                        onChange={(e) =>
                          setRoleFormData({ ...roleFormData, active: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-gray-300"
                      />
                      <Label htmlFor="role_active" className="font-normal">
                        Active (available for selection)
                      </Label>
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t">
                      <Button
                        type="button"
                        onClick={handleCancelRole}
                        variant="outline"
                        size="sm"
                      >
                        <X className="h-4 w-4 mr-2" />
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createRoleMutation.isPending || updateRoleMutation.isPending}
                        size="sm"
                      >
                        <Save className="h-4 w-4 mr-2" />
                        {editingRoleId ? 'Update' : 'Create'}
                      </Button>
                    </div>
                  </form>
                </div>
              )}

              {/* Roles List */}
              {loadingRoles ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
                </div>
              ) : (
                <div className="border rounded-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Role Key
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Role Name
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Description
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {roles?.map((role) => (
                        <tr key={role.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-mono text-gray-900">
                            {role.role_key}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                            {role.role_name}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-500">
                            {role.description || '-'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <Badge variant={role.active ? 'default' : 'secondary'}>
                              {role.active ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                            <Button
                              onClick={() => handleEditRole(role)}
                              disabled={isAddingRole || editingRoleId !== null}
                              variant="ghost"
                              size="sm"
                              className="mr-2"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              onClick={() => handleDeleteRole(role.id)}
                              disabled={deleteRoleMutation.isPending || isAddingRole || editingRoleId !== null}
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-900"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {roles?.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      No roles found. Click "Add Role" to create one.
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Languages Settings */}
        <TabsContent value="languages" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Languages Management</CardTitle>
                  <CardDescription>
                    Configure available languages for contacts
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleSeedDefaultLanguages}
                    disabled={seedLanguagesMutation.isPending}
                    variant="outline"
                    size="sm"
                  >
                    {seedLanguagesMutation.isPending ? 'Seeding...' : 'Seed Default'}
                  </Button>
                  <Button
                    onClick={handleAddLanguage}
                    disabled={isAddingLanguage || editingLanguageId !== null}
                    variant="default"
                    size="sm"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Language
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add/Edit Form */}
              {(isAddingLanguage || editingLanguageId) && (
                <div className="bg-gray-50 rounded-lg border p-4 mb-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-4">
                    {editingLanguageId ? 'Edit Language' : 'Add New Language'}
                  </h3>
                  <form onSubmit={handleSubmitLanguage} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="language_code">Language Code *</Label>
                        <Input
                          id="language_code"
                          type="text"
                          value={languageFormData.language_code}
                          onChange={(e) =>
                            setLanguageFormData({ ...languageFormData, language_code: e.target.value })
                          }
                          placeholder="e.g., en, hi, mr"
                          required
                          disabled={!!editingLanguageId}
                          maxLength={5}
                        />
                        <p className="text-xs text-muted-foreground">
                          ISO 639-1 code (cannot be changed after creation)
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="language_name">Language Name *</Label>
                        <Input
                          id="language_name"
                          type="text"
                          value={languageFormData.language_name}
                          onChange={(e) =>
                            setLanguageFormData({ ...languageFormData, language_name: e.target.value })
                          }
                          placeholder="e.g., English, Hindi"
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="native_name">Native Name</Label>
                      <Input
                        id="native_name"
                        type="text"
                        value={languageFormData.native_name}
                        onChange={(e) =>
                          setLanguageFormData({ ...languageFormData, native_name: e.target.value })
                        }
                        placeholder="e.g., हिन्दी, मराठी"
                      />
                      <p className="text-xs text-muted-foreground">
                        Language name in native script
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="sort_order">Sort Order</Label>
                        <Input
                          id="sort_order"
                          type="number"
                          value={languageFormData.sort_order}
                          onChange={(e) =>
                            setLanguageFormData({ ...languageFormData, sort_order: parseInt(e.target.value) || 0 })
                          }
                          min="0"
                        />
                        <p className="text-xs text-muted-foreground">
                          Display order (lower numbers first)
                        </p>
                      </div>
                      <div className="flex items-center pt-8 space-x-2">
                        <input
                          type="checkbox"
                          id="language_active"
                          checked={languageFormData.active}
                          onChange={(e) =>
                            setLanguageFormData({ ...languageFormData, active: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-gray-300"
                        />
                        <Label htmlFor="language_active" className="font-normal">
                          Active (shown in dropdown)
                        </Label>
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t">
                      <Button
                        type="button"
                        onClick={handleCancelLanguage}
                        variant="outline"
                        size="sm"
                      >
                        <X className="h-4 w-4 mr-2" />
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createLanguageMutation.isPending || updateLanguageMutation.isPending}
                        size="sm"
                      >
                        <Save className="h-4 w-4 mr-2" />
                        {createLanguageMutation.isPending || updateLanguageMutation.isPending
                          ? 'Saving...'
                          : editingLanguageId
                          ? 'Update'
                          : 'Create'}
                      </Button>
                    </div>
                  </form>
                </div>
              )}

              {/* Languages List */}
              {loadingLanguages ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
                </div>
              ) : !languages || languages.length === 0 ? (
                <div className="text-center py-12 border rounded-lg">
                  <p className="text-gray-500 mb-4">No languages configured</p>
                  <Button
                    onClick={handleSeedDefaultLanguages}
                    variant="link"
                  >
                    Click here to seed default languages
                  </Button>
                </div>
              ) : (
                <div className="border rounded-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Code
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Language Name
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Native Name
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Sort Order
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {languages.map((language) => (
                        <tr key={language.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                            {language.language_code}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                            {language.language_name}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                            {language.native_name || '-'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                            {language.sort_order}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <Badge variant={language.active ? 'default' : 'secondary'}>
                              {language.active ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                            <Button
                              onClick={() => handleEditLanguage(language)}
                              disabled={isAddingLanguage || editingLanguageId !== null}
                              variant="ghost"
                              size="sm"
                              className="mr-2"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              onClick={() => handleDeleteLanguage(language.id)}
                              disabled={deleteLanguageMutation.isPending || isAddingLanguage || editingLanguageId !== null}
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-900"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} size="lg">
          {saving ? (
            <>Saving...</>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save All Settings
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
