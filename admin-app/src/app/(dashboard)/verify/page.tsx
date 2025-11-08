'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { boothsApi, acsApi } from '@/lib/api';
import type { Booth, AC } from '@shared/types/database.types';
import {
  CheckCircle,
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Eye,
  Filter,
} from 'lucide-react';

export default function VerifyPage() {
  const queryClient = useQueryClient();

  // Filters
  const [selectedAC, setSelectedAC] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Current booth being viewed
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageZoom, setImageZoom] = useState(100);
  const [verifyNotes, setVerifyNotes] = useState('');

  // Fetch ACs
  const { data: acs = [] } = useQuery<AC[]>({
    queryKey: ['acs'],
    queryFn: acsApi.getAll,
  });

  // Fetch unverified booths
  const { data: boothsData, isLoading } = useQuery({
    queryKey: ['booths-unverified', selectedAC],
    queryFn: () =>
      boothsApi.getAll({
        status: 'submitted_unverified',
        ac_id: selectedAC !== 'all' ? selectedAC : undefined,
        limit: 1000, // Get all unverified
      }),
  });

  const booths = boothsData?.data || [];
  const currentBooth = booths[currentIndex];

  // Verify mutation
  const verifyMutation = useMutation({
    mutationFn: ({ id, approved, notes }: { id: string; approved: boolean; notes?: string }) =>
      boothsApi.verify(id, { approved, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booths-unverified'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      // Move to next booth
      if (currentIndex < booths.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        setCurrentIndex(0);
      }
      setVerifyNotes('');
      setShowImageModal(false);
    },
  });

  // Keyboard shortcuts
  useEffect(() => {
    if (!showImageModal || !currentBooth) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in textarea
      if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;

      switch (e.key.toLowerCase()) {
        case 'y':
          e.preventDefault();
          handleVerify(true);
          break;
        case 'n':
          e.preventDefault();
          handleVerify(false);
          break;
        case 'arrowright':
          e.preventDefault();
          goToNext();
          break;
        case 'arrowleft':
          e.preventDefault();
          goToPrevious();
          break;
        case 'escape':
          e.preventDefault();
          setShowImageModal(false);
          break;
        case '+':
        case '=':
          e.preventDefault();
          setImageZoom((prev) => Math.min(200, prev + 10));
          break;
        case '-':
          e.preventDefault();
          setImageZoom((prev) => Math.max(50, prev - 10));
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showImageModal, currentBooth, currentIndex, booths.length]);

  const handleVerify = async (approved: boolean) => {
    if (!currentBooth) return;

    await verifyMutation.mutateAsync({
      id: currentBooth.id,
      approved,
      notes: verifyNotes.trim() || undefined,
    });
  };

  const goToNext = () => {
    if (currentIndex < booths.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setVerifyNotes('');
      setImageZoom(100);
    }
  };

  const goToPrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setVerifyNotes('');
      setImageZoom(100);
    }
  };

  const openImageModal = (index: number) => {
    setCurrentIndex(index);
    setShowImageModal(true);
    setImageZoom(100);
    setVerifyNotes('');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Verification Queue</h1>
            <p className="text-sm text-gray-600 mt-1">
              Review and verify submitted Form 17C images
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-lg">
              <span className="font-semibold text-lg">{booths.length}</span>
              <span className="text-sm ml-2">pending verification</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors ${
              showFilters
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
          </button>

          {selectedAC !== 'all' && (
            <button
              onClick={() => setSelectedAC('all')}
              className="text-sm text-gray-600 hover:text-gray-900 underline"
            >
              Clear filter
            </button>
          )}
        </div>

        {showFilters && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filter by Assembly Constituency
            </label>
            <select
              value={selectedAC}
              onChange={(e) => setSelectedAC(e.target.value)}
              className="max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All ACs</option>
              {acs.map((ac) => (
                <option key={ac.id} value={ac.id}>
                  {ac.ac_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : booths.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500">
            <CheckCircle className="w-12 h-12 mb-4 text-green-400" />
            <p className="text-lg font-medium">All caught up!</p>
            <p className="text-sm mt-1">No submissions pending verification</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {booths.map((booth: Booth & { ac?: AC }, index: number) => (
              <div
                key={booth.id}
                className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow overflow-hidden cursor-pointer"
                onClick={() => openImageModal(index)}
              >
                <div className="aspect-[4/3] bg-gray-200 relative overflow-hidden">
                  {booth.part1_url ? (
                    <img
                      src={booth.part1_url}
                      alt={`Form 17C - ${booth.booth_uid}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Eye className="w-12 h-12 text-gray-400" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs font-medium px-2 py-1 rounded">
                    #{index + 1}
                  </div>
                </div>
                <div className="p-4">
                  <div className="font-medium text-gray-900 mb-1">{booth.booth_uid}</div>
                  <div className="text-sm text-gray-600">{booth.ac?.ac_name || 'Unknown AC'}</div>
                  {booth.submitted_at && (
                    <div className="text-xs text-gray-500 mt-2">
                      Submitted {new Date(booth.submitted_at).toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Image Verification Modal */}
      {showImageModal && currentBooth && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center">
          <div className="w-full h-full flex flex-col">
            {/* Modal Header */}
            <div className="bg-gray-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-medium">
                  {currentBooth.booth_uid} - {currentBooth.ac?.ac_name}
                </h2>
                <p className="text-sm text-gray-400">
                  Image {currentIndex + 1} of {booths.length}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setImageZoom((prev) => Math.max(50, prev - 10))}
                    className="p-2 hover:bg-gray-800 rounded"
                  >
                    <ZoomOut className="w-5 h-5" />
                  </button>
                  <span className="text-sm min-w-[60px] text-center">{imageZoom}%</span>
                  <button
                    onClick={() => setImageZoom((prev) => Math.min(200, prev + 10))}
                    className="p-2 hover:bg-gray-800 rounded"
                  >
                    <ZoomIn className="w-5 h-5" />
                  </button>
                </div>
                <button
                  onClick={() => setShowImageModal(false)}
                  className="p-2 hover:bg-gray-800 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Image Container */}
            <div className="flex-1 overflow-auto flex items-center justify-center p-6">
              {currentBooth.image_url ? (
                <img
                  src={currentBooth.image_url}
                  alt={`Form 17C - ${currentBooth.booth_uid}`}
                  style={{ width: `${imageZoom}%`, maxWidth: 'none' }}
                  className="rounded shadow-2xl"
                />
              ) : (
                <div className="text-white text-center">
                  <AlertCircle className="w-12 h-12 mx-auto mb-4" />
                  <p>No image available</p>
                </div>
              )}
            </div>

            {/* Navigation and Actions */}
            <div className="bg-gray-900 text-white px-6 py-4">
              <div className="max-w-3xl mx-auto">
                {/* Notes */}
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">
                    Notes (optional)
                  </label>
                  <textarea
                    value={verifyNotes}
                    onChange={(e) => setVerifyNotes(e.target.value)}
                    placeholder="Add any notes about this verification..."
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-white placeholder-gray-500"
                    rows={2}
                  />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={goToPrevious}
                      disabled={currentIndex === 0}
                      className="flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Previous
                    </button>
                    <button
                      onClick={goToNext}
                      disabled={currentIndex === booths.length - 1}
                      className="flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleVerify(false)}
                      disabled={verifyMutation.isPending}
                      className="flex items-center gap-2 px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {verifyMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <X className="w-4 h-4" />
                      )}
                      Reject (N)
                    </button>
                    <button
                      onClick={() => handleVerify(true)}
                      disabled={verifyMutation.isPending}
                      className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {verifyMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle className="w-4 h-4" />
                      )}
                      Verify (Y)
                    </button>
                  </div>
                </div>

                {/* Keyboard Shortcuts Help */}
                <div className="mt-4 text-xs text-gray-400 flex items-center justify-center gap-6">
                  <span>Y = Verify</span>
                  <span>N = Reject</span>
                  <span>← → = Navigate</span>
                  <span>+/- = Zoom</span>
                  <span>Esc = Close</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
