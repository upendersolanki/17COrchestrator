'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { contactsApi, acsApi, boothsApi, rolesApi, languagesApi } from '@/lib/api';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import type { AC, Booth } from '@shared/types/database.types';

export default function CreateContactPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selectedAC, setSelectedAC] = useState('');
  const [selectedBooth, setSelectedBooth] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    role: 'worker',
    contact_name: '',
    phone_e164: '',
    language: 'en',
    priority: 1,
    escalation_l1_name: '',
    escalation_l1_role: '',
    escalation_l1_phone: '',
    escalation_l2_name: '',
    escalation_l2_role: '',
    escalation_l2_phone: '',
  });

  // Fetch ACs
  const { data: acs } = useQuery({
    queryKey: ['acs'],
    queryFn: acsApi.getAll,
  });

  // Fetch Roles
  const { data: roles, isLoading: rolesLoading, error: rolesError } = useQuery({
    queryKey: ['roles'],
    queryFn: rolesApi.getAllActive,
  });

  // Fetch Languages
  const { data: languages, isLoading: languagesLoading } = useQuery({
    queryKey: ['languages'],
    queryFn: languagesApi.getAllActive,
  });

  // Fetch Booths for selected AC
  const { data: boothsData } = useQuery({
    queryKey: ['booths', selectedAC],
    queryFn: () => boothsApi.getAll({ ac_id: selectedAC, limit: 1000 }),
    enabled: !!selectedAC,
    select: (data) => data.data, // Extract the data array from paginated response
  });

  // Create contact mutation
  const createMutation = useMutation({
    mutationFn: (data: any) => {
      console.log('Creating contact with data:', data);
      return contactsApi.create(data);
    },
    onSuccess: (response) => {
      console.log('Contact created successfully:', response);
      // Invalidate contacts query to refresh the list
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      alert('Contact created successfully!');
      router.push('/contacts');
    },
    onError: (error: any) => {
      console.error('Error creating contact:', error);
      console.error('Error response:', error.response?.data);
    },
  });

  // Helper function to validate and format phone number
  const validateAndFormatPhone = (phone: string, fieldName: string): string => {
    if (!phone) return '';

    const trimmed = phone.trim();
    if (!trimmed) return '';

    // Remove +91 prefix if present to check digit count
    const digitsOnly = trimmed.replace(/^\+91/, '').replace(/\D/g, '');

    // Validate 10 digits
    if (digitsOnly.length !== 10) {
      throw new Error(`Enter a 10 digit valid ${fieldName}`);
    }

    // Return with +91 prefix
    return `+91${digitsOnly}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedBooth) {
      alert('Please select a booth');
      return;
    }

    try {
      // Validate and format primary phone
      const phone = validateAndFormatPhone(formData.phone_e164, 'Phone number');

      // Validate and format escalation phones (only if provided)
      const escalation_l1_phone = formData.escalation_l1_phone
        ? validateAndFormatPhone(formData.escalation_l1_phone, 'L1 Escalation phone')
        : undefined;

      const escalation_l2_phone = formData.escalation_l2_phone
        ? validateAndFormatPhone(formData.escalation_l2_phone, 'L2 Escalation phone')
        : undefined;

      createMutation.mutate({
        booth_id: selectedBooth,
        role: formData.role,
        contact_name: formData.contact_name,
        phone_e164: phone,
        priority: formData.priority,
        language: formData.language,
        escalation_l1_name: formData.escalation_l1_name.trim() || undefined,
        escalation_l1_role: formData.escalation_l1_role || undefined,
        escalation_l1_phone,
        escalation_l2_name: formData.escalation_l2_name.trim() || undefined,
        escalation_l2_role: formData.escalation_l2_role || undefined,
        escalation_l2_phone,
      });
    } catch (error: any) {
      alert(error.message || 'Invalid phone number format');
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              Back
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Add New Contact</h1>
              <p className="text-sm text-gray-500 mt-1">
                Create a new contact for a polling booth
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto">
          <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
            {/* Assembly Constituency */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Assembly Constituency *
              </label>
              <select
                value={selectedAC}
                onChange={(e) => {
                  setSelectedAC(e.target.value);
                  setSelectedBooth(''); // Reset booth when AC changes
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Select AC</option>
                {acs?.map((ac: AC) => (
                  <option key={ac.id} value={ac.id}>
                    AC {ac.ac_number} - {ac.ac_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Polling Booth */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Polling Booth *
              </label>
              <select
                value={selectedBooth}
                onChange={(e) => setSelectedBooth(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={!selectedAC}
                required
              >
                <option value="">Select Booth</option>
                {boothsData?.map((booth: Booth) => (
                  <option key={booth.id} value={booth.id}>
                    {booth.booth_number} - {booth.booth_name}
                  </option>
                ))}
              </select>
              {!selectedAC && (
                <p className="text-xs text-gray-500 mt-1">
                  Please select an AC first
                </p>
              )}
            </div>

            {/* Role */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Role *
              </label>
              <select
                value={formData.role}
                onChange={(e) =>
                  setFormData({ ...formData, role: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
                disabled={rolesLoading}
              >
                {rolesLoading && <option value="">Loading roles...</option>}
                {!rolesLoading && !roles?.length && <option value="">No roles available</option>}
                {roles?.map((role: any) => (
                  <option key={role.id} value={role.role_key}>
                    {role.role_name}
                  </option>
                ))}
              </select>
              {rolesError && (
                <p className="text-xs text-red-600 mt-1">
                  Error loading roles. Please refresh the page.
                </p>
              )}
            </div>

            {/* Contact Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Contact Name *
              </label>
              <input
                type="text"
                value={formData.contact_name}
                onChange={(e) =>
                  setFormData({ ...formData, contact_name: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter contact name"
                required
              />
            </div>

            {/* Phone Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Phone Number *
              </label>
              <div className="flex">
                <span className="inline-flex items-center px-3 border border-r-0 border-gray-300 bg-gray-50 text-gray-500 rounded-l-lg">
                  +91
                </span>
                <input
                  type="tel"
                  value={formData.phone_e164}
                  onChange={(e) =>
                    setFormData({ ...formData, phone_e164: e.target.value })
                  }
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-r-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="9876543210 (10 digits)"
                  maxLength={10}
                  required
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Enter 10-digit mobile number without +91
              </p>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Priority
              </label>
              <input
                type="number"
                min="1"
                value={formData.priority}
                onChange={(e) =>
                  setFormData({ ...formData, priority: parseInt(e.target.value) || 1 })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="1"
              />
              <p className="text-xs text-gray-500 mt-1">
                Lower number = higher priority (default: 1)
              </p>
            </div>

            {/* Language */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Preferred Language *
              </label>
              <select
                value={formData.language}
                onChange={(e) =>
                  setFormData({ ...formData, language: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
                disabled={languagesLoading}
              >
                {languagesLoading && <option value="">Loading languages...</option>}
                {!languagesLoading && !languages?.length && <option value="">No languages available</option>}
                {languages?.map((language: any) => (
                  <option key={language.id} value={language.language_code}>
                    {language.language_name} {language.native_name && `(${language.native_name})`}
                  </option>
                ))}
              </select>
            </div>

            {/* L1 Escalation Section */}
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">
                L1 Escalation Contact (Optional)
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    L1 Name
                  </label>
                  <input
                    type="text"
                    value={formData.escalation_l1_name}
                    onChange={(e) =>
                      setFormData({ ...formData, escalation_l1_name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter L1 escalation contact name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    L1 Role
                  </label>
                  <select
                    value={formData.escalation_l1_role}
                    onChange={(e) =>
                      setFormData({ ...formData, escalation_l1_role: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={rolesLoading}
                  >
                    <option value="">Select Role</option>
                    {roles?.map((role: any) => (
                      <option key={role.id} value={role.role_key}>
                        {role.role_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    L1 Phone
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-gray-300 bg-gray-50 text-gray-500 rounded-l-lg">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={formData.escalation_l1_phone}
                      onChange={(e) =>
                        setFormData({ ...formData, escalation_l1_phone: e.target.value })
                      }
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-r-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="9876543210 (10 digits)"
                      maxLength={10}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* L2 Escalation Section */}
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">
                L2 Escalation Contact (Optional)
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    L2 Name
                  </label>
                  <input
                    type="text"
                    value={formData.escalation_l2_name}
                    onChange={(e) =>
                      setFormData({ ...formData, escalation_l2_name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter L2 escalation contact name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    L2 Role
                  </label>
                  <select
                    value={formData.escalation_l2_role}
                    onChange={(e) =>
                      setFormData({ ...formData, escalation_l2_role: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={rolesLoading}
                  >
                    <option value="">Select Role</option>
                    {roles?.map((role: any) => (
                      <option key={role.id} value={role.role_key}>
                        {role.role_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    L2 Phone
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-gray-300 bg-gray-50 text-gray-500 rounded-l-lg">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={formData.escalation_l2_phone}
                      onChange={(e) =>
                        setFormData({ ...formData, escalation_l2_phone: e.target.value })
                      }
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-r-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="9876543210 (10 digits)"
                      maxLength={10}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {createMutation.isError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                <p className="text-sm font-semibold mb-1">
                  Error creating contact:
                </p>
                <p className="text-sm">
                  {(createMutation.error as any)?.response?.data?.message ||
                    (createMutation.error as any)?.message ||
                    'An unknown error occurred. Please check the console for details.'}
                </p>
              </div>
            )}

            {/* Submit Button */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                type="button"
                onClick={() => router.back()}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                disabled={createMutation.isPending}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Create Contact
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
