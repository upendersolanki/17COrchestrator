'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { MapPin, Building2, CheckCircle2, Loader2 } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

interface AC {
  id: string;
  ac_number: string;
  ac_name: string;
  district: string;
}

interface Booth {
  id: string;
  booth_number: number;
  booth_uid: string;
  polling_station_name: string;
  locality: string;
}

export default function AdminSelectionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [acs, setAcs] = useState<AC[]>([]);
  const [booths, setBooths] = useState<Booth[]>([]);
  const [selectedAC, setSelectedAC] = useState<string>('');
  const [selectedBooth, setSelectedBooth] = useState<string>('');
  const [loadingBooths, setLoadingBooths] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch all ACs on page load
  useEffect(() => {
    const fetchACs = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${API_URL}/acs`);
        setAcs(response.data);
        setLoading(false);
      } catch (err: any) {
        console.error('Failed to fetch ACs:', err);
        setError('Failed to load Assembly Constituencies');
        setLoading(false);
      }
    };

    fetchACs();
  }, []);

  // Fetch booths when AC is selected
  useEffect(() => {
    if (!selectedAC) {
      setBooths([]);
      setSelectedBooth('');
      return;
    }

    const fetchBooths = async () => {
      try {
        setLoadingBooths(true);
        const response = await axios.get(`${API_URL}/booths?ac_id=${selectedAC}`);
        setBooths(response.data.data || response.data);
        setLoadingBooths(false);
      } catch (err: any) {
        console.error('Failed to fetch booths:', err);
        setError('Failed to load booths');
        setLoadingBooths(false);
      }
    };

    fetchBooths();
  }, [selectedAC]);

  const handleConfirm = () => {
    if (!selectedBooth) return;

    const booth = booths.find(b => b.id === selectedBooth);
    if (!booth) return;

    // Store booth info in localStorage for the upload page
    localStorage.setItem('admin_booth_uid', booth.booth_uid);
    localStorage.setItem('admin_booth_info', JSON.stringify({
      booth_number: booth.booth_number,
      polling_station_name: booth.polling_station_name,
      locality: booth.locality,
      ac: acs.find(ac => ac.id === selectedAC)
    }));

    // Navigate to upload page
    router.push('/admin/upload');
  };

  const selectedACInfo = acs.find(ac => ac.id === selectedAC);
  const selectedBoothInfo = booths.find(b => b.id === selectedBooth);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 p-4">
      <div className="max-w-2xl mx-auto pt-8">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-8 mb-6">
          <div className="text-center mb-6">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Upload</h1>
            <p className="text-gray-600">Select AC and Booth to upload Form 17C images</p>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
          ) : (
            <div className="space-y-6">
              {/* AC Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Building2 className="w-4 h-4 inline mr-2" />
                  Assembly Constituency
                </label>
                <select
                  value={selectedAC}
                  onChange={(e) => setSelectedAC(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base"
                >
                  <option value="">Select AC</option>
                  {acs.map((ac) => (
                    <option key={ac.id} value={ac.id}>
                      {ac.ac_number} - {ac.ac_name} ({ac.district})
                    </option>
                  ))}
                </select>
              </div>

              {/* Booth Selection */}
              {selectedAC && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <MapPin className="w-4 h-4 inline mr-2" />
                    Polling Booth
                  </label>
                  {loadingBooths ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                    </div>
                  ) : (
                    <select
                      value={selectedBooth}
                      onChange={(e) => setSelectedBooth(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base"
                      disabled={booths.length === 0}
                    >
                      <option value="">Select Booth</option>
                      {booths.map((booth) => (
                        <option key={booth.id} value={booth.id}>
                          Booth {booth.booth_number} - {booth.polling_station_name} ({booth.locality})
                        </option>
                      ))}
                    </select>
                  )}
                  {!loadingBooths && booths.length === 0 && (
                    <p className="mt-2 text-sm text-gray-500">No booths found for this AC</p>
                  )}
                </div>
              )}

              {/* Selected Info Summary */}
              {selectedACInfo && selectedBoothInfo && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm font-medium text-blue-900 mb-2">Selected:</p>
                  <div className="text-sm text-blue-800 space-y-1">
                    <p><strong>AC:</strong> {selectedACInfo.ac_number} - {selectedACInfo.ac_name}</p>
                    <p><strong>Booth:</strong> {selectedBoothInfo.booth_number} - {selectedBoothInfo.polling_station_name}</p>
                    <p><strong>Locality:</strong> {selectedBoothInfo.locality}</p>
                  </div>
                </div>
              )}

              {/* Confirm Button */}
              <button
                onClick={handleConfirm}
                disabled={!selectedBooth}
                className="w-full bg-blue-600 text-white px-6 py-4 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                Confirm and Proceed to Upload
              </button>
            </div>
          )}
        </div>

        {/* Info Box */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <p className="text-sm font-medium text-gray-900 mb-2">Instructions:</p>
          <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
            <li>Select the Assembly Constituency (AC)</li>
            <li>Select the Polling Booth</li>
            <li>Click "Confirm and Proceed to Upload"</li>
            <li>You can upload up to 2 Form 17C images per session</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
