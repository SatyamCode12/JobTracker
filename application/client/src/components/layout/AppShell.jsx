import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  Bookmark,
  Calendar,
  FileText,
  Award,
  XCircle,
  Settings,
  Trash2,
  Plus,
  Menu,
  X,
  FolderKanban,
} from 'lucide-react';
import { Button } from '../ui';
import { NotificationBell } from './NotificationBell';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/applications', label: 'Applications', icon: Briefcase },
      { to: '/wishlist', label: 'Opportunity Wishlist', icon: Bookmark },
      { to: '/calendar', label: 'Follow-up Calendar', icon: Calendar },
    ],
  },
  {
    label: 'Management',
    items: [
      { to: '/resumes', label: 'Resume Library', icon: FileText },
      { to: '/offers', label: 'Offers', icon: Award },
      { to: '/rejections', label: 'Rejections', icon: XCircle },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/trash', label: 'Trash', icon: Trash2 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES = {
  '/': 'Dashboard',
  '/applications': 'Applications',
  '/wishlist': 'Opportunity Wishlist',
  '/calendar': 'Follow-up Calendar',
  '/resumes': 'Resume Library',
  '/offers': 'Offers',
  '/rejections': 'Rejections',
  '/trash': 'Trash',
  '/settings': 'Settings',
};

export function AppShell({ children, onQuickAdd, onOpenApplication }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const title = ROUTE_TITLES[location.pathname] || 'My Job Manager';

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="sidebar-brand-mark" aria-hidden="true">
            <FolderKanban size={15} />
          </span>
          <span style={{ flex: 1 }}>My Job Manager</span>
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} />
          </Button>
        </div>

        <div className="sidebar-quick-add">
          <Button variant="primary" fullWidth onClick={() => { setSidebarOpen(false); onQuickAdd?.(); }}>
            <Plus size={15} /> Quick Add
          </Button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              <div className="nav-group-items">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          Local-first • INR • Single-user
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <Button
              variant="outline"
              size="icon"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={16} />
            </Button>
            <span className="topbar-title">{title}</span>
          </div>

          <div className="topbar-actions">
            <Button variant="outline" size="sm" onClick={onQuickAdd}>
              <Plus size={14} /> Quick Add
            </Button>
            <NotificationBell onOpenApplication={onOpenApplication} />
          </div>
        </header>

        <main className="page-container">{children}</main>
      </div>
    </div>
  );
}
