import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { SegmentsPage } from './pages/SegmentsPage';
import { StressConsole as DashboardPage, StressConsole } from './pages/StressConsole';
import { EditSegmentPage } from './pages/EditSegmentPage';
import { CreateSegmentPage } from './pages/CreateSegmentPage';
import { ClientsPage } from './pages/ClientsPage';
import { ClientInfoPage } from './pages/ClientInfoPage';
import { Layers, ActivitySquare, LayoutDashboard, Settings, Users } from 'lucide-react';

const NavItem = ({ to, icon: Icon, children }: { to: string, icon: any, children: React.ReactNode }) => {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 ${isActive
          ? 'bg-slate-800 text-slate-100 shadow-sm'
          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
        }`
      }
    >
      <Icon className="w-[18px] h-[18px]" />
      {children}
    </NavLink>
  );
};

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-[#0a0a0a] text-slate-300 font-sans flex antialiased selection:bg-indigo-500/30">
        {/* Sidebar */}
        <aside className="w-64 flex-shrink-0 border-r border-slate-800/60 bg-[#0a0a0a] flex flex-col">
          <div className="h-16 flex items-center px-6 border-b border-slate-800/60">
            <div className="flex-shrink-0 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <ActivitySquare className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-base font-semibold text-slate-100 tracking-tight">
                Optio Drift
              </h1>
            </div>
          </div>

          <div className="p-4 flex-1">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-3">
              Overview
            </div>
            <nav className="space-y-1">
              <NavItem to="/segments" icon={Layers}>Segments</NavItem>
              <NavItem to="/clients" icon={Users}>Clients</NavItem>
              <NavItem to="/stress-console" icon={LayoutDashboard}>Live & Stress Console</NavItem>
            </nav>

            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-8 mb-2 px-3">
              Settings
            </div>
            <nav className="space-y-1">
              <NavItem to="/settings" icon={Settings}>Configuration</NavItem>
            </nav>
          </div>

          {/* Profile / Status */}
          <div className="p-4 border-t border-slate-800/60">
            <div className="flex items-center gap-3 px-3 py-2">
              <div className="relative">
                <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                <div className="absolute inset-0 w-2 h-2 rounded-full bg-emerald-500 animate-ping opacity-75"></div>
              </div>
              <span className="text-sm font-medium text-slate-400">System Online</span>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-w-0 overflow-y-auto w-full">
          <div className="flex-1 p-8 lg:p-10 w-full max-w-6xl mx-auto">
            <Routes>
              <Route path="/" element={<SegmentsPage />} />
              <Route path="/segments" element={<SegmentsPage />} />
              <Route path="/segments/create" element={<CreateSegmentPage />} />
              <Route path="/segments/:id/edit" element={<EditSegmentPage />} />
              <Route path="/clients" element={<ClientsPage />} />
              <Route path="/clients/:id" element={<ClientInfoPage />} />
              <Route path="/stress-console" element={<StressConsole />} />
            </Routes>
          </div>
        </main>
      </div>
    </Router>
  );
}

export default App;
