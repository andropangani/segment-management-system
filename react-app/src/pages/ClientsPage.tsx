import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';

interface Client {
  id: string;
  name: string;
  stats?: {
    totalSpent: string;
    lastTransactionDate: string | null;
  };
}

export const ClientsPage: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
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

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="w-full max-w-5xl mx-auto space-y-8"
    >
      <div>
        <h1 className="text-3xl font-semibold text-slate-50 tracking-tight">Clients</h1>
        <p className="text-sm text-slate-400 mt-2">Paginated list of all users with stats.</p>
      </div>
      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between bg-[#0f0f0f]">
          <h2 className="text-sm font-medium text-slate-300 uppercase tracking-wide">Client List</h2>
          <div className="text-xs font-mono text-slate-500">Page {page} of {totalPages}</div>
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
                  <tr key={client.id} className="border-b border-slate-800/60 hover:bg-[#181818] transition-colors">
                    <td className="px-4 py-2 font-mono text-xs">{client.id}</td>
                    <td className="px-4 py-2">{client.name}</td>
                    <td className="px-4 py-2">{client.stats?.lastTransactionDate ? new Date(client.stats.lastTransactionDate).toLocaleString() : '-'}</td>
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
            disabled={page === 1}
          >
            Previous
          </button>
          <span className="text-xs text-slate-400">Page {page} of {totalPages}</span>
          <button
            className="px-4 py-2 rounded bg-slate-800 text-slate-300 disabled:opacity-50"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            Next
          </button>
        </div>
      </div>
    </motion.div>
  );
};
