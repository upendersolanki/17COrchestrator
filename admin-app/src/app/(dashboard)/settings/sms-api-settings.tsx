'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Save, Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { appSettingsApi } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function SmsApiSettings() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showEntityId, setShowEntityId] = useState(false);
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  // State for all settings
  const [smsProvider, setSmsProvider] = useState('fast2sms');
  const [fast2smsApiKey, setFast2smsApiKey] = useState('');
  const [fast2smsSenderId, setFast2smsSenderId] = useState('');
  const [fast2smsEntityId, setFast2smsEntityId] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');

  // Fetch SMS provider
  const { data: smsProviderData } = useQuery({
    queryKey: ['app-settings', 'sms_provider'],
    queryFn: () => appSettingsApi.getByKey('sms_provider'),
  });

  // Fetch Fast2SMS API key
  const { data: fast2smsApiKeyData } = useQuery({
    queryKey: ['app-settings', 'fast2sms_api_key'],
    queryFn: () => appSettingsApi.getByKey('fast2sms_api_key'),
  });

  // Fetch Fast2SMS Sender ID
  const { data: fast2smsSenderIdData } = useQuery({
    queryKey: ['app-settings', 'fast2sms_sender_id'],
    queryFn: () => appSettingsApi.getByKey('fast2sms_sender_id'),
  });

  // Fetch Fast2SMS Entity ID
  const { data: fast2smsEntityIdData } = useQuery({
    queryKey: ['app-settings', 'fast2sms_entity_id'],
    queryFn: () => appSettingsApi.getByKey('fast2sms_entity_id'),
  });

  // Fetch Gemini API key
  const { data: geminiApiKeyData } = useQuery({
    queryKey: ['app-settings', 'gemini_api_key'],
    queryFn: () => appSettingsApi.getByKey('gemini_api_key'),
  });

  // Update state when data is fetched
  useEffect(() => {
    if (smsProviderData?.setting_value) setSmsProvider(smsProviderData.setting_value);
    if (fast2smsApiKeyData?.setting_value) setFast2smsApiKey(fast2smsApiKeyData.setting_value);
    if (fast2smsSenderIdData?.setting_value) setFast2smsSenderId(fast2smsSenderIdData.setting_value);
    if (fast2smsEntityIdData?.setting_value) setFast2smsEntityId(fast2smsEntityIdData.setting_value);
    if (geminiApiKeyData?.setting_value) setGeminiApiKey(geminiApiKeyData.setting_value);
  }, [smsProviderData, fast2smsApiKeyData, fast2smsSenderIdData, fast2smsEntityIdData, geminiApiKeyData]);

  // Update mutation
  const updateSettingMutation = useMutation({
    mutationFn: async ({ key, value, description }: { key: string; value: string; description: string }) => {
      return appSettingsApi.update(key, {
        setting_value: value,
        description,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['app-settings'] });
    },
  });

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await Promise.all([
        updateSettingMutation.mutateAsync({
          key: 'sms_provider',
          value: smsProvider,
          description: 'SMS provider to use (twilio, gupshup, msg91, fast2sms)',
        }),
        updateSettingMutation.mutateAsync({
          key: 'fast2sms_api_key',
          value: fast2smsApiKey,
          description: 'Fast2SMS API Key for sending SMS',
        }),
        updateSettingMutation.mutateAsync({
          key: 'fast2sms_sender_id',
          value: fast2smsSenderId,
          description: 'Fast2SMS DLT-approved Sender ID',
        }),
        updateSettingMutation.mutateAsync({
          key: 'fast2sms_entity_id',
          value: fast2smsEntityId,
          description: 'Fast2SMS DLT Principal Entity ID',
        }),
        updateSettingMutation.mutateAsync({
          key: 'gemini_api_key',
          value: geminiApiKey,
          description: 'Google Gemini API key for AI image validation',
        }),
      ]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* SMS Provider Settings */}
      <Card>
        <CardHeader>
          <CardTitle>SMS Provider Configuration</CardTitle>
          <CardDescription>
            Configure your SMS provider and API credentials
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="sms_provider">SMS Provider</Label>
            <Select value={smsProvider} onValueChange={setSmsProvider}>
              <SelectTrigger>
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fast2sms">Fast2SMS</SelectItem>
                <SelectItem value="twilio">Twilio</SelectItem>
                <SelectItem value="gupshup">Gupshup</SelectItem>
                <SelectItem value="msg91">MSG91</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {smsProvider === 'fast2sms' && (
            <>
              <div className="space-y-2">
                <Label htmlFor="fast2sms_api_key">Fast2SMS API Key</Label>
                <div className="relative">
                  <Input
                    id="fast2sms_api_key"
                    type={showApiKey ? 'text' : 'password'}
                    value={fast2smsApiKey}
                    onChange={(e) => setFast2smsApiKey(e.target.value)}
                    placeholder="Enter your Fast2SMS API key"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => setShowApiKey(!showApiKey)}
                  >
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Get your API key from Fast2SMS dashboard
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="fast2sms_sender_id">Sender ID (DLT Approved)</Label>
                <Input
                  id="fast2sms_sender_id"
                  type="text"
                  value={fast2smsSenderId}
                  onChange={(e) => setFast2smsSenderId(e.target.value)}
                  placeholder="e.g., CONGHQ"
                  maxLength={6}
                />
                <p className="text-xs text-muted-foreground">
                  Your DLT-approved 6-character sender ID
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="fast2sms_entity_id">Principal Entity ID</Label>
                <div className="relative">
                  <Input
                    id="fast2sms_entity_id"
                    type={showEntityId ? 'text' : 'password'}
                    value={fast2smsEntityId}
                    onChange={(e) => setFast2smsEntityId(e.target.value)}
                    placeholder="Enter your PE ID (19 digits)"
                    maxLength={19}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => setShowEntityId(!showEntityId)}
                  >
                    {showEntityId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  19-digit DLT Principal Entity ID
                </p>
              </div>
            </>
          )}

          <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 rounded-lg">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  SMS Provider Information
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  Changes to SMS settings take effect immediately without requiring a server restart.
                  Ensure your API credentials are correct to avoid delivery failures.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Settings */}
      <Card>
        <CardHeader>
          <CardTitle>AI Image Validation</CardTitle>
          <CardDescription>
            Configure Google Gemini API for AI-powered image validation
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="gemini_api_key">Google Gemini API Key</Label>
            <div className="relative">
              <Input
                id="gemini_api_key"
                type={showGeminiKey ? 'text' : 'password'}
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="Enter your Gemini API key"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowGeminiKey(!showGeminiKey)}
              >
                {showGeminiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Get your API key from{' '}
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Google AI Studio
              </a>
            </p>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-amber-950 border border-amber-200 rounded-lg">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                  Optional Feature
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                  AI image validation is optional. Leave empty to disable this feature.
                  When enabled, uploaded images will be validated using Google Gemini AI.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSaveAll} disabled={saving} size="lg">
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save SMS & API Settings
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
