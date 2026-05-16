import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Save, Plus, Trash2, Tag, Database, Activity } from 'lucide-react';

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

interface Rule {
  id?: string;
  field: string;
  operator: string;
  value: string;
}

interface SegmentDetail {
  id: string;
  name: string;
  type: string;
  behavior: string;
  rules: Rule[];
  _count: {
    memberships: number;
  };
}

const FIELDS = ['TOTAL_SPENT', 'LAST_TRANSACTION_DATE', 'COUNTRY', 'SEGMENT_TYPE'];
const OPERATORS = ['GT', 'LT', 'EQ', 'CONTAINS', 'IN_SEGMENT'];
const SEGMENT_TYPES = ['VIP', 'ACTIVE', 'RISK_GROUP', 'NEW_USER', 'PROMOTIONAL'];

export const EditSegmentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [segment, setSegment] = useState<SegmentDetail | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchSegment = async () => {
      try {
        const response = await axios.get(`http://localhost:3000/segments/${id}`);
        setSegment(response.data);
        setRules(response.data.rules || []);
      } catch (error) {
        console.error('Failed to fetch segment details:', error);
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchSegment();
  }, [id]);

  const addRule = () => {
    setRules([...rules, { field: 'TOTAL_SPENT', operator: 'GT', value: '' }]);
  };

  const removeRule = (index: number) => {
    const newRules = [...rules];
    newRules.splice(index, 1);
    setRules(newRules);
  };

  const updateRule = (index: number, key: keyof Rule, val: string) => {
    const newRules = [...rules];
    newRules[index][key] = val;

    // Auto-select IN_SEGMENT operator when field is SEGMENT_TYPE
    if (key === 'field' && val === 'SEGMENT_TYPE') {
      newRules[index].operator = 'IN_SEGMENT';
    }

    setRules(newRules);
  };

  const saveChanges = async () => {
    setIsSaving(true);
    try {
      await axios.put(`http://localhost:3000/segments/${id}/rules`, { rules });
      navigate('/segments');
    } catch (error) {
      console.error('Failed to save rules:', error);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="w-full h-64 flex items-center justify-center text-slate-500 font-medium">
        Loading segment profile...
      </div>
    );
  }

  if (!segment) {
    return (
      <div className="w-full h-64 flex flex-col items-center justify-center text-slate-500 font-medium space-y-4">
        <Database className="w-8 h-8 opacity-50" />
        <p>Segment not found.</p>
        <button onClick={() => navigate('/segments')} className="text-indigo-400 hover:text-indigo-300">
          Return to Segments
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full max-w-4xl mx-auto space-y-8"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="flex items-start gap-4">
          <button
            onClick={() => navigate('/segments')}
            className="mt-1 p-2 rounded-lg bg-[#111111] border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-semibold text-slate-50 tracking-tight">{segment.name}</h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-800/50 border border-slate-700/50 text-slate-300">
                <Tag size={12} className="text-slate-400" />
                {segment.type}
              </span>
            </div>
            <p className="text-sm text-slate-400 font-mono opacity-80">ID: {segment.id}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex bg-emerald-500/10 border border-emerald-500/20 rounded-md px-3 py-1.5 items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span className="text-sm font-semibold text-emerald-400">
              {segment._count.memberships.toLocaleString()} Members
            </span>
          </div>
          <button
            onClick={saveChanges}
            disabled={isSaving}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-lg shadow-indigo-500/20 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Saving...' : 'Save Rules'}
          </button>
        </div>
      </div>

      {/* Rules Editor */}
      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-800/80 flex items-center justify-between bg-[#0f0f0f]">
          <div>
            <h2 className="text-base font-medium text-slate-200 tracking-wide">Evaluation Rules</h2>
            <p className="text-xs text-slate-500 mt-1">Configure logic conditions for dynamic membership.</p>
          </div>
          <button
            onClick={addRule}
            className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Rule
          </button>
        </div>

        <div className="p-6 bg-[#0a0a0a] min-h-[300px]">
          <AnimatePresence>
            {rules.map((rule, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="flex flex-col sm:flex-row gap-3 items-end sm:items-center bg-[#141414] border border-slate-800/80 p-4 rounded-lg mb-3 shadow-sm relative group"
              >
                <div className="flex-1 w-full">
                  <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500 mb-1.5">Field</label>
                  <select
                    value={rule.field}
                    onChange={(e) => updateRule(idx, 'field', e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  >
                    {FIELDS.map(f => <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>

                <div className="w-full sm:w-40 flex-shrink-0">
                  <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500 mb-1.5">Operator</label>
                  <select
                    value={rule.operator}
                    onChange={(e) => updateRule(idx, 'operator', e.target.value)}
                    disabled={rule.field === 'SEGMENT_TYPE'}
                    className="w-full bg-[#0a0a0a] border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {OPERATORS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>

                <div className="flex-1 w-full">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                      Target Value
                      {rule.field === 'LAST_TRANSACTION_DATE' && <span className="text-indigo-400 ml-1 font-normal">(UTC)</span>}
                    </label>
                    {rule.field === 'LAST_TRANSACTION_DATE' && rule.value && (
                      <div className="flex items-center gap-2 px-2 py-0.5 bg-indigo-500/10 border border-indigo-500/20 rounded text-[9px] text-indigo-300 font-mono whitespace-nowrap">
                        <span className="text-indigo-500">→</span>
                        <span>{rule.value}</span>
                      </div>
                    )}
                  </div>
                  {rule.field === 'SEGMENT_TYPE' ? (
                    <select
                      value={rule.value}
                      onChange={(e) => updateRule(idx, 'value', e.target.value)}
                      className="w-full bg-[#0a0a0a] border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="">Select a segment type...</option>
                      {SEGMENT_TYPES.map(st => <option key={st} value={st}>{st}</option>)}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={rule.value}
                      onChange={(e) => updateRule(idx, 'value', e.target.value)}
                      onBlur={(e) => {
                        if (rule.field === 'LAST_TRANSACTION_DATE' && e.target.value) {
                          const cleaned = stripTimezoneOffset(e.target.value);
                          updateRule(idx, 'value', cleaned);
                        }
                      }}
                      title={rule.field === 'LAST_TRANSACTION_DATE' && rule.value ? `${rule.value} UTC+00:00` : ''}
                      placeholder={rule.field === 'LAST_TRANSACTION_DATE' ? 'YYYY-MM-DD HH:MM:SS' : 'e.g. 1000 or VIP'}
                      className="w-full bg-[#0a0a0a] border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    />
                  )}
                </div>

                <div className="pb-1 sm:pb-0">
                  <button
                    onClick={() => removeRule(idx)}
                    className="p-2 rounded-md border border-transparent text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 hover:border-rose-500/20 transition-all focus:outline-none"
                    title="Remove Rule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {rules.length === 0 && (
            <div className="text-center py-12 border-2 border-dashed border-slate-800 rounded-lg">
              <p className="text-slate-500 text-sm font-medium">No evaluation rules configured.</p>
              <p className="text-slate-600 text-xs mt-1">This segment might not evaluate dynamically.</p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};