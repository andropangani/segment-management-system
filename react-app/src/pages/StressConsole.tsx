import React, { useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

interface SegmentEvent {
  clientId: string;
  clientName?: string;
  segmentId: string;
  segmentType?: string;
  operation: string;
  timestamp: string;
}

interface Segment {
  id: string;
  name: string;
  type: string;
}

export const StressConsole: React.FC = () => {
  const [clientId, setClientId] = useState('');
  const [connectedClientId, setConnectedClientId] = useState('');
  const [events, setEvents] = useState<SegmentEvent[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [selectedSegmentId, setSelectedSegmentId] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [stressCount, setStressCount] = useState(1000);
  const [manualClientId, setManualClientId] = useState('');
  const [manualAmount, setManualAmount] = useState<number | ''>('');
  const [isManualLoading, setIsManualLoading] = useState(false);

  const connectSocket = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();

      if (isConnected && socket) {
        socket.disconnect();
        return;
      }

      if (socket) {
        socket.disconnect();
      }

      const query: Record<string, string> = { isAdmin: 'true' };
      if (clientId) {
        query.userId = clientId;
      }

      const newSocket = io('http://localhost:3001', {
        query,
      });

      newSocket.on('connect', () => {
        setIsConnected(true);
        setConnectedClientId(clientId || 'Global Admin');
        setEvents([]);
      });

      newSocket.on('disconnect', () => {
        setIsConnected(false);
      });

      newSocket.on('segment_updated', (data: SegmentEvent) => {
        setEvents((prev) => {
          // Only keep the most recent 200 events to prevent massive re-renders and memory leaks
          const newEvents = [data, ...prev];
          return newEvents.length > 200 ? newEvents.slice(0, 200) : newEvents;
        });
      });

      setSocket(newSocket);
    }, [clientId, socket, isConnected]);



  useEffect(() => {
    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [socket]);

  useEffect(() => {
    const fetchSegments = async () => {
      try {
        const res = await axios.get('http://localhost:3000/segments');
        setSegments(res.data);
      } catch (err) {
        console.error('Failed to fetch segments:', err);
      }
    };
    fetchSegments();
  }, []);

  const triggerStressTest = async () => {
    setIsLoading(true);
    try {
      await axios.post('http://localhost:3000/system/stress-test', { count: stressCount });
    } catch (error: any) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const triggerManualTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualClientId || manualAmount === '') return;
    setIsManualLoading(true);
    try {
      await axios.post(`http://localhost:3000/clients/${manualClientId}/transactions`, { amount: Number(manualAmount) });
      // Keep the values persisted instead of clearing them
    } catch (err) {
      console.error(err);
    } finally {
      setIsManualLoading(false);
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
        <h1 className="text-3xl font-semibold text-slate-50 tracking-tight">System Stress Console</h1>
        <p className="text-sm text-slate-400 mt-2">Monitor real-time event logs and trigger synthetic load tests directly against the engine.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Watcher Card */}
        <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-medium text-slate-300 tracking-wide uppercase mb-4">Live Segment Watcher</h2>
            <form onSubmit={connectSocket} className="flex flex-col gap-3">
              <select
                className="w-full bg-[#0a0a0a] border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                value={selectedSegmentId}
                onChange={(e) => setSelectedSegmentId(e.target.value)}
              >
                <option value="">Filter by Segment (All)</option>
                {segments.map((seg) => (
                  <option key={seg.id} value={seg.id}>
                    {seg.name} ({seg.type})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className={`text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-lg w-fit ${isConnected
                  ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-500/20'
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20'
                  }`}
              >
                {
                  isConnected ? 'Disconnect' : 'Connect Stream'
                }
              </button>
            </form>
          </div>
          <div className="mt-6">
            {isConnected ? (
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold bg-emerald-500/10 px-3 py-2 rounded-md border border-emerald-500/20 w-fit">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Connected to {connectedClientId}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-slate-500 text-xs font-medium px-3 py-2 rounded-md border border-slate-800 border-dashed w-fit">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span>
                Waiting for connection...
              </div>
            )}
          </div>
        </div>

        {/* Manual Transaction Card */}
        <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-medium text-slate-300 tracking-wide uppercase mb-4">Manual Transaction</h2>
            <p className="text-slate-400 text-sm mb-4 leading-relaxed">
              Send a transaction to a specific client to test segmentation rules.
            </p>
            <form onSubmit={triggerManualTransaction} className="flex flex-col gap-3">
              <input
                type="text"
                required
                className="w-full bg-[#0a0a0a] border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                placeholder="Client ID (e.g. 1)"
                value={manualClientId}
                onChange={(e) => setManualClientId(e.target.value)}
              />
              <input
                type="number"
                required
                className="w-full bg-[#0a0a0a] border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                placeholder="Amount (e.g. 5000 or -1000)"
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value === '' ? '' : Number(e.target.value))}
              />
              <button
                type="submit"
                disabled={isManualLoading}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-lg text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed justify-center w-full shadow-lg shadow-indigo-500/20"
              >
                {isManualLoading ? 'Sending...' : 'Send Transaction'}
              </button>
            </form>
          </div>
        </div>

        {/* Trigger Transactions (Load Test) Card */}
        <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-medium text-slate-300 tracking-wide uppercase mb-4">Trigger Transactions</h2>
            <p className="text-slate-400 text-sm mb-4 leading-relaxed">
              Fires synthetic randomized read/write transactions into the system to test evaluation throughput.
            </p>
            <div className="flex flex-col gap-3">
              <input
                type="number"
                min="1"
                className="w-full bg-[#0a0a0a] border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition-all"
                placeholder="Count (Default: 1000)"
                value={stressCount}
                onChange={(e) => setStressCount(Number(e.target.value))}
              />
              <button
                onClick={triggerStressTest}
                disabled={isLoading}
                className="bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed justify-center w-full shadow-lg shadow-red-500/10"
              >
                {isLoading ? 'Firing...' : 'Trigger Transactions'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Event Log */}
      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between bg-[#0f0f0f]">
          <h2 className="text-sm font-medium text-slate-300 uppercase tracking-wide">Live Event Log</h2>
          <div className="text-xs font-mono text-slate-500">Showing latest {events.length} events</div>
        </div>

        <div className="h-[400px] overflow-y-auto p-4 bg-[#0a0a0a] relative">
          {events.length === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm font-medium">
              Awaiting segment mutation events...
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <AnimatePresence>
                {events
                  .filter((ev) => !selectedSegmentId || ev.segmentId === selectedSegmentId)
                  .filter((ev) => !clientId || ev.clientId === clientId)
                  .map((ev, idx) => (
                    <motion.div
                      key={`${ev.clientId}-${ev.segmentId}-${ev.timestamp}-${idx}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="bg-[#141414] border border-slate-800/80 p-3 rounded-lg flex flex-wrap justify-between items-center text-sm shadow-sm"
                    >
                      <div className="flex items-center gap-6 flex-1 pr-4">
                        <span className="font-mono text-slate-500 text-xs w-20">
                          {new Date(ev.timestamp).toISOString().split('T')[1].replace('Z', '')}
                        </span>
                        <div className="w-1/3">
                          <span className="text-xs text-slate-500 block uppercase tracking-wider mb-0.5">Client</span>
                          <span className="font-medium text-slate-200 truncate">{ev.clientName || ev.clientId}</span>
                        </div>
                        <div className="w-1/3">
                          <span className="text-xs text-slate-500 block uppercase tracking-wider mb-0.5">Segment</span>
                          <span className="font-medium text-slate-200 truncate">{ev.segmentType || ev.segmentId}</span>
                        </div>
                      </div>
                      <div className="w-24 text-right">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-widest ${ev.operation === 'ADDED'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            }`}
                        >
                          {ev.operation.replace('ED', '')}
                        </span>
                      </div>
                    </motion.div>
                  ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
