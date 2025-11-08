'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { compressImage, getBase64Size } from '@/lib/compress-image';
import { uploadImageByBoothUid } from '@/lib/upload';
import { Camera, Upload, CheckCircle2, AlertCircle, Loader2, Image as ImageIcon, Trash2, RefreshCw, XCircle, ArrowLeft } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export default function AdminUploadPage() {
  const router = useRouter();
  const [booth_uid, setBooth_uid] = useState<string | null>(null);
  const [boothInfo, setBoothInfo] = useState<any>(null);

  const [boothValid, setBoothValid] = useState<boolean | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressedBase64, setCompressedBase64] = useState<string | null>(null);
  const [compressedSize, setCompressedSize] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadCount, setUploadCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load booth_uid from localStorage on page load
  useEffect(() => {
    const storedBoothUid = localStorage.getItem('admin_booth_uid');
    const storedBoothInfo = localStorage.getItem('admin_booth_info');

    if (!storedBoothUid) {
      // No booth selected, redirect to selection page
      router.push('/admin');
      return;
    }

    setBooth_uid(storedBoothUid);

    if (storedBoothInfo) {
      try {
        setBoothInfo(JSON.parse(storedBoothInfo));
      } catch (e) {
        console.error('Failed to parse booth info', e);
      }
    }
  }, [router]);

  // Validate booth_uid when it's loaded
  useEffect(() => {
    if (!booth_uid) return;

    const validateBooth = async () => {
      try {
        const response = await axios.get(`${API_URL}/booths/validate/${booth_uid}`);
        setBoothValid(true);
        // Update booth info from server if available
        if (response.data) {
          setBoothInfo((prev: any) => ({ ...prev, ...response.data }));
        }
      } catch (err: any) {
        console.error('Booth validation failed:', err);
        setBoothValid(false);
      }
    };

    validateBooth();
  }, [booth_uid]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setError(null);
    setLoading(true);

    try {
      // Create preview
      const preview = URL.createObjectURL(file);
      setPreviewUrl(preview);

      // Compress image
      const compressed = await compressImage(file);
      setCompressedBase64(compressed);

      const size = getBase64Size(compressed);
      setCompressedSize(size);

      setLoading(false);
    } catch (err: any) {
      setError(err.message || 'Failed to process image');
      setLoading(false);
    }
  };

  const handleUpload = async () => {
    if (!compressedBase64 || !booth_uid) return;

    // Check if already uploaded 2 photos
    if (uploadCount >= 2) {
      setError('You can only upload 2 photos per session');
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const result = await uploadImageByBoothUid(booth_uid, compressedBase64);

      if (result.ok) {
        setUploadCount(uploadCount + 1);
        setSuccess(true);
        setUploading(false);

        // Clear form after 3 seconds
        setTimeout(() => {
          resetForm();
        }, 3000);
      } else {
        setError(result.error || 'Upload failed');
        setUploading(false);
      }
    } catch (err: any) {
      setError(err.message || 'Upload failed');
      setUploading(false);
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setCompressedBase64(null);
    setCompressedSize(0);
    setSuccess(false);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleBackToSelection = () => {
    // Clear localStorage and go back to selection
    localStorage.removeItem('admin_booth_uid');
    localStorage.removeItem('admin_booth_info');
    router.push('/admin');
  };

  // Loading state while validating booth
  if (boothValid === null || !booth_uid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 p-4 pt-12">
        <div className="text-center">
          <Loader2 className="w-16 h-16 mx-auto text-blue-600 animate-spin mb-4" />
          <p className="text-gray-600 text-lg">Validating...</p>
        </div>
      </div>
    );
  }

  // Invalid booth error page
  if (boothValid === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 via-white to-orange-50 p-4 pt-12">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-10 text-center">
          <div className="mx-auto w-24 h-24 bg-gradient-to-br from-red-400 to-red-600 rounded-full flex items-center justify-center mb-6 shadow-lg">
            <XCircle className="w-14 h-14 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-3">Invalid Booth</h1>
          <p className="text-gray-600 text-lg mb-2">
            Booth code <span className="font-mono font-bold">{booth_uid}</span> is not valid
          </p>
          <p className="text-gray-500 text-sm mb-8">
            Please go back and select a valid booth
          </p>
          <button
            onClick={handleBackToSelection}
            className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Selection
          </button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 p-4 pt-12">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-10 text-center transform transition-all duration-300 hover:scale-105">
          <div className="mx-auto w-24 h-24 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center mb-6 shadow-lg animate-bounce">
            <CheckCircle2 className="w-14 h-14 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-3">Upload Successful!</h1>
          <p className="text-gray-600 text-lg mb-2">
            Page {uploadCount} uploaded successfully
          </p>
          <p className="text-gray-500 text-sm mb-8">
            {uploadCount === 1 ? 'Now upload Page 2' : 'All photos uploaded'}
          </p>
          {uploadCount < 2 && (
            <button
              onClick={resetForm}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-4 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              Upload Page {uploadCount + 1}
            </button>
          )}
          {uploadCount === 2 && (
            <div className="space-y-3">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <p className="text-green-800 font-semibold">
                  Thank you! Both photos uploaded successfully
                </p>
              </div>
              <button
                onClick={handleBackToSelection}
                className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" />
                Back to Selection
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 safe-area-top safe-area-bottom pt-12 pb-8 px-4">
      <div className="max-w-lg mx-auto">
        {/* Back Button */}
        <button
          onClick={handleBackToSelection}
          className="mb-4 flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Selection
        </button>

        {/* Header */}
        <div className="text-center mb-8 mt-4">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Form 17C Upload</h1>
          <p className="text-gray-600 font-semibold">
            Booth {boothInfo?.booth_number}: {boothInfo?.polling_station_name}
          </p>
          <p className="text-gray-400 text-xs mt-1">
            {boothInfo?.ac?.ac_name} (AC-{boothInfo?.ac?.ac_number})
          </p>
          <p className="text-gray-400 text-xs">{boothInfo?.locality}</p>

          {/* Upload Progress Indicator */}
          {uploadCount > 0 && (
            <div className="mt-4 inline-flex items-center gap-2 bg-green-50 border border-green-200 rounded-full px-4 py-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span className="text-sm font-semibold text-green-800">
                {uploadCount}/2 photos uploaded
              </span>
            </div>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-2xl shadow-sm flex items-start gap-3 animate-shake">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Error</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Main Upload Card */}
        <div className="bg-white rounded-3xl shadow-2xl p-8 transform transition-all duration-300 hover:shadow-3xl">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Photo Preview Area */}
          <div className="relative mb-6">
            {!previewUrl ? (
              // Empty State
              <div className="aspect-square bg-gradient-to-br from-blue-100 to-blue-200 rounded-2xl flex items-center justify-center shadow-inner">
                <div className="text-center">
                  <ImageIcon className="w-24 h-24 mx-auto text-blue-400 mb-4" />
                  <p className="text-4xl font-bold text-white/80">Form 17C</p>
                </div>
              </div>
            ) : (
              // Photo Preview
              <div className="relative aspect-square rounded-2xl overflow-hidden shadow-lg group">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
                {loading && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm">
                    <div className="text-center">
                      <Loader2 className="w-12 h-12 text-white animate-spin mx-auto mb-2" />
                      <p className="text-white font-medium">Processing...</p>
                    </div>
                  </div>
                )}
                {/* Delete button - top right */}
                {!loading && (
                  <button
                    onClick={resetForm}
                    className="absolute top-4 right-4 bg-white/90 hover:bg-red-500 text-gray-700 hover:text-white p-3 rounded-full shadow-lg transition-all duration-200 transform hover:scale-110"
                    title="Delete Photo"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          {!previewUrl ? (
            // Upload Photo Button
            <button
              onClick={triggerFileInput}
              disabled={uploadCount >= 2}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-4 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ImageIcon className="w-6 h-6" />
              {uploadCount === 0 ? 'Upload Photo (Page 1)' : uploadCount === 1 ? 'Upload Photo (Page 2)' : 'Maximum 2 photos uploaded'}
            </button>
          ) : (
            // Replace Photo & Upload Buttons
            <div className="space-y-3">
              <button
                onClick={triggerFileInput}
                disabled={uploading}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-4 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-5 h-5" />
                Change Photo
              </button>
              <button
                onClick={handleUpload}
                disabled={uploading || !compressedBase64}
                className="w-full bg-gradient-to-r from-green-600 to-green-700 text-white py-4 px-6 rounded-xl font-semibold hover:from-green-700 hover:to-green-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    Upload Now
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="mt-6 bg-white/80 backdrop-blur-sm border border-blue-200 rounded-2xl p-5 shadow-sm">
          <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
            <Camera className="w-5 h-5" />
            Photography Tips:
          </h3>
          <ul className="text-sm text-blue-800 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>Ensure good lighting</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>Capture the entire form clearly</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>Avoid shadows and glare</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>Make sure all text is readable before uploading</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
