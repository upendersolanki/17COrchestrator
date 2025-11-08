'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { dashboardApi, acsApi } from '@/lib/api';
import { formatPercentage, cn } from '@/lib/utils';
import type { DashboardStatsDto } from '@shared/types/dto.types';
import type { AC } from '@shared/types/entities.types';
import {
  ArrowUpRight,
  ArrowDownRight,
  AlertCircle,
  CheckCircle2,
  Building2,
  MapPin,
  TrendingUp,
  TrendingDown,
  Activity,
  X,
  MessageSquare,
  Send,
  Clock
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent
} from '@/components/ui/chart';
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line } from 'recharts';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function DashboardPage() {
  const router = useRouter();

  // Filter states
  const [stateFilter, setStateFilter] = useState<string>('');
  const [dateInput, setDateInput] = useState<string>('');
  const [electionDateFilter, setElectionDateFilter] = useState<string>('');

  // Fetch ACs for state dropdown
  const { data: acs = [] } = useQuery<AC[]>({
    queryKey: ['acs'],
    queryFn: acsApi.getAll,
  });

  // Compute unique states from ACs
  const uniqueStates = useMemo(() => {
    if (!acs) return [];
    const states = [...new Set(acs.map(ac => ac.state).filter(Boolean))];
    return states.sort();
  }, [acs]);

  // Debounce date filter (shorter delay for date picker)
  useEffect(() => {
    const timer = setTimeout(() => {
      setElectionDateFilter(dateInput);
    }, 300); // Wait 300ms after user selects date

    return () => clearTimeout(timer);
  }, [dateInput]);

  const { data: stats, isLoading, error } = useQuery({
    queryKey: ['dashboard-stats', stateFilter, electionDateFilter],
    queryFn: () => dashboardApi.getStats({
      state: stateFilter || undefined,
      election_date: electionDateFilter || undefined,
    }),
    refetchInterval: 60000, // Refresh every 60 seconds
    staleTime: 30000, // Consider data fresh for 30 seconds
  });

  // Clear filters function
  const clearFilters = () => {
    setStateFilter('');
    setDateInput('');
    setElectionDateFilter('');
  };

  const hasActiveFilters = stateFilter || dateInput;

  // Helper function to get color based on submission percentage
  const getPercentageColor = (percentage: number) => {
    if (percentage > 80) {
      return {
        bg: 'bg-green-50 dark:bg-green-950',
        text: 'text-green-700 dark:text-green-300',
        border: 'border-green-200',
        badgeBg: 'bg-green-100 dark:bg-green-900'
      };
    } else if (percentage < 50) {
      return {
        bg: 'bg-red-50 dark:bg-red-950',
        text: 'text-red-700 dark:text-red-300',
        border: 'border-red-200',
        badgeBg: 'bg-red-100 dark:bg-red-900'
      };
    } else {
      return {
        bg: 'bg-yellow-50 dark:bg-yellow-950',
        text: 'text-yellow-700 dark:text-yellow-300',
        border: 'border-yellow-200',
        badgeBg: 'bg-yellow-100 dark:bg-yellow-900'
      };
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-4 w-[100px]" />
                <Skeleton className="h-4 w-4 rounded" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-[60px] mb-2" />
                <Skeleton className="h-3 w-[140px]" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-[200px]" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Failed to load dashboard data
          </CardTitle>
          <CardDescription>
            Please try refreshing the page or contact support if the problem persists.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Prepare chart data
  const submissionData = [
    { name: 'Submitted', value: stats?.submitted_booths || 0, color: 'hsl(142, 76%, 36%)' },
    { name: 'Pending', value: stats?.pending_booths || 0, color: 'hsl(48, 96%, 53%)' },
  ];

  const verificationData = [
    { name: 'Verified', value: stats?.verified_booths || 0, color: 'hsl(221, 83%, 53%)' },
    { name: 'Unverified', value: (stats?.submitted_booths || 0) - (stats?.verified_booths || 0), color: 'hsl(215, 20%, 65%)' },
  ];

  // Mock trend data (in production, this would come from the API)
  const trendData = [
    { value: 65 }, { value: 70 }, { value: 68 }, { value: 75 }, { value: 82 }, { value: 88 }, { value: stats?.submission_percentage || 0 }
  ];

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="state-filter">State</Label>
              <select
                id="state-filter"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">All States</option>
                {uniqueStates.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date-filter">Election Date</Label>
              <div onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
                <input
                  id="date-filter"
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
            </div>
            <div className="flex items-end">
              {hasActiveFilters && (
                <Button
                  variant="outline"
                  onClick={clearFilters}
                  className="w-full"
                >
                  <X className="h-4 w-4 mr-2" />
                  Clear Filters
                </Button>
              )}
            </div>
          </div>
          {hasActiveFilters && (
            <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
              <Activity className="h-4 w-4" />
              <span>
                Showing filtered results
                {stateFilter && ` for ${stateFilter}`}
                {dateInput && ` on ${(() => {
                  const [year, month, day] = dateInput.split('-');
                  return `${month}/${day}/${year}`;
                })()}`}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {/* Assembly Constituencies */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Assembly Constituencies</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total_acs || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Total constituencies
            </p>
          </CardContent>
        </Card>

        {/* Total Booths */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Booths</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total_booths || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Across all constituencies
            </p>
          </CardContent>
        </Card>

        {/* Submitted */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Submitted</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.submitted_booths || 0}</div>
            <div className="flex items-center gap-2 mt-1">
              <Progress value={stats?.submission_percentage || 0} className="h-1 flex-1" />
              <span className="text-xs font-medium text-green-600">
                {formatPercentage(stats?.submission_percentage)}
              </span>
            </div>
            {stats?.recent_submissions > 0 && (
              <div className="flex items-center gap-1 mt-2">
                <TrendingUp className="h-3 w-3 text-green-600" />
                <span className="text-xs text-muted-foreground">
                  {stats.submission_change !== null && stats.submission_change > 0
                    ? `+${stats.submission_change}% in last 24h (${stats.recent_submissions} new)`
                    : `${stats.recent_submissions} new in last 24h`
                  }
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.pending_booths || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Awaiting submission
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Analytics Row - 4 Cards */}
      <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
        {/* Submission Status Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submission Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center h-[260px] relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={submissionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {submissionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                <div className="text-3xl font-bold text-gray-900">{stats?.total_booths || 0}</div>
                <div className="text-sm text-muted-foreground">Total</div>
              </div>
            </div>
            <div className="flex flex-col gap-2 mt-3">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'hsl(142, 76%, 36%)' }} />
                <span className="text-xs text-muted-foreground">Submitted: {stats?.submitted_booths || 0}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'hsl(48, 96%, 53%)' }} />
                <span className="text-xs text-muted-foreground">Pending: {stats?.pending_booths || 0}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Verification Status Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verification Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center h-[260px] relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={verificationData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {verificationData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                <div className="text-3xl font-bold text-gray-900">{stats?.submitted_booths || 0}</div>
                <div className="text-sm text-muted-foreground">Submitted</div>
              </div>
            </div>
            <div className="flex flex-col gap-2 mt-3">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'hsl(221, 83%, 53%)' }} />
                <span className="text-xs text-muted-foreground">Verified: {stats?.verified_booths || 0}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'hsl(215, 20%, 65%)' }} />
                <span className="text-xs text-muted-foreground">Unverified: {(stats?.submitted_booths || 0) - (stats?.verified_booths || 0)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Top Submissions Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-600" />
                Top Submissions
              </div>
              <Link href="/ac-submissions?sort=top">
                <button className="text-xs px-2 py-1 bg-green-100 hover:bg-green-200 text-green-700 rounded transition-colors">
                  View All
                </button>
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {stats?.ac_stats
                ?.slice()
                .sort((a: DashboardStatsDto['ac_stats'][number], b: DashboardStatsDto['ac_stats'][number]) => b.submission_percentage - a.submission_percentage)
                .slice(0, 8)
                .map((ac: DashboardStatsDto['ac_stats'][number], index: number) => {
                  const colors = getPercentageColor(ac.submission_percentage);
                  return (
                    <div
                      key={ac.ac_number}
                      onClick={() => router.push(`/booths?ac=${ac.ac_id}`)}
                      className="flex items-center justify-between px-2 py-1.5 rounded border bg-card hover:bg-accent/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className={`flex items-center justify-center w-5 h-5 rounded-full ${colors.badgeBg} ${colors.text} font-semibold text-xs flex-shrink-0`}>
                          {index + 1}
                        </span>
                        <span className="font-medium text-xs truncate">
                          AC-{ac.ac_number}: {ac.ac_name} ({ac.submitted_booths}/{ac.total_booths})
                        </span>
                      </div>
                      <Badge variant="outline" className={`${colors.bg} ${colors.text} ${colors.border} text-xs ml-2 px-2 py-0.5 flex-shrink-0`}>
                        {formatPercentage(ac.submission_percentage)}
                      </Badge>
                    </div>
                  );
                }) || <p className="text-xs text-muted-foreground text-center py-4">No data</p>}
            </div>
          </CardContent>
        </Card>

        {/* Least Submissions Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-600" />
                Least Submissions
              </div>
              <Link href="/ac-submissions?sort=least">
                <button className="text-xs px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded transition-colors">
                  View All
                </button>
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {stats?.ac_stats
                ?.slice()
                .sort((a: DashboardStatsDto['ac_stats'][number], b: DashboardStatsDto['ac_stats'][number]) => a.submission_percentage - b.submission_percentage)
                .slice(0, 8)
                .map((ac: DashboardStatsDto['ac_stats'][number], index: number) => {
                  const colors = getPercentageColor(ac.submission_percentage);
                  return (
                    <div
                      key={ac.ac_number}
                      onClick={() => router.push(`/booths?ac=${ac.ac_id}`)}
                      className="flex items-center justify-between px-2 py-1.5 rounded border bg-card hover:bg-accent/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className={`flex items-center justify-center w-5 h-5 rounded-full ${colors.badgeBg} ${colors.text} font-semibold text-xs flex-shrink-0`}>
                          {index + 1}
                        </span>
                        <span className="font-medium text-xs truncate">
                          AC-{ac.ac_number}: {ac.ac_name} ({ac.submitted_booths}/{ac.total_booths})
                        </span>
                      </div>
                      <Badge variant="outline" className={`${colors.bg} ${colors.text} ${colors.border} text-xs ml-2 px-2 py-0.5 flex-shrink-0`}>
                        {formatPercentage(ac.submission_percentage)}
                      </Badge>
                    </div>
                  );
                }) || <p className="text-xs text-muted-foreground text-center py-4">No data</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SMS Statistics */}
      <Card>
        <CardHeader>
          <CardTitle>SMS Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-2 p-4 border rounded-lg bg-blue-50 dark:bg-blue-950 border-blue-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900 dark:text-blue-100">SMS Sent</span>
                <Send className="h-4 w-4 text-blue-600" />
              </div>
              <div className="text-3xl font-bold text-blue-900 dark:text-blue-100">
                {stats?.sms_stats?.sent || 0}
              </div>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Successfully sent
              </p>
            </div>

            <div className="flex flex-col gap-2 p-4 border rounded-lg bg-green-50 dark:bg-green-950 border-green-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-green-900 dark:text-green-100">SMS Delivered</span>
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              </div>
              <div className="text-3xl font-bold text-green-900 dark:text-green-100">
                {stats?.sms_stats?.delivered || 0}
              </div>
              <p className="text-xs text-green-700 dark:text-green-300">
                Confirmed delivered
              </p>
            </div>

            <div className="flex flex-col gap-2 p-4 border rounded-lg bg-red-50 dark:bg-red-950 border-red-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-red-900 dark:text-red-100">SMS Failed</span>
                <AlertCircle className="h-4 w-4 text-red-600" />
              </div>
              <div className="text-3xl font-bold text-red-900 dark:text-red-100">
                {stats?.sms_stats?.failed || 0}
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="destructive" className="text-xs">Failed</Badge>
                <p className="text-xs text-red-700 dark:text-red-300">
                  Requires attention
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
