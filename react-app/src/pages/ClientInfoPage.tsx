import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader } from 'lucide-react';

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

// Helper function to format date in UTC without timezone
const formatUTC = (dateString: string | null): string => {
  if (!dateString) return '-';
  return stripTimezoneOffset(dateString);
};

interface ClientMembership {
  id: string;
  segment: {
    id: string;
    name: string;
    type: string;
    behavior: string;
  };
}

interface ClientInfo {
  id: string;
  name: string;
  email?: string;
  stats?: {
    totalSpent: string;
    lastTransactionDate: string | null;
    transactionCount: number;
  };
  memberships: ClientMembership[];
  createdAt: string;
}

export const ClientInfoPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [client, setClient] = useState<ClientInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchClientInfo = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await axios.get(`http://localhost:3000/clients/${id}`);
        setClient(res.data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load client information');
        setClient(null);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchClientInfo();
    }
  }, [id]);

  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="w-full max-w-6xl mx-auto flex items-center justify-center py-20"
      >
        <div className="flex items-center gap-3 text-slate-400">
          <Loader className="w-5 h-5 animate-spin" />
          <span>Loading client information...</span>
        </div>
      </motion.div>
    );
  }

  if (error || !client) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="w-full max-w-6xl mx-auto space-y-8"
      >
        <button
          onClick={() => navigate('/clients')}
          className="flex items-center gap-2 text-slate-400 hover:text-slate-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Clients
        </button>
        <div className="bg-red-500/10 border border-red-500/50 rounded-lg p-4 text-red-400">
          {error || 'Client not found'}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="w-full max-w-6xl mx-auto space-y-8"
    >
      {/* Back Button */}
      <button
        onClick={() => navigate('/clients')}
        className="flex items-center gap-2 text-slate-400 hover:text-slate-300 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Clients
      </button>

      {/* Client Header */}
      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden p-6">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wide">Client ID</p>
            <p className="text-lg font-semibold text-slate-100 font-mono">{client.id}</p>
          </div>
          <div>
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wide">Name</p>
            <p className="text-2xl font-semibold text-slate-50">{client.name}</p>
          </div>
          {client.email && (
            <div>
              <p className="text-xs font-mono text-slate-500 uppercase tracking-wide">Email</p>
              <p className="text-slate-300">{client.email}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wide">Created</p>
            <p className="text-slate-300 font-mono text-sm">{formatUTC(client.createdAt)} UTC</p>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      {client.stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#111111] rounded-lg border border-slate-800/80 p-6">
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wide mb-2">Total Spent</p>
            <p className="text-2xl font-semibold text-slate-50">${client.stats.totalSpent}</p>
          </div>
          <div className="bg-[#111111] rounded-lg border border-slate-800/80 p-6">
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wide mb-2">Transaction Count</p>
            <p className="text-2xl font-semibold text-slate-50">{client.stats.transactionCount}</p>
          </div>
          <div className="bg-[#111111] rounded-lg border border-slate-800/80 p-6">
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wide mb-2">Last Transaction</p>
            <p className="text-slate-300 font-mono text-sm">
              {client.stats.lastTransactionDate
                ? `${formatUTC(client.stats.lastTransactionDate)} UTC`
                : '-'}
            </p>
          </div>
        </div>
      )}

      {/* Memberships Section */}
      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-800/80 bg-[#0f0f0f]">
          <h2 className="text-sm font-medium text-slate-300 uppercase tracking-wide">
            Segment Memberships ({client.memberships.length})
          </h2>
        </div>

        {client.memberships.length === 0 ? (
          <div className="px-6 py-12 text-center text-slate-500">
            No segment memberships found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm text-slate-200">
              <thead>
                <tr className="bg-[#181818] border-b border-slate-800/80">
                  <th className="px-4 py-3 text-left">Segment Name</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Behaviour</th>
                </tr>
              </thead>
              <tbody>
                {client.memberships.map((membership) => (
                  <tr
                    key={membership.id}
                    className="border-b border-slate-800/60 hover:bg-[#181818] transition-colors"
                  >
                    <td className="px-4 py-3 font-medium">{membership.segment.name}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 text-xs font-semibold bg-indigo-500/20 text-indigo-300 rounded-md">
                        {membership.segment.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 text-xs font-semibold rounded-md ${membership.segment.behavior === 'DYNAMIC'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-orange-500/20 text-orange-300'
                        }`}>
                        {membership.segment.behavior}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
};
