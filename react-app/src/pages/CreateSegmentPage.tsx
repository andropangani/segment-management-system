import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Save, Plus, Trash2 } from 'lucide-react';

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
  field: string;
  operator: string;
  value: string;
}

const FIELDS = ['TOTAL_SPENT', 'LAST_TRANSACTION_DATE', 'COUNTRY', 'SEGMENT_TYPE'];
const OPERATORS = ['GT', 'LT', 'EQ', 'CONTAINS', 'IN_SEGMENT'];
const SEGMENT_TYPES = ['VIP', 'ACTIVE', 'RISK_GROUP', 'NEW_USER', 'PROMOTIONAL'];
const BEHAVIORS = ['DYNAMIC', 'STATIC'];

export const CreateSegmentPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [segmentType, setSegmentType] = useState('VIP');
  const [behavior, setBehavior] = useState('DYNAMIC');
  const [rules, setRules] = useState<Rule[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [existingTypes, setExistingTypes] = useState<string[]>([]);

  // Fetch existing segment types on mount
  useEffect(() => {
    const fetchExistingTypes = async () => {
      try {
        const response = await axios.get('http://localhost:3000/segments');
        const types = response.data.map((seg: any) => seg.type);
        setExistingTypes(types);

        // Set segmentType to first available type
        const availableType = SEGMENT_TYPES.find(t => !types.includes(t));
        if (availableType) {
          setSegmentType(availableType);
        }
      } catch (error) {
        console.error('Failed to fetch existing segment types:', error);
      }
    };

    fetchExistingTypes();
  }, []);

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

  const saveSegment = async () => {
    if (!name.trim()) {
      setError('Segment name is required');
      return;
    }

    if (rules.length === 0) {
      setError('At least one evaluation rule is required');
      return;
    }

    if (rules.some(r => !r.field || !r.operator || !r.value)) {
      setError('All rule fields must be filled');
      return;
    }

    setIsSaving(true);
    setError('');

    try {
      await axios.post('http://localhost:3000/segments', {
        name: name.trim(),
        type: segmentType,
        behavior,
        rules,
      });
      navigate('/segments');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create segment');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full max-w-4xl mx-auto space-y-8"
    >
      {/* Header */}
      <div className="flex items-start gap-4 border-b border-slate-800/80 pb-6">
        <button
          onClick={() => navigate('/segments')}
          className="mt-1 p-2 rounded-lg bg-[#111111] border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-semibold text-slate-50 tracking-tight">Create Segment</h1>
          <p className="text-sm text-slate-400 mt-2">Define a new audience segment with name, behavior, and evaluation rules.</p>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Segment Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Name */}
        <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 p-6">
          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Segment Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. High Value Customers"
            className="w-full bg-[#0a0a0a] border border-slate-800 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
          />
        </div>

        {/* Segment Type */}
        <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 p-6">
          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Segment Type
          </label>
          <select
            value={segmentType}
            onChange={(e) => setSegmentType(e.target.value)}
            className="w-full bg-[#0a0a0a] border border-slate-800 rounded-lg px-4 py-3 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
          >
            {SEGMENT_TYPES.map(st => {
              const isDisabled = existingTypes.includes(st);
              return (
                <option key={st} value={st} disabled={isDisabled}>
                  {st} {isDisabled && '(Already exists)'}
                </option>
              );
            })}
          </select>
        </div>

        {/* Behaviour */}
        <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 p-6">
          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Behaviour
          </label>
          <select
            value={behavior}
            onChange={(e) => setBehavior(e.target.value)}
            className="w-full bg-[#0a0a0a] border border-slate-800 rounded-lg px-4 py-3 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
          >
            {BEHAVIORS.map(b => (
              <option key={b} value={b}>
                {b} {b === 'DYNAMIC' ? '(Auto-evaluated)' : '(Manual only)'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Rules Editor */}
      <div className="bg-[#111111] rounded-xl shadow-lg border border-slate-800/80 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-800/80 flex items-center justify-between bg-[#0f0f0f]">
          <div>
            <h2 className="text-base font-medium text-slate-200 tracking-wide">Evaluation Rules</h2>
            <p className="text-xs text-slate-500 mt-1">Configure logic conditions for membership. (Required)</p>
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
                        <span>{formatUTC(rule.value)}</span>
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
              <p className="text-slate-600 text-xs mt-1">Add at least one rule to create a segment.</p>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-3">
        <button
          onClick={saveSegment}
          disabled={isSaving || !name.trim() || rules.length === 0}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors shadow-lg shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save className="w-4 h-4" />
          {isSaving ? 'Creating...' : 'Create Segment'}
        </button>
        <button
          onClick={() => navigate('/segments')}
          className="px-6 py-3 rounded-lg text-sm font-medium border border-slate-800 text-slate-400 hover:text-slate-300 hover:bg-slate-800/50 transition-colors"
        >
          Cancel
        </button>
      </div>
    </motion.div>
  );
};
