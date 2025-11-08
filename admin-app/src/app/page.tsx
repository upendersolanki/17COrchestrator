'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, FileText, Shield, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function HomePage() {
  const router = useRouter();

  // Determine upload form URL based on environment
  const uploadFormUrl = typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:3002/form17C'
    : 'https://incshakti.com/form17C';

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-6 w-6 text-blue-600" />
            <h1 className="text-xl font-bold text-gray-900">Form 17C</h1>
          </div>
          <Button
            variant="outline"
            onClick={() => router.push('/login')}
            className="gap-2"
          >
            <Shield className="h-4 w-4" />
            Admin Login
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-12 md:py-20">
        <div className="max-w-4xl mx-auto">
          {/* Hero Section */}
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Form 17C Submission Portal
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Upload and manage Form 17C documents for election monitoring
            </p>
          </div>

          {/* Upload Form Card */}
          <Card className="bg-gradient-to-r from-blue-600 to-indigo-600 border-0 shadow-xl mb-12">
            <CardContent className="p-8 md:p-12">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div className="space-y-3 text-white">
                  <div className="flex items-center gap-2">
                    <Upload className="h-6 w-6" />
                    <h3 className="text-2xl font-bold">
                      Submit Form 17C
                    </h3>
                  </div>
                  <p className="text-blue-100 text-lg">
                    Use the mobile-friendly interface to upload Form 17C documents for your booth.
                    The upload form is optimized for booth operators to quickly capture and submit
                    forms from the field.
                  </p>
                  <div className="flex items-start gap-2 pt-2">
                    <div className="mt-0.5">
                      <div className="h-2 w-2 bg-blue-200 rounded-full"></div>
                    </div>
                    <p className="text-sm text-blue-100">
                      Mobile-optimized interface for quick uploads
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5">
                      <div className="h-2 w-2 bg-blue-200 rounded-full"></div>
                    </div>
                    <p className="text-sm text-blue-100">
                      Secure document submission and verification
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5">
                      <div className="h-2 w-2 bg-blue-200 rounded-full"></div>
                    </div>
                    <p className="text-sm text-blue-100">
                      Real-time status tracking
                    </p>
                  </div>
                </div>
                <a
                  href={uploadFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-shrink-0"
                >
                  <Button
                    size="lg"
                    className="w-full md:w-auto bg-white text-blue-600 hover:bg-blue-50 shadow-lg text-lg px-8 py-6"
                  >
                    <ExternalLink className="h-5 w-5 mr-2" />
                    Open Upload Form
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>

          {/* Info Cards */}
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="border-2 hover:border-blue-200 transition-colors">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Upload className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-gray-900 mb-2">
                      For Booth Operators
                    </h3>
                    <p className="text-gray-600 text-sm">
                      Click the "Open Upload Form" button above to access the mobile-friendly
                      interface for submitting Form 17C documents.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 hover:border-indigo-200 transition-colors">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-indigo-100 rounded-lg">
                    <Shield className="h-6 w-6 text-indigo-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-gray-900 mb-2">
                      For Administrators
                    </h3>
                    <p className="text-gray-600 text-sm">
                      Use the "Admin Login" button in the header to access the administrative
                      dashboard for monitoring and verification.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white/80 backdrop-blur-sm mt-20">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-gray-600">
          <p>Form 17C Election Monitoring System</p>
        </div>
      </footer>
    </div>
  );
}
