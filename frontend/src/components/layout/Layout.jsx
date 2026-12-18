import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-wedwise-ivory flex lg:flex-row">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <div className="flex-1 min-w-0 transition-all duration-300">
        <TopNav onMenuClick={() => setSidebarOpen(true)} />
        
        <main className="p-4 lg:p-6" id="main-content" role="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}