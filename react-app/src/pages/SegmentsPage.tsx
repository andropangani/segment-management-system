import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import { Users, Search, Tag, Filter, TrendingUp, Edit2, Plus, Sprout } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

interface SegmentData {
  id: string;
  name: string;
  type: string;
  _count: {
    memberships: number;
  };
}

export const SegmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [segments, setSegments] = useState<SegmentData[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);

  // 1. Fetch initial snapshot from REST API
  const fetchSegments = async () => {
    setIsLoading(true);
    try {
      const response = await axios.get('http://localhost:3000/segments');
      setSegments(response.data);
    } catch (error) {
      console.error('Failed to fetch segments:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Seed initial segments
  const handleSeedData = async () => {
    setIsSeeding(true);
    try {
      await axios.post('http://localhost:3000/segments/seed/initial');
      // Refresh segments after seeding
      await fetchSegments();
    } catch (error) {
      console.error('Failed to seed segments:', error);
    } finally {
      setIsSeeding(false);
    }
  };

  useEffect(() => {
    fetchSegments();

    // 2. Connect to the WebSocket Gateway on the 'admin_dashboard' channel
    const newSocket = io('http://localhost:3001', {
      query: { isAdmin: 'true' },
    });

    newSocket.on('connect', () => {
      console.log('Connected to global admin dashboard stream');
    });

    // 3. Listen for global updates and Mutate Local State directly
    newSocket.on('segment_updated', (data: { segmentId: string; operation: string }) => {
      setSegments((prevSegments) =>
        prevSegments.map((seg) => {
          if (seg.id === data.segmentId) {
            return {
              ...seg,
              _count: {
                memberships:
                  data.operation === 'ADDED'
                    ? seg._count.memberships + 1
                    : Math.max(0, seg._count.memberships - 1),
              },
            };
          }
          return seg;
        })
      );
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const filteredSegments = useMemo(() => {
    return segments.filter(seg =>
      seg.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      seg.type.toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a, b) => b._count.memberships - a._count.memberships); // Sort by members descending
  }, [segments, searchTerm]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full space-y-8"
    >
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-slate-50 tracking-tight">Segments</h1>
          <p className="text-sm text-slate-400 mt-2">Manage and visualize dynamically categorized user clusters.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Search segments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#111111] border border-slate-800 rounded-lg text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-sm"
            />
          </div>
          <div className="flex items-center gap-2 bg-[#111111] border border-slate-800 shadow-sm text-slate-300 px-3 py-2 rounded-lg text-sm font-medium">
            <Filter size={16} className="text-slate-500" />
            <span>{segments.length} matching</span>
          </div>
          <button
            onClick={handleSeedData}
            disabled={isSeeding}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-emerald-500/20 whitespace-nowrap"
          >
            <Sprout size={16} />
            {isSeeding ? 'Seeding...' : 'Seed Data'}
          </button>
          <button
            onClick={() => navigate('/segments/create')}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-indigo-500/20 whitespace-nowrap"
          >
            <Plus size={16} />
            Add Segment
          </button>
        </div>
      </div>

      {/* Main Datatable */}
      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent pointer-events-none"></div>
        <div className="overflow-x-auto relative z-10">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-semibold text-slate-500">
                <th className="px-6 py-4 font-medium uppercase tracking-wider">Segment Profile</th>
                <th className="px-6 py-4 font-medium uppercase tracking-wider">Type</th>
                <th className="px-6 py-4 font-medium uppercase tracking-wider text-right">Active Members</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {isLoading ? (
                // Skeleton Loader
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse bg-[#111111]">
                    <td className="px-6 py-5"><div className="h-4 bg-slate-800/50 rounded w-48"></div></td>
                    <td className="px-6 py-5"><div className="h-4 bg-slate-800/50 rounded-md w-24"></div></td>
                    <td className="px-6 py-5 flex justify-end"><div className="h-5 bg-slate-800/50 rounded w-16"></div></td>
                  </tr>
                ))
              ) : filteredSegments.length > 0 ? (
                <AnimatePresence>
                  {filteredSegments.map((segment, index) => (
                    <motion.tr
                      onClick={() => navigate(`/segments/${segment.id}/edit`)}
                      key={segment.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                      className="hover:bg-slate-800/20 transition-colors duration-200 group cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-200 group-hover:text-indigo-400 transition-colors">
                          {segment.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-1 opacity-70">id: {segment.id}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-800/50 border border-slate-700/50 text-slate-300">
                          <Tag size={12} className="text-slate-400" />
                          {segment.type}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-4">
                          <div className="flex bg-emerald-500/10 border border-emerald-500/20 rounded-md px-2.5 py-1 items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            <span className="text-sm font-semibold text-emerald-400 font-mono tracking-tight">
                              {segment._count.memberships.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <TrendingUp size={16} className="text-slate-600 group-hover:text-indigo-500 transition-colors" />
                            <Edit2 size={16} className="text-slate-600 opacity-0 group-hover:opacity-100 group-hover:text-slate-400 transition-all" />
                          </div>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              ) : (
                <tr>
                  <td colSpan={3} className="px-6 py-24 text-center">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col items-center justify-center"
                    >
                      <div className="w-12 h-12 bg-slate-800/50 rounded-xl flex items-center justify-center mb-4 border border-slate-700">
                        <Search className="w-6 h-6 text-slate-500" />
                      </div>
                      <h3 className="text-base font-medium text-slate-200 mb-1">No segments found</h3>
                      <p className="text-sm text-slate-500">
                        {searchTerm ? `Nothing matches "${searchTerm}"` : 'Your segment clusters show up here.'}
                      </p>
                    </motion.div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
};
