'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isAuthenticated } from '@/lib/auth';
import { SimpleSidebar } from '@/components/simple-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!isAuthenticated()) {
      router.push('/login');
    }
  }, [router]);

  if (!mounted) {
    return null;
  }

  if (!isAuthenticated()) {
    return null;
  }

  return (
    <div className="flex h-screen w-full bg-gray-50 dark:bg-gray-950">
      <SimpleSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <div className="flex h-16 items-center gap-4 px-6">
            <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              <span className="inline-block animate-pulse text-red-600 mr-1.5 text-2xl font-bold">LIVE</span>
              Dashboard
            </h1>
            {/* Right side actions */}
            <div className="flex items-center gap-2 ml-auto">
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-950">
          <div className="container mx-auto p-6 max-w-[1600px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
