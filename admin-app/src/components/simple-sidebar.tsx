'use client';

import {
  LayoutDashboard,
  Building2,
  MapPin,
  Users,
  MessageSquare,
  FileText,
  Settings as SettingsIcon,
  LogOut,
  ChevronDown,
  ChevronRight,
  UserCog,
  Globe,
  Send,
  FileType,
  UserPlus,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout, getUser } from '@/lib/auth';
import { useState, useEffect } from 'react';

export function SimpleSidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [dataManagementOpen, setDataManagementOpen] = useState(true);
  const [smsManagementOpen, setSmsManagementOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(true);

  useEffect(() => {
    setUser(getUser());
  }, []);

  const isActive = (path: string) => pathname === path;

  return (
    <div className="flex h-screen w-64 flex-col bg-white border-r border-gray-200">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 h-16 border-b border-gray-200">
        <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center shadow-sm">
          <LayoutDashboard className="h-5 w-5 text-white" />
        </div>
        <div className="flex flex-col">
          <span className="font-bold text-base tracking-tight text-gray-900">FORM 17C</span>
        </div>
      </div>

      {/* Menu Content */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {/* Main Menu Section */}
        <div className="mb-6">
          <nav className="space-y-1">
            <Link
              href="/dashboard"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive('/dashboard')
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <LayoutDashboard className="h-5 w-5" />
              <span>Dashboard</span>
            </Link>
          </nav>
        </div>

        {/* Data Management Section (Collapsible) */}
        <div className="mb-6">
          <button
            onClick={() => setDataManagementOpen(!dataManagementOpen)}
            className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
          >
            <span>DATA MANAGEMENT</span>
            {dataManagementOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          {dataManagementOpen && (
            <nav className="space-y-1">
              <Link
                href="/acs"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/acs')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Building2 className="h-5 w-5" />
                <span>ACs</span>
              </Link>

              <Link
                href="/booths"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/booths')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <MapPin className="h-5 w-5" />
                <span>Polling Booths</span>
              </Link>

              <Link
                href="/contacts"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/contacts')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Users className="h-5 w-5" />
                <span>Contacts</span>
              </Link>
            </nav>
          )}
        </div>

        {/* SMS Management Section (Collapsible) */}
        <div className="mb-6">
          <button
            onClick={() => setSmsManagementOpen(!smsManagementOpen)}
            className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
          >
            <span>SMS MANAGEMENT</span>
            {smsManagementOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          {smsManagementOpen && (
            <nav className="space-y-1">
              <Link
                href="/sms/templates"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname.startsWith('/sms/templates')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <FileType className="h-5 w-5" />
                <span>Templates</span>
              </Link>

              <Link
                href="/sms/contacts"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname.startsWith('/sms/contacts')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <UserPlus className="h-5 w-5" />
                <span>SMS Contacts</span>
              </Link>

              <Link
                href="/sms/campaigns"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname.startsWith('/sms/campaigns')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Send className="h-5 w-5" />
                <span>Campaigns</span>
              </Link>

              <Link
                href="/sms/rules"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname.startsWith('/sms/rules')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Zap className="h-5 w-5" />
                <span>Automation Rules</span>
              </Link>

              <Link
                href="/sms"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/sms')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <MessageSquare className="h-5 w-5" />
                <span>SMS Logs</span>
              </Link>
            </nav>
          )}
        </div>

        {/* Settings Section */}
        <div className="mb-6">
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
          >
            <span>SETTINGS</span>
            {settingsOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          {settingsOpen && (
            <nav className="space-y-1">
              <Link
                href="/settings"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/settings')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <SettingsIcon className="h-5 w-5" />
                <span>General</span>
              </Link>

              <Link
                href="/users"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive('/users')
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <UserCog className="h-5 w-5" />
                <span>User Management</span>
              </Link>
            </nav>
          )}
        </div>
      </div>

      {/* Footer - User Profile */}
      <div className="border-t border-gray-200 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
              <span className="text-white text-sm font-bold">
                {user?.name?.charAt(0).toUpperCase() || 'A'}
              </span>
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-medium truncate text-gray-900">
                {user?.name || 'Admin'}
              </span>
              <span className="text-xs text-gray-500 capitalize">
                {user?.role || 'administrator'}
              </span>
            </div>
          </div>
          <button
            onClick={logout}
            className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors flex-shrink-0"
            title="Logout"
          >
            <LogOut className="h-4 w-4 text-gray-600" />
          </button>
        </div>
      </div>
    </div>
  );
}
