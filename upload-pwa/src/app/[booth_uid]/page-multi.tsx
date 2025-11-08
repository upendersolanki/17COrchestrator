'use client';

import { useState, useRef, useEffect } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import { compressImage, getBase64Size, formatFileSize } from '@/lib/compress-image';
import { uploadImageByBoothUid } from '@/lib/upload';
import { Camera, Upload, CheckCircle2, AlertCircle, Loader2, Image as ImageIcon, Trash2, Plus, XCircle } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
  compressedBase64: string | null;
  compressedSize: number;
  loading: boolean;
  uploaded: boolean;
  uploading: boolean;
  error: string | null;
}

export default function UploadPage() {
  const params = useParams();
  const booth_uid = params.booth_uid as string;

  const [boothValid, setBoothValid] = useState<boolean | null>(null);
  const [boothInfo, setBoothInfo] = useState<any>(null);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [uploadingAll, setUploadingAll] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  const [allUploaded, setAllUploaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Validate booth_uid on page load
  useEffect(() => {
    const validateBooth = async () => {
      try {
        const response = await axios.get(`${API_URL}/booths/validate/${booth_uid}`);
        setBoothValid(true);
        setBoothInfo(response.data);
      } catch (err: any) {
        console.error('Booth validation failed:', err);
        setBoothValid(false);
      }
    };

    if (booth_uid) {
      validateBooth();
    }
  }, [booth_uid]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError(null);

    // Create image items
    const newImages: ImageItem[] = files.map((file) => ({
      id: `img-${Date.now()}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
      compressedBase64: null,
      compressedSize: 0,
      loading: true,
      uploaded: false,
      uploading: false,
      error: null,
    }));

    setImages((prev) => [...prev, ...newImages]);

    // Process images one by one
    for (const imageItem of newImages) {
      try {
        const compressed = await compressImage(imageItem.file);
        const size = getBase64Size(compressed);

        setImages((prev) =>
          prev.map((img) =>
            img.id === imageItem.id
              ? {
                  ...img,
                  compressedBase64: compressed,
                  compressedSize: size,
                  loading: false,
                }
              : img
          )
        );
      } catch (err: any) {
        setImages((prev) =>
          prev.map((img) =>
            img.id === imageItem.id
              ? {
                  ...img,
                  loading: false,
                  error: 'प्रोसेसिंग विफल',
                }
              : img
          )
        );
      }
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeImage = (imageId: string) => {
    setImages((prev) => {
      const image = prev.find((img) => img.id === imageId);
      if (image) {
        URL.revokeObjectURL(image.previewUrl);
      }
      return prev.filter((img) => img.id !== imageId);
    });
  };

  const uploadAllImages = async () => {
    const imagesToUpload = images.filter(
      (img) => !img.uploaded && !img.uploading && img.compressedBase64 && !img.error
    );

    if (imagesToUpload.length === 0) return;

    setUploadingAll(true);
    setError(null);
    setUploadProgress({ current: 0, total: imagesToUpload.length });

    for (let i = 0; i < imagesToUpload.length; i++) {
      const imageItem = imagesToUpload[i];

      // Mark as uploading
      setImages((prev) =>
        prev.map((img) =>
          img.id === imageItem.id ? { ...img, uploading: true, error: null } : img
        )
      );

      setUploadProgress({ current: i + 1, total: imagesToUpload.length });

      try {
        const result = await uploadImageByBoothUid(booth_uid, imageItem.compressedBase64!);

        if (result.ok) {
          // Mark as uploaded
          setImages((prev) =>
            prev.map((img) =>
              img.id === imageItem.id ? { ...img, uploaded: true, uploading: false } : img
            )
          );
        } else {
          // Mark as error
          setImages((prev) =>
            prev.map((img) =>
              img.id === imageItem.id
                ? { ...img, uploading: false, error: result.error || 'अपलोड विफल' }
                : img
            )
          );
        }
      } catch (err: any) {
        // Mark as error
        setImages((prev) =>
          prev.map((img) =>
            img.id === imageItem.id
              ? { ...img, uploading: false, error: err.message || 'अपलोड विफल' }
              : img
          )
        );
      }
    }

    setUploadingAll(false);

    // Check if all images are uploaded
    const allImagesUploaded = images.every((img) => img.uploaded || img.error);
    if (allImagesUploaded) {
      setAllUploaded(true);
      // Auto reset after 3 seconds
      setTimeout(() => {
        resetAll();
      }, 3000);
    }
  };

  const resetAll = () => {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
    setAllUploaded(false);
    setError(null);
    setUploadProgress({ current: 0, total: 0 });
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  // Statistics
  const stats = {
    total: images.length,
    uploaded: images.filter((img) => img.uploaded).length,
    uploading: images.filter((img) => img.uploading).length,
    errors: images.filter((img) => img.error).length,
    pending: images.filter((img) => !img.uploaded && !img.uploading && !img.error && img.compressedBase64).length,
  };

  // Loading state while validating booth
  if (boothValid === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 p-4 pt-12">
        <div className="text-center">
          <Loader2 className="w-16 h-16 mx-auto text-blue-600 animate-spin mb-4" />
          <p className="text-gray-600 text-lg">सत्यापित हो रहा है...</p>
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
          <h1 className="text-3xl font-bold text-gray-900 mb-3">अमान्य बूथ</h1>
          <p className="text-gray-600 text-lg mb-2">
            बूथ कोड <span className="font-mono font-bold">{booth_uid}</span> मान्य नहीं है
          </p>
          <p className="text-gray-500 text-sm mb-8">
            कृपया सही लिंक की जाँच करें या अपने पर्यवेक्षक से संपर्क करें
          </p>
        </div>
      </div>
    );
  }

  if (allUploaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 p-4 pt-12">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-10 text-center transform transition-all duration-300 hover:scale-105">
          <div className="mx-auto w-24 h-24 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center mb-6 shadow-lg animate-bounce">
            <CheckCircle2 className="w-14 h-14 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-3">सभी अपलोड सफल!</h1>
          <p className="text-gray-600 text-lg mb-2">
            {stats.uploaded} फोटो सफलतापूर्वक अपलोड की गई
          </p>
          <p className="text-gray-500 text-sm mb-8">
            आपके फॉर्म 17C हमें प्राप्त हो गए हैं
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 safe-area-top safe-area-bottom pt-12 pb-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6 mt-4">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">फॉर्म 17C अपलोड</h1>
          <p className="text-gray-600 font-semibold">{boothInfo?.booth_name}</p>
          <p className="text-gray-500 text-sm font-mono">{booth_uid}</p>
          <p className="text-gray-400 text-xs mt-1">{boothInfo?.ac_name} (AC-{boothInfo?.ac_number})</p>
        </div>

        {/* Statistics */}
        {images.length > 0 && (
          <div className="mb-6 bg-white rounded-2xl shadow-lg p-4">
            <div className="grid grid-cols-4 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
                <div className="text-xs text-gray-600">कुल</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-600">{stats.uploaded}</div>
                <div className="text-xs text-gray-600">अपलोड</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-orange-600">{stats.pending}</div>
                <div className="text-xs text-gray-600">बाकी</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-600">{stats.errors}</div>
                <div className="text-xs text-gray-600">त्रुटि</div>
              </div>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-2xl shadow-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">त्रुटि</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Upload Progress */}
        {uploadingAll && (
          <div className="mb-6 bg-blue-50 border border-blue-200 px-5 py-4 rounded-2xl shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
              <p className="text-blue-900 font-semibold">
                अपलोड हो रहा है... ({uploadProgress.current}/{uploadProgress.total})
              </p>
            </div>
            <div className="w-full bg-blue-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${(uploadProgress.current / uploadProgress.total) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />

        {/* Images Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
          {images.map((image) => (
            <div
              key={image.id}
              className="relative aspect-square bg-white rounded-2xl overflow-hidden shadow-lg group"
            >
              <img
                src={image.previewUrl}
                alt="Preview"
                className="w-full h-full object-cover"
              />

              {/* Loading overlay */}
              {image.loading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm">
                  <Loader2 className="w-8 h-8 text-white animate-spin" />
                </div>
              )}

              {/* Uploading overlay */}
              {image.uploading && (
                <div className="absolute inset-0 bg-blue-500/60 flex items-center justify-center backdrop-blur-sm">
                  <Loader2 className="w-8 h-8 text-white animate-spin" />
                </div>
              )}

              {/* Uploaded badge */}
              {image.uploaded && (
                <div className="absolute inset-0 bg-green-500/20 flex items-center justify-center">
                  <div className="bg-green-500 rounded-full p-2">
                    <CheckCircle2 className="w-8 h-8 text-white" />
                  </div>
                </div>
              )}

              {/* Error badge */}
              {image.error && (
                <div className="absolute inset-0 bg-red-500/20 flex flex-col items-center justify-center p-2">
                  <div className="bg-red-500 rounded-full p-2 mb-2">
                    <AlertCircle className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-xs text-red-900 font-semibold text-center">{image.error}</p>
                </div>
              )}

              {/* Delete button */}
              {!image.uploading && !image.uploaded && (
                <button
                  onClick={() => removeImage(image.id)}
                  className="absolute top-2 right-2 bg-white/90 hover:bg-red-500 text-gray-700 hover:text-white p-2 rounded-full shadow-lg transition-all duration-200"
                  title="हटाएं"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              {/* File size */}
              {image.compressedBase64 && !image.loading && (
                <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs px-2 py-1 rounded">
                  {formatFileSize(image.compressedSize)}
                </div>
              )}
            </div>
          ))}

          {/* Add more button */}
          <button
            onClick={triggerFileInput}
            disabled={uploadingAll}
            className="aspect-square bg-gradient-to-br from-blue-100 to-blue-200 rounded-2xl flex flex-col items-center justify-center shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border-2 border-dashed border-blue-300"
          >
            <Plus className="w-12 h-12 text-blue-600 mb-2" />
            <p className="text-blue-900 font-semibold text-sm">फोटो जोड़ें</p>
          </button>
        </div>

        {/* Action Buttons */}
        {images.length > 0 && (
          <div className="space-y-3">
            <button
              onClick={uploadAllImages}
              disabled={uploadingAll || stats.pending === 0}
              className="w-full bg-gradient-to-r from-green-600 to-green-700 text-white py-4 px-6 rounded-xl font-semibold hover:from-green-700 hover:to-green-800 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3"
            >
              {uploadingAll ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  अपलोड हो रहा है... ({uploadProgress.current}/{uploadProgress.total})
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  {stats.pending} फोटो अपलोड करें
                </>
              )}
            </button>

            <button
              onClick={resetAll}
              disabled={uploadingAll}
              className="w-full bg-gradient-to-r from-gray-600 to-gray-700 text-white py-3 px-6 rounded-xl font-semibold hover:from-gray-700 hover:to-gray-800 transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              सभी हटाएं
            </button>
          </div>
        )}

        {/* Instructions */}
        <div className="mt-6 bg-white/80 backdrop-blur-sm border border-blue-200 rounded-2xl p-5 shadow-sm">
          <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
            <Camera className="w-5 h-5" />
            फोटोग्राफी टिप्स:
          </h3>
          <ul className="text-sm text-blue-800 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>एक बार में कई फोटो चुन सकते हैं</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>अच्छी रोशनी सुनिश्चित करें</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>पूरे फॉर्म को स्पष्ट रूप से कैप्चर करें</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 mt-0.5">•</span>
              <span>अपलोड से पहले सभी फोटो की जांच करें</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
