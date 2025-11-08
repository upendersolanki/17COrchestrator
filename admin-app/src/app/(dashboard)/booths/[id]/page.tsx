'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { boothsApi, uploadsApi } from '@/lib/api';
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
  ImagePlus,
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
  const [selectedUploadIds, setSelectedUploadIds] = useState<Set<string>>(new Set());
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const { data: booth, isLoading, error } = useQuery<BoothWithRelations>({
    queryKey: ['booth', boothId],
    queryFn: () => boothsApi.getOne(boothId),
  });

  const { data: uploadLinkData, isLoading: loadingUploadLink } = useQuery({
    queryKey: ['upload-link', boothId],
    queryFn: () => boothsApi.getUploadLink(boothId),
    enabled: !!booth,
  });

  const handleCopyUrl = async () => {
    if (!uploadLinkData?.upload_link) return;

    try {
      // Try modern Clipboard API first (requires HTTPS or localhost)
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(uploadLinkData.upload_link);
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
        return;
      }

      // Fallback to older method for HTTP contexts
      const textArea = document.createElement('textarea');
      textArea.value = uploadLinkData.upload_link;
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
          alert('Failed to copy URL. Please copy manually: ' + uploadLinkData.upload_link);
        }
      } catch (err) {
        document.body.removeChild(textArea);
        console.error('Failed to copy URL:', err);
        alert('Failed to copy URL. Please copy manually: ' + uploadLinkData.upload_link);
      }
    } catch (err) {
      console.error('Failed to copy URL:', err);
      alert('Failed to copy URL. Please copy manually: ' + uploadLinkData.upload_link);
    }
  };

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'verified' | 'invalid' }) =>
      boothsApi.verify(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth', boothId] });
      queryClient.invalidateQueries({ queryKey: ['booths'] });
    },
  });

  const verifyUploadsMutation = useMutation({
    mutationFn: ({ uploadIds, isValid }: { uploadIds: string[]; isValid: boolean }) =>
      uploadsApi.verifyUploads(uploadIds, isValid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth', boothId] });
      queryClient.invalidateQueries({ queryKey: ['booths'] });
      setSelectedUploadIds(new Set()); // Clear selection
    },
  });

  const deleteUploadsMutation = useMutation({
    mutationFn: (uploadIds: string[]) => uploadsApi.deleteUploads(uploadIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth', boothId] });
      queryClient.invalidateQueries({ queryKey: ['booths'] });
      setSelectedUploadIds(new Set()); // Clear selection
    },
  });

  const handleVerify = (valid: boolean) => {
    if (booth) {
      verifyMutation.mutate({
        id: booth.id,
        status: valid ? 'verified' : 'invalid'
      });
    }
  };

  const handleToggleUploadSelection = (uploadId: string) => {
    setSelectedUploadIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(uploadId)) {
        newSet.delete(uploadId);
      } else {
        newSet.add(uploadId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (!booth?.uploads) return;
    setSelectedUploadIds(new Set(booth.uploads.map((u: any) => u.id)));
  };

  const handleDeselectAll = () => {
    setSelectedUploadIds(new Set());
  };

  const handleVerifySelected = (isValid: boolean) => {
    if (selectedUploadIds.size > 0) {
      verifyUploadsMutation.mutate({
        uploadIds: Array.from(selectedUploadIds),
        isValid,
      });
    }
  };

  const handleDeleteSelected = () => {
    if (selectedUploadIds.size > 0) {
      if (confirm(`Are you sure you want to delete ${selectedUploadIds.size} image(s)? This action cannot be undone.`)) {
        deleteUploadsMutation.mutate(Array.from(selectedUploadIds));
      }
    }
  };

  const openImageModal = (index: number) => {
    setSelectedImageIndex(index);
  };

  const closeImageModal = () => {
    setSelectedImageIndex(null);
  };

  const handleImageError = (imageId: string, url: string) => {
    console.error('Failed to load image:', { imageId, url });
    setFailedImages(prev => new Set([...prev, imageId]));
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

  // Calculate actual booth status based on upload verification
  const uploads = booth.uploads || [];
  const hasUploads = uploads.length > 0;

  // Determine actual status based on upload verification
  let actualStatus = booth.status;
  if (booth.status === 'verified' || booth.status === 'submitted_unverified') {
    // Check if all uploads are manually verified and valid
    const allUploadsVerifiedAndValid = hasUploads && uploads.every((upload: any) =>
      upload.manual_verified === true && upload.manual_is_valid === true
    );

    if (!allUploadsVerifiedAndValid) {
      // If not all uploads are verified, show as submitted_unverified
      actualStatus = 'submitted_unverified';
    } else {
      // All uploads are verified and valid
      actualStatus = 'verified';
    }
  }

  const statusStyle = STATUS_STYLES[actualStatus];
  const StatusIcon = statusStyle.icon;

  // Convert uploads to gallery format
  // If URL is relative, prepend the backend base URL
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:3000';
  const galleryImages = uploads.map((upload: any) => {
    const imageUrl = upload.url.startsWith('http')
      ? upload.url
      : `${apiBaseUrl}${upload.url}`;

    return {
      url: imageUrl,
      id: upload.id,
      timestamp: upload.received_at || upload.created_at,
    };
  });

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

            {loadingUploadLink ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              </div>
            ) : uploadLinkData?.upload_link ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="flex-1 font-mono text-sm text-gray-900 break-all">
                    {uploadLinkData.upload_link}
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
                      href={uploadLinkData.upload_link}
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
                    <strong>Booth UID:</strong> {uploadLinkData.booth_uid}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    This secure token-based URL can be shared with booth contacts to allow them to submit Form 17C data.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-gray-500">
                <AlertCircle className="w-12 h-12 mb-3 text-gray-400" />
                <p className="text-sm">Unable to generate upload link</p>
                <p className="text-xs mt-1">Please try again</p>
              </div>
            )}
          </div>

          {/* Uploaded Images Gallery */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <ImagePlus className="w-5 h-5 text-blue-600" />
                Form 17C Images ({galleryImages.length})
              </h2>
            </div>

            {hasUploads ? (
              <div className="space-y-4">
                {/* Selection Controls */}
                {uploads.length > 0 && (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-gray-700">
                        {selectedUploadIds.size > 0
                          ? `${selectedUploadIds.size} image(s) selected`
                          : 'Select images to verify'}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={handleSelectAll}
                          className="text-xs px-2 py-1 text-blue-600 hover:bg-blue-50 rounded border border-blue-300 transition-colors"
                        >
                          Select All
                        </button>
                        {selectedUploadIds.size > 0 && (
                          <button
                            onClick={handleDeselectAll}
                            className="text-xs px-2 py-1 text-gray-600 hover:bg-gray-100 rounded border border-gray-300 transition-colors"
                          >
                            Deselect All
                          </button>
                        )}
                      </div>
                    </div>
                    {selectedUploadIds.size > 0 && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleVerifySelected(true)}
                          disabled={verifyUploadsMutation.isPending}
                          className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {verifyUploadsMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle className="w-4 h-4" />
                          )}
                          Mark Valid
                        </button>
                        <button
                          onClick={() => handleVerifySelected(false)}
                          disabled={verifyUploadsMutation.isPending}
                          className="flex items-center gap-1 px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {verifyUploadsMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <XCircle className="w-4 h-4" />
                          )}
                          Mark Invalid
                        </button>
                        <button
                          onClick={handleDeleteSelected}
                          disabled={deleteUploadsMutation.isPending}
                          className="flex items-center gap-1 px-3 py-1.5 text-sm bg-gray-700 text-white rounded hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {deleteUploadsMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                          Delete Selected ({selectedUploadIds.size})
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Gallery Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {galleryImages.map((image, index) => {
                    const upload = uploads[index];
                    const isSelected = selectedUploadIds.has(upload.id);

                    return (
                      <div
                        key={image.id}
                        className={`group relative aspect-square bg-gray-100 rounded-lg overflow-hidden border-2 transition-all ${
                          isSelected
                            ? 'border-blue-500 ring-2 ring-blue-300'
                            : 'border-gray-200 hover:border-blue-500'
                        }`}
                      >
                        {/* Checkbox */}
                        <div
                          className="absolute top-2 left-2 z-10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleUploadSelection(upload.id)}
                            className="w-5 h-5 text-blue-600 rounded border-gray-300 focus:ring-2 focus:ring-blue-500 cursor-pointer"
                          />
                        </div>

                        {/* Image */}
                        <button
                          onClick={() => openImageModal(index)}
                          className="w-full h-full"
                        >
                          {failedImages.has(image.id) ? (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-red-50 text-red-600 p-4">
                              <AlertCircle className="w-12 h-12 mb-2" />
                              <p className="text-xs text-center font-medium">Failed to load image</p>
                              <p className="text-xs text-center mt-1 text-gray-500 break-all">{image.url}</p>
                            </div>
                          ) : (
                            <img
                              src={image.url}
                              alt={`Form 17C ${index + 1}`}
                              className="w-full h-full object-cover"
                              onError={() => handleImageError(image.id, image.url)}
                              loading="lazy"
                            />
                          )}
                        </button>

                        {/* Status and Time Info Overlay - Always visible at bottom */}
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/70 to-transparent p-3 pt-6">
                          <div className="space-y-1">
                            {/* Verification Status */}
                            {upload.manual_verified ? (
                              <div className={`text-xs flex items-center gap-1 ${
                                upload.manual_is_valid ? 'text-green-300' : 'text-red-300'
                              }`}>
                                {upload.manual_is_valid ? (
                                  <>
                                    <CheckCircle className="w-3 h-3" />
                                    Verified
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3 h-3" />
                                    Invalid
                                  </>
                                )}
                              </div>
                            ) : (
                              <div className="text-blue-300 text-xs flex items-center gap-1">
                                <Eye className="w-3 h-3" />
                                Submitted - Awaiting Review
                              </div>
                            )}
                            {/* Upload Time */}
                            <div className="text-white text-xs flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Uploaded: {new Date(upload.received_at).toLocaleString()}
                            </div>
                          </div>
                        </div>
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
