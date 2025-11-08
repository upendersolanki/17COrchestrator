'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { boothsApi, acsApi } from '@/lib/api';
import type { AC } from '@shared/types/database.types';
import { ArrowLeft, Loader2, Plus } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function CreateBoothPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    ac_id: '',
    booth_number: '',
    booth_uid: '',
    booth_name: '',
  });

  // Fetch ACs for dropdown
  const { data: acs = [], isLoading: acsLoading } = useQuery<AC[]>({
    queryKey: ['acs'],
    queryFn: acsApi.getAll,
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: any) => boothsApi.create(data),
    onSuccess: () => {
      router.push('/booths');
    },
    onError: (error: any) => {
      alert(error?.response?.data?.message || 'Failed to create booth');
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    console.log('Form submitted with data:', formData);

    // Validation
    if (!formData.ac_id) {
      alert('Please select an Assembly Constituency');
      return;
    }

    if (!formData.booth_number || !formData.booth_name) {
      alert('All fields are required');
      return;
    }

    try {
      console.log('Attempting to create booth...');
      await createMutation.mutateAsync({
        ac_id: formData.ac_id,
        booth_number: parseInt(formData.booth_number),
        booth_name: formData.booth_name,
      });
      console.log('Booth created successfully');
    } catch (error) {
      console.error('Error creating booth:', error);
      alert(`Error: ${error instanceof Error ? error.message : 'Failed to create booth'}`);
    }
  };

  const handleACChange = (acId: string) => {
    setFormData({ ...formData, ac_id: acId });

    // Auto-generate booth_uid when AC is selected
    const selectedAC = acs.find(ac => ac.id === acId);
    if (selectedAC && formData.booth_number) {
      const uid = `${selectedAC.ac_number}-${formData.booth_number}`;
      setFormData(prev => ({ ...prev, booth_uid: uid }));
    }
  };

  const handleBoothNumberChange = (boothNumber: string) => {
    setFormData({ ...formData, booth_number: boothNumber });

    // Auto-generate booth_uid when booth number changes
    const selectedAC = acs.find(ac => ac.id === formData.ac_id);
    if (selectedAC && boothNumber) {
      const uid = `${selectedAC.ac_number}-${boothNumber}`;
      setFormData(prev => ({ ...prev, booth_uid: uid }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/booths">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create Polling Booth</h1>
          <p className="text-muted-foreground mt-1">
            Add a new polling booth to the system
          </p>
        </div>
      </div>

      {/* Form Card */}
      <Card>
        <CardHeader>
          <CardTitle>Booth Information</CardTitle>
          <CardDescription>
            Enter the details for the new polling booth
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* AC Selection */}
            <div className="space-y-2">
              <Label htmlFor="ac_id">
                Assembly Constituency <span className="text-red-500">*</span>
              </Label>
              <select
                id="ac_id"
                value={formData.ac_id}
                onChange={(e) => handleACChange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={acsLoading}
                required
              >
                <option value="">Select AC</option>
                {acs.map((ac) => (
                  <option key={ac.id} value={ac.id}>
                    {ac.ac_number} - {ac.ac_name} ({ac.district})
                  </option>
                ))}
              </select>
            </div>

            {/* Booth Number */}
            <div className="space-y-2">
              <Label htmlFor="booth_number">
                Booth Number <span className="text-red-500">*</span>
              </Label>
              <Input
                id="booth_number"
                type="number"
                value={formData.booth_number}
                onChange={(e) => handleBoothNumberChange(e.target.value)}
                placeholder="Enter booth number"
                required
                min="1"
              />
            </div>

            {/* Booth UID */}
            <div className="space-y-2">
              <Label htmlFor="booth_uid">
                Booth UID <span className="text-red-500">*</span>
              </Label>
              <Input
                id="booth_uid"
                type="text"
                value={formData.booth_uid}
                placeholder="Auto-generated from AC number and booth number"
                required
                disabled
                className="bg-gray-50 cursor-not-allowed"
              />
              <p className="text-xs text-muted-foreground">
                Unique identifier (auto-generated: AC_Number-Booth_Number)
              </p>
            </div>

            {/* Booth Name */}
            <div className="space-y-2">
              <Label htmlFor="booth_name">
                Booth Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="booth_name"
                type="text"
                value={formData.booth_name}
                onChange={(e) => setFormData({ ...formData, booth_name: e.target.value })}
                placeholder="Enter booth name or location"
                required
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push('/booths')}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="flex items-center gap-2"
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Create Booth
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
