import React from 'react';
import { 
  Home, 
  Search, 
  Compass, 
  Film, 
  MessageSquare, 
  Heart, 
  PlusSquare, 
  User, 
  UserPlus,
  Settings
} from 'lucide-react';
import { UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: UserProfile | null;
  unreadMessagesCount: number;
  unreadNotificationsCount: number;
  onOpenCreate: () => void;
  onOpenCreateAccount: () => void;
  onOpenLogin: () => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  currentUser,
  unreadMessagesCount,
  unreadNotificationsCount,
  onOpenCreate,
  onOpenCreateAccount,
  onOpenLogin
}: SidebarProps) {
  const menuItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'reels', label: 'Reels', icon: Film },
    { 
      id: 'messages', 
      label: 'Messages', 
      icon: MessageSquare,
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined 
    },
    { 
      id: 'notifications', 
      label: 'Notifications', 
      icon: Heart,
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined 
    },
    { id: 'create', label: 'Create', icon: PlusSquare, action: true },
    { id: 'profile', label: 'Profile', icon: User, profileAvatar: true },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <>
      {/* Desktop Sidebar: Visible on md screens and above */}
      <aside 
        id="desktop-sidebar"
        className="hidden md:flex flex-col fixed top-0 left-0 h-screen w-16 xl:w-60 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black p-3 pt-8 pb-6 transition-all duration-300 z-30"
      >
        {/* Chatmat Brand Logo (opens Login screen) */}
        <button
          type="button"
          id="sidebar-logo-container"
          aria-label="Open Chatmat Login"
          className="flex items-center justify-center xl:justify-start gap-3 px-1 xl:px-3 mb-10 cursor-pointer text-left rounded-xl py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
          onClick={onOpenLogin}
        >
          <img
            src="/assets/aistudio/Glossy_Chatmat_Colourful_Brush_Logo_8b219347.jpg"
            alt="Chatmat logo"
            id="sidebar-logo-icon"
            className="h-9 w-9 rounded-xl object-cover shrink-0 shadow-sm"
          />
          <span 
            id="sidebar-logo-text"
            className="hidden xl:block font-serif text-3xl font-bold leading-tight bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 bg-clip-text text-transparent select-none"
          >
            Chatmat
          </span>
        </button>

        {/* Navigation Menus */}
        <nav className="flex-1 space-y-2" id="sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id || (item.id === 'create' && activeTab === 'create-post');
            
            return (
              <button
                key={item.id}
                id={`sidebar-item-${item.id}`}
                onClick={() => {
                  if (item.action) {
                    onOpenCreate();
                  } else {
                    setActiveTab(item.id);
                  }
                }}
                className={`w-full flex items-center gap-4 p-3 rounded-xl transition-all duration-200 text-left select-none group relative
                  ${isActive 
                    ? 'font-bold bg-zinc-100 dark:bg-zinc-900 text-black dark:text-white' 
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 hover:text-black dark:hover:text-white'
                  }
                `}
              >
                {item.profileAvatar ? (
                  <div className={`relative h-6 w-6 rounded-full overflow-hidden border shrink-0 transition-transform duration-200 group-hover:scale-105 bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center
                    ${isActive ? 'border-purple-600' : 'border-zinc-300 dark:border-zinc-700'}
                  `}>
                    {currentUser?.avatar ? (
                      <img 
                        src={currentUser.avatar} 
                        alt={currentUser.username} 
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : currentUser ? (
                      <span className="text-[10px] font-bold text-zinc-700 dark:text-zinc-200">
                        {currentUser.username.charAt(0).toUpperCase()}
                      </span>
                    ) : (
                      <User className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" />
                    )}
                  </div>
                ) : (
                  <div className="relative shrink-0 transition-transform duration-200 group-hover:scale-110">
                    <Icon className={`h-6 w-6 ${isActive ? 'stroke-[2.5px]' : 'stroke-[2px]'}`} />
                    {item.badge !== undefined && (
                      <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center border-2 border-white dark:border-black animate-pulse">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </div>
                )}
                
                <span className="hidden xl:block text-sm font-medium transition-all duration-200">
                  {item.label}
                </span>

                {/* Tooltip for collapsed mode */}
                <span className="xl:hidden absolute left-14 bg-black text-white text-xs px-2 py-1 rounded opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap z-50">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Footer / Android Install & Create Account Action */}
        <div className="mt-auto pt-4 border-t border-zinc-100 dark:border-zinc-900 space-y-1" id="sidebar-footer">
          <PWAInstallButton variant="sidebar" />
          <button 
            id="sidebar-create-account-btn"
            className="w-full min-h-[44px] flex items-center gap-4 p-3 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/30 text-zinc-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 transition-colors group cursor-pointer"
            onClick={onOpenCreateAccount}
          >
            <UserPlus className="h-6 w-6 shrink-0 transition-transform duration-200 group-hover:scale-110" />
            <span className="hidden xl:block text-sm font-medium">Create Account</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar: Visible on screens below md */}
      <nav 
        id="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black flex items-center justify-around px-2 z-30"
      >
        {['home', 'explore', 'create', 'reels', 'messages', 'profile']
          .map((id) => menuItems.find((item) => item.id === id))
          .filter((item): item is (typeof menuItems)[number] => Boolean(item))
          .map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id || (item.id === 'create' && activeTab === 'create-post');

            return (
              <button
                key={item.id}
                type="button"
                id={`mobile-nav-item-${item.id}`}
                aria-label={item.label}
                onClick={() => {
                  if (item.action) {
                    onOpenCreate();
                  } else {
                    setActiveTab(item.id);
                  }
                }}
                className={`flex flex-col items-center justify-center p-2 min-w-[44px] min-h-[44px] relative cursor-pointer ${isActive ? 'text-black dark:text-white' : 'text-zinc-400'}`}
              >
                {item.profileAvatar ? (
                  <div className={`h-6 w-6 rounded-full overflow-hidden border bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center
                    ${isActive ? 'border-purple-600 border-2' : 'border-zinc-300 dark:border-zinc-700'}
                  `}>
                    {currentUser?.avatar ? (
                      <img 
                        src={currentUser.avatar} 
                        alt={currentUser.username} 
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : currentUser ? (
                      <span className="text-[10px] font-bold text-zinc-700 dark:text-zinc-200">
                        {currentUser.username.charAt(0).toUpperCase()}
                      </span>
                    ) : (
                      <User className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" />
                    )}
                  </div>
                ) : (
                  <Icon className={`h-6 w-6 ${isActive ? 'stroke-[2.5px]' : 'stroke-[2px]'}`} />
                )}
                {item.badge !== undefined && (
                  <span className="absolute top-1 right-1 bg-red-500 text-white text-[9px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center border border-white dark:border-black">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </button>
            );
          })}
      </nav>
    </>
  );
}
