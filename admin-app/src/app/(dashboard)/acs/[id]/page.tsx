'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { acsApi } from '@/lib/api';
import { Loader2, ArrowLeft, MapPin, Calendar, Clock, Building2 } from 'lucide-react';
import Link from 'next/link';

export default function ACDetailPage() {
  const params = useParams();
  const router = useRouter();
  const acId = params.id as string;

  const { data: ac, isLoading, error } = useQuery({
    queryKey: ['ac', acId],
    queryFn: () => acsApi.getOne(acId),
  });

  const { data: stats } = useQuery({
    queryKey: ['ac-stats', acId],
    queryFn: () => acsApi.getStats(acId),
    enabled: !!acId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (error || !ac) {
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <Building2 className="w-16 h-16 text-gray-400 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">AC Not Found</h2>
        <p className="text-gray-600 mb-4">The requested Assembly Constituency could not be found.</p>
        <button
          onClick={() => router.push('/acs')}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to ACs
        </button>
      </div>
    );
  }

  const submissionRate = stats?.total_booths > 0
    ? Math.round((stats.submitted_booths / stats.total_booths) * 100)
    : 0;
  const verificationRate = stats?.total_booths > 0
    ? Math.round((stats.verified_booths / stats.total_booths) * 100)
    : 0;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center gap-4 mb-4">
          <button
            onClick={() => router.push('/acs')}
            className="text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900">
              {ac.ac_name} ({ac.ac_number})
            </h1>
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                {ac.district || 'No District'}
              </div>
              {ac.election_date && (
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {(() => {
                    const [year, month, day] = ac.election_date.split('-');
                    return `${month}/${day}/${year}`;
                  })()}
                </div>
              )}
              {ac.election_start_time && ac.election_end_time && (
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {ac.election_start_time} - {ac.election_end_time}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="text-sm text-gray-600 mb-1">Total Booths</div>
            <div className="text-2xl font-bold text-gray-900">{stats?.total_booths || 0}</div>
          </div>
          <div className="bg-blue-50 rounded-lg p-4">
            <div className="text-sm text-blue-600 mb-1">Submitted</div>
            <div className="text-2xl font-bold text-blue-900">{stats?.submitted_booths || 0}</div>
            <div className="text-xs text-blue-600 mt-1">{submissionRate}%</div>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <div className="text-sm text-green-600 mb-1">Verified</div>
            <div className="text-2xl font-bold text-green-900">{stats?.verified_booths || 0}</div>
            <div className="text-xs text-green-600 mt-1">{verificationRate}%</div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-4">
            <div className="text-sm text-yellow-600 mb-1">Pending</div>
            <div className="text-2xl font-bold text-yellow-900">
              {(stats?.total_booths || 0) - (stats?.submitted_booths || 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto bg-gray-50 p-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Polling Booths</h2>
            <Link
              href={`/booths?ac=${acId}`}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              View All Booths →
            </Link>
          </div>
          <p className="text-gray-600">
            This AC has {stats?.total_booths || 0} polling booths.
            Click "View All Booths" to see the complete list and manage booth submissions.
          </p>
        </div>
      </div>
    </div>
  );
}
