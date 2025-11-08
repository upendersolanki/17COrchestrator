'use client';

import { useQuery } from '@tanstack/react-query';
import { useSearchParams, useRouter } from 'next/navigation';
import { dashboardApi } from '@/lib/api';
import type { DashboardStatsDto as DashboardStats } from '@shared/types/dto.types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';

export default function ACSubmissionsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sortType = searchParams.get('sort') || 'top'; // 'top' or 'least'

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardApi.getStats,
    staleTime: 30000,
  });

  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  // Helper function to get color based on submission percentage
  const getPercentageColor = (percentage: number) => {
    if (percentage > 80) {
      return {
        cardBg: 'border-green-200 bg-green-50/50 hover:bg-green-50 hover:border-green-300',
        badgeBg: 'bg-green-200 text-green-800',
        progressBg: 'bg-green-600'
      };
    } else if (percentage < 50) {
      return {
        cardBg: 'border-red-200 bg-red-50/50 hover:bg-red-50 hover:border-red-300',
        badgeBg: 'bg-red-200 text-red-800',
        progressBg: 'bg-red-600'
      };
    } else {
      return {
        cardBg: 'border-yellow-200 bg-yellow-50/50 hover:bg-yellow-50 hover:border-yellow-300',
        badgeBg: 'bg-yellow-200 text-yellow-800',
        progressBg: 'bg-yellow-600'
      };
    }
  };

  // Sort ACs by submission percentage
  const sortedACs = stats?.ac_stats
    ?.slice()
    .sort((a, b) =>
      sortType === 'top'
        ? b.submission_percentage - a.submission_percentage
        : a.submission_percentage - b.submission_percentage
    );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link href="/dashboard">
            <button className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 mb-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </button>
          </Link>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            {sortType === 'top' ? (
              <>
                <TrendingUp className="h-8 w-8 text-green-600" />
                Top Submissions
              </>
            ) : (
              <>
                <TrendingDown className="h-8 w-8 text-red-600" />
                Least Submissions
              </>
            )}
          </h1>
          <p className="text-gray-600 mt-1">
            {sortType === 'top' ? 'Assembly Constituencies sorted by highest submission percentage' : 'Assembly Constituencies sorted by lowest submission percentage'}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => router.push('/ac-submissions?sort=top')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              sortType === 'top'
                ? 'bg-green-100 text-green-700 border-2 border-green-300'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Top Submissions
          </button>
          <button
            onClick={() => router.push('/ac-submissions?sort=least')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              sortType === 'least'
                ? 'bg-red-100 text-red-700 border-2 border-red-300'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Least Submissions
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      )}

      {/* AC List */}
      {!isLoading && sortedACs && (
        <Card>
          <CardHeader>
            <CardTitle>
              {sortedACs.length} Assembly Constituencies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {sortedACs.map((ac, index) => {
                const colors = getPercentageColor(ac.submission_percentage);

                return (
                  <Link key={ac.ac_number} href={`/booths?ac=${ac.ac_id}`}>
                    <div
                      className={`flex items-center justify-between p-4 rounded-lg border-2 transition-all cursor-pointer ${colors.cardBg}`}
                    >
                      <div className="flex items-center gap-4 flex-1">
                        <span
                          className={`flex items-center justify-center w-10 h-10 rounded-full font-bold text-sm ${colors.badgeBg}`}
                        >
                          {index + 1}
                        </span>

                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-lg">
                              AC-{ac.ac_number}
                            </h3>
                            <span className="text-gray-400">|</span>
                            <p className="text-gray-700 font-medium">
                              {ac.ac_name}
                            </p>
                          </div>
                          <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
                            <span>
                              Total Booths: <span className="font-semibold">{ac.total_booths}</span>
                            </span>
                            <span>
                              Submitted: <span className="font-semibold text-blue-600">{ac.submitted_booths}</span>
                            </span>
                            <span>
                              Verified: <span className="font-semibold text-green-600">{ac.verified_booths}</span>
                            </span>
                            <span>
                              Pending: <span className="font-semibold text-orange-600">{ac.total_booths - ac.submitted_booths}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <Badge
                          variant="outline"
                          className={`text-base font-bold px-4 py-1.5 ${colors.badgeBg}`}
                        >
                          {formatPercentage(ac.submission_percentage)}
                        </Badge>
                        <div className="w-48 bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${colors.progressBg}`}
                            style={{ width: `${Math.min(ac.submission_percentage, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* No Data */}
      {!isLoading && (!sortedACs || sortedACs.length === 0) && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">No data available</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
