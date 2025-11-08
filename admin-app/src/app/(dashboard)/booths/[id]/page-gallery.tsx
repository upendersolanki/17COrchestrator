'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { boothsApi, boothUrlApi, uploadsApi } from '@/lib/api';
import type { BoothWithRelations } from '@shared/types/database.types';
import {
  Loader2,
  ArrowLeft,
  MapPin,
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle,
  Eye,
  XCircle,
  Image as ImageIcon,
  Download,
  RefreshCw,
  Link as LinkIcon,
  Copy,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { format } from 'date-fns';
import { useState } from 'react';
import { ImageGalleryModal } from '@/components/ImageGalleryModal';

const STATUS_STYLES = {
  pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: 'Pending' },
  submitted_unverified: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Eye, label: 'Submitted (Unverified)' },
  verified: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: 'Verified' },
  invalid: { bg: 'bg-red-100', text: 'text-red-800', icon: AlertCircle, label: 'Invalid' },
};

export default function BoothDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const boothId = params.id as string;

  const [imageError, setImageError] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());

  const { data: booth, isLoading, error } = useQuery<BoothWithRelations>({
    queryKey: ['booth', boothId],
    queryFn: () => boothsApi.getOne(boothId),
  });

  const { data: boothUrlData, isLoading: loadingBoothUrl } = useQuery({
    queryKey: ['booth-url', boothId],
    queryFn: () => boothUrlApi.getBoothUrl(boothId),
    enabled: !!booth,
  });

  const handleCopyUrl = async () => {
    if (!boothUrlData?.booth_url) return;

    try {
      // Try modern Clipboard API first (requires HTTPS or localhost)
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(boothUrlData.booth_url);
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
        return;
      }

      // Fallback to older method for HTTP contexts
      const textArea = document.createElement('textarea');
      textArea.value = boothUrlData.booth_url;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      textArea.style.opacity = '0';

      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();

      try {
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);

        if (successful) {
          setCopiedUrl(true);
          setTimeout(() => setCopiedUrl(false), 2000);
        } else {
          console.error('Failed to copy URL using execCommand');
          alert('Failed to copy URL. Please copy manually: ' + boothUrlData.booth_url);
        }
      } catch (err) {
        document.body.removeChild(textArea);
        console.error('Failed to copy URL:', err);
        alert('Failed to copy URL. Please copy manually: ' + boothUrlData.booth_url);
      }
    } catch (err) {
      console.error('Failed to copy URL:', err);
      alert('Failed to copy URL. Please copy manually: ' + boothUrlData.booth_url);
    }
  };

  const verifyMutation = useMutation({
    mutationFn: ({ id, valid }: { id: string; valid: boolean }) =>
      boothsApi.verify(id, valid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth', boothId] });
      queryClient.invalidateQueries({ queryKey: ['booths'] });
    },
  });

  const handleVerify = (valid: boolean) => {
    if (booth) {
      verifyMutation.mutate({ id: booth.id, valid });
    }
  };

  const deleteMutation = useMutation({
    mutationFn: uploadsApi.deleteUploads,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth', boothId] });
      queryClient.invalidateQueries({ queryKey: ['booths'] });
      setSelectedImageIds(new Set());
    },
  });

  const handleToggleSelect = (imageId: string) => {
    setSelectedImageIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(imageId)) {
        newSet.delete(imageId);
      } else {
        newSet.add(imageId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedImageIds.size === galleryImages.length) {
      setSelectedImageIds(new Set());
    } else {
      setSelectedImageIds(new Set(galleryImages.map((img: any) => img.id)));
    }
  };

  const handleDeleteSelected = () => {
    if (selectedImageIds.size === 0) return;

    const count = selectedImageIds.size;
    if (confirm(`Are you sure you want to delete ${count} selected image(s)? This action cannot be undone.`)) {
      deleteMutation.mutate(Array.from(selectedImageIds));
    }
  };

  const openImageModal = (index: number) => {
    setSelectedImageIndex(index);
  };

  const closeImageModal = () => {
    setSelectedImageIndex(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (error || !booth) {
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <MapPin className="w-16 h-16 text-gray-400 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Booth Not Found</h2>
        <p className="text-gray-600 mb-4">The requested booth could not be found.</p>
        <button
          onClick={() => router.push('/booths')}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Booths
        </button>
      </div>
    );
  }

  const statusStyle = STATUS_STYLES[booth.status];
  const StatusIcon = statusStyle.icon;

  // Get all uploads - handle both single part1_url and multiple uploads
  const uploads = booth.uploads || [];
  const hasUploads = uploads.length > 0;

  // Convert uploads to gallery format
  const galleryImages = uploads.map((upload: any) => ({
    url: upload.url,
    id: upload.id,
    timestamp: upload.received_at || upload.created_at,
  }));

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center gap-4 mb-4">
          <button
            onClick={() => router.push('/booths')}
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900">
              Booth {booth.booth_uid}
            </h1>
            <div className="flex items-center gap-4 mt-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium ${statusStyle.bg} ${statusStyle.text}`}
              >
                <StatusIcon className="w-4 h-4" />
                {statusStyle.label}
              </span>
              {booth.ac && (
                <div className="flex items-center gap-1 text-sm text-gray-600">
                  <MapPin className="w-4 h-4" />
                  {booth.ac.ac_name} ({booth.ac.ac_number})
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Booth Information Card */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Booth Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm text-gray-600">Booth UID</div>
                <div className="font-medium text-gray-900">{booth.booth_uid}</div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Booth Name</div>
                <div className="font-medium text-gray-900">{booth.booth_name}</div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Assembly Constituency</div>
                <div className="font-medium text-gray-900">
                  {booth.ac?.ac_name || '-'} ({booth.ac?.ac_number || '-'})
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-600">District</div>
                <div className="font-medium text-gray-900">{booth.ac?.district || '-'}</div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Reminder Cycle</div>
                <div className="font-medium text-gray-900">{booth.reminder_cycle}</div>
              </div>
              {booth.submitted_at && (
                <div>
                  <div className="text-sm text-gray-600">Submitted At</div>
                  <div className="font-medium text-gray-900">
                    {format(new Date(booth.submitted_at), 'MMM dd, yyyy HH:mm')}
                  </div>
                </div>
              )}
              {booth.verified_at && (
                <div>
                  <div className="text-sm text-gray-600">Verified At</div>
                  <div className="font-medium text-gray-900">
                    {format(new Date(booth.verified_at), 'MMM dd, yyyy HH:mm')}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Booth URL Card */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <LinkIcon className="w-5 h-5 text-blue-600" />
                Booth URL
              </h2>
            </div>

            {loadingBoothUrl ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              </div>
            ) : boothUrlData?.booth_url ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="flex-1 font-mono text-sm text-gray-900 break-all">
                    {boothUrlData.booth_url}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyUrl}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 bg-white border border-blue-300 rounded-lg hover:bg-blue-50 transition-colors"
                      title="Copy URL"
                    >
                      {copiedUrl ? (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copy
                        </>
                      )}
                    </button>
                    <a
                      href={boothUrlData.booth_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                      title="Open in new tab"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Open
                    </a>
                  </div>
                </div>
                <div className="text-sm text-gray-600">
                  <p>
                    <strong>Booth UID:</strong> {boothUrlData.booth_uid}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    This unique URL can be shared with booth contacts to allow them to submit Form 17C data.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-gray-500">
                <AlertCircle className="w-12 h-12 mb-3 text-gray-400" />
                <p className="text-sm">Unable to generate booth URL</p>
                <p className="text-xs mt-1">Please ensure base URL is configured in settings</p>
              </div>
            )}
          </div>

          {/* Uploaded Images Gallery */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-blue-600" />
                Form 17C Images ({galleryImages.length})
                {selectedImageIds.size > 0 && (
                  <span className="text-sm font-normal text-gray-600">
                    ({selectedImageIds.size} selected)
                  </span>
                )}
              </h2>
              <div className="flex items-center gap-2">
                {hasUploads && galleryImages.length > 0 && (
                  <>
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer hover:text-gray-900">
                      <input
                        type="checkbox"
                        checked={selectedImageIds.size === galleryImages.length && galleryImages.length > 0}
                        onChange={handleSelectAll}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      Select All
                    </label>
                    {selectedImageIds.size > 0 && (
                      <button
                        onClick={handleDeleteSelected}
                        disabled={deleteMutation.isPending}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {deleteMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                        Delete Selected ({selectedImageIds.size})
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {hasUploads ? (
              <div className="space-y-4">
                {/* Gallery Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {galleryImages.map((image, index) => {
                    const isSelected = selectedImageIds.has(image.id);
                    return (
                      <div
                        key={image.id}
                        className={`group relative aspect-square bg-gray-100 rounded-lg overflow-hidden border-2 transition-all ${
                          isSelected ? 'border-blue-600 ring-2 ring-blue-200' : 'border-gray-200 hover:border-blue-500'
                        }`}
                      >
                        {/* Checkbox */}
                        <div className="absolute top-2 left-2 z-10">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleToggleSelect(image.id);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer shadow-lg"
                          />
                        </div>

                        {/* Image */}
                        <button
                          onClick={() => openImageModal(index)}
                          className="w-full h-full"
                        >
                          <img
                            src={image.url}
                            alt={`Form 17C ${index + 1}`}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-200"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                            <div className="text-white text-sm font-medium">
                              Image {index + 1}
                            </div>
                          </div>
                          <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded">
                            {index + 1}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Download All Button */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <div className="text-sm text-gray-600">
                    Click on any image to view in full screen with navigation
                  </div>
                  <button
                    onClick={() => {
                      galleryImages.forEach((img, idx) => {
                        const link = document.createElement('a');
                        link.href = img.url;
                        link.download = `form17c-${booth.booth_uid}-${idx + 1}.jpg`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      });
                    }}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 border border-blue-300 rounded-lg hover:bg-blue-50 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Download All ({galleryImages.length})
                  </button>
                </div>

                {/* Verification Actions */}
                {booth.status === 'submitted_unverified' && (
                  <div className="flex items-center gap-3 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => handleVerify(true)}
                      disabled={verifyMutation.isPending}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                    >
                      {verifyMutation.isPending ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <CheckCircle className="w-5 h-5" />
                      )}
                      Mark as Verified
                    </button>
                    <button
                      onClick={() => handleVerify(false)}
                      disabled={verifyMutation.isPending}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                    >
                      {verifyMutation.isPending ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <XCircle className="w-5 h-5" />
                      )}
                      Mark as Invalid
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                <ImageIcon className="w-16 h-16 mb-4 text-gray-400" />
                <p className="text-lg font-medium">No images uploaded yet</p>
                <p className="text-sm mt-1">
                  The booth contact needs to upload Form 17C images
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Gallery Modal */}
      {selectedImageIndex !== null && (
        <ImageGalleryModal
          images={galleryImages}
          initialIndex={selectedImageIndex}
          isOpen={selectedImageIndex !== null}
          onClose={closeImageModal}
        />
      )}
    </div>
  );
}
