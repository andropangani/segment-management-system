import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Search, Sprout } from 'lucide-react';

// Create a cache for memoization
const utcFormatterCache = new Map<string, string>();

// Helper function to strip timezone offset and format as pure UTC
const stripTimezoneOffset = (dateString: string): string => {
  if (!dateString) return '';
  // Check cache first
  if (utcFormatterCache.has(dateString)) {
    return utcFormatterCache.get(dateString)!;
  }
  // Remove timezone offset (Z, +XX:XX, -XX:XX)
  const result = dateString.replace(/([+-]\d{2}:\d{2}|Z)$/, '').replace('T', ' ').trim();
  utcFormatterCache.set(dateString, result);
  return result;
};

// Helper function to format date in UTC
const formatUTC = (dateString: string): string => {
  if (!dateString) return '';
  const cleaned = stripTimezoneOffset(dateString);
  return cleaned;
};

interface Client {
  id: string;
  name: string;
  stats?: {
    totalSpent: string;
    lastTransactionDate: string | null;
  };
}

export const ClientsPage: React.FC = () => {
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedCount, setSeedCount] = useState('1000');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageSize = 20;

  useEffect(() => {
    const fetchClients = async () => {
      setIsLoading(true);
      try {
        const res = await axios.get(`http://localhost:3000/clients?page=${page}&pageSize=${pageSize}`);
        setClients(res.data.items);
        setTotalPages(res.data.totalPages);
      } catch (err) {
        setClients([]);
        setTotalPages(1);
      } finally {
        setIsLoading(false);
      }
    };
    fetchClients();
  }, [page]);

  // Debounced search effect
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const trimmedQuery = searchQuery.trim();

    if (!trimmedQuery) {
      setPage(1);
      setIsSearching(false);
      return;
    }

    // Reset to page 1 when new search query is made
    setPage(1);
    setIsSearching(true);
    debounceTimerRef.current = setTimeout(async () => {
      try {
        const res = await axios.get(`http://localhost:3000/clients/search?query=${encodeURIComponent(trimmedQuery)}&page=1&pageSize=${pageSize}`);
        setClients(res.data.items);
        setTotalPages(res.data.totalPages);
      } catch (err) {
        setClients([]);
        setTotalPages(1);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchQuery, pageSize]);

  // Handle pagination for search results
  useEffect(() => {
    if (!searchQuery.trim() || page === 1) {
      return;
    }

    const fetchSearchPage = async () => {
      setIsLoading(true);
      try {
        const res = await axios.get(
          `http://localhost:3000/clients/search?query=${encodeURIComponent(searchQuery)}&page=${page}&pageSize=${pageSize}`
        );
        setClients(res.data.items);
        setTotalPages(res.data.totalPages);
      } catch (err) {
        setClients([]);
        setTotalPages(1);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSearchPage();
  }, [page, searchQuery, pageSize]);

  const handleClientClick = useCallback((clientId: string) => {
    navigate(`/clients/${clientId}`);
  }, [navigate]);

  const handleSeedClients = async () => {
    setIsSeeding(true);
    try {
      await axios.post(`http://localhost:3000/clients/seed?count=${seedCount}`);
      // Refresh clients list after seeding
      setPage(1);
      setSearchQuery('');
      const res = await axios.get(`http://localhost:3000/clients?page=1&pageSize=${pageSize}`);
      setClients(res.data.items);
      setTotalPages(res.data.totalPages);
    } catch (error) {
      console.error('Failed to seed clients:', error);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="w-full max-w-5xl mx-auto space-y-8"
    >
      <div>
        <h1 className="text-3xl font-semibold text-slate-50 tracking-tight">Clients</h1>
        <p className="text-sm text-slate-400 mt-2">Search and manage all clients with their segment memberships.</p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
          <Search className="w-4 h-4 text-slate-500" />
        </div>
        <input
          type="text"
          placeholder="Search by client ID or name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-[#111111] border border-slate-800 rounded-lg text-slate-300 placeholder-slate-500 focus:outline-none focus:border-slate-700 focus:ring-1 focus:ring-slate-700 transition-all"
        />
      </div>

      {/* Seed Clients Section */}
      <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
        <Sprout className="w-5 h-5 text-emerald-400" />
        <div className="flex-1">
          <p className="text-sm font-medium text-emerald-300">Seed Test Clients</p>
          <p className="text-xs text-emerald-300/70">Generate test data for load testing and development</p>
        </div>
        <input
          type="number"
          min="1"
          max="100000"
          value={seedCount}
          onChange={(e) => setSeedCount(e.target.value)}
          disabled={isSeeding}
          className="px-3 py-1 bg-emerald-900/30 border border-emerald-500/50 rounded text-emerald-300 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        />
        <button
          onClick={handleSeedClients}
          disabled={isSeeding}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors"
        >
          {isSeeding ? 'Seeding...' : 'Seed'}
        </button>
      </div>

      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between bg-[#0f0f0f]">
          <h2 className="text-sm font-medium text-slate-300 uppercase tracking-wide">Client List</h2>
          <div className="text-xs font-mono text-slate-500">
            {isSearching ? 'Searching...' : `Page ${page} of ${totalPages}`}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm text-slate-200">
            <thead>
              <tr className="bg-[#181818] border-b border-slate-800/80">
                <th className="px-4 py-2 text-left">Client ID</th>
                <th className="px-4 py-2 text-left">Name</th>
                <th className="px-4 py-2 text-left">Last Transaction Date</th>
                <th className="px-4 py-2 text-left">Total Spent</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={4} className="text-center py-8 text-slate-500">Loading...</td></tr>
              ) : clients.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-8 text-slate-500">No clients found.</td></tr>
              ) : (
                clients.map((client) => (
                  <tr
                    key={client.id}
                    onClick={() => handleClientClick(client.id)}
                    className="border-b border-slate-800/60 hover:bg-[#181818] transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-2 font-mono text-xs">{client.id}</td>
                    <td className="px-4 py-2">{client.name}</td>
                    <td className="px-4 py-2 font-mono text-xs">{client.stats?.lastTransactionDate ? formatUTC(client.stats.lastTransactionDate) : '-'}</td>
                    <td className="px-4 py-2">{client.stats?.totalSpent ?? '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between items-center px-6 py-4 bg-[#181818] border-t border-slate-800/80">
          <button
            className="px-4 py-2 rounded bg-slate-800 text-slate-300 disabled:opacity-50"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || isSearching}
          >
            Previous
          </button>
          <span className="text-xs text-slate-400">Page {page} of {totalPages}</span>
          <button
            className="px-4 py-2 rounded bg-slate-800 text-slate-300 disabled:opacity-50"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || isSearching}
          >
            Next
          </button>
        </div>
      </div>
    </motion.div>
  );
};
