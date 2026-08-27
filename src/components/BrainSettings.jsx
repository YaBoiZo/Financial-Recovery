import React, { useState, useCallback } from 'react';
import { X, ChevronUp, ChevronDown, Check, Loader2, ExternalLink, ShieldAlert, Zap } from 'lucide-react';
import { PROVIDERS, discoverModels } from '../utils/aiProviders';
import { DEFAULT_TIERS } from '../utils/aiClient';

const TIER_NAMES = ['Primary', 'Fallback', '3rd fallback', '4th fallback', '5th fallback'];

/**
 * Lets the user paste free-tier API keys, reorder the tier list, and see which
 * model each tier actually resolved to. "Auto" is the default everywhere —
 * the free catalogs move too fast to pin a model and forget about it.
 */
export default function BrainSettings({ config, setConfig, activeBrain, onClose }) {
    const [probe, setProbe] = useState({});   // providerId -> { loading, error, models }
    const [reveal, setReveal] = useState({});

    const update = useCallback((patch) => setConfig(prev => ({ ...prev, ...patch })), [setConfig]);

    const setKey = useCallback((providerId, value) => {
        setConfig(prev => ({ ...prev, keys: { ...prev.keys, [providerId]: value.trim() } }));
        // A new key invalidates whatever model the old one resolved to.
        setProbe(p => ({ ...p, [providerId]: undefined }));
    }, [setConfig]);

    const setModel = useCallback((providerId, value) => {
        setConfig(prev => ({ ...prev, models: { ...prev.models, [providerId]: value } }));
    }, [setConfig]);

    const move = useCallback((index, delta) => {
        setConfig(prev => {
            const tiers = [...prev.tiers];
            const target = index + delta;
            if (target < 0 || target >= tiers.length) return prev;
            [tiers[index], tiers[target]] = [tiers[target], tiers[index]];
            return { ...prev, tiers };
        });
    }, [setConfig]);

    const test = useCallback(async (providerId) => {
        setProbe(p => ({ ...p, [providerId]: { loading: true } }));
        try {
            const models = await discoverModels(providerId, config.keys?.[providerId]);
            if (!models.length) throw new Error('No usable models available on this key');
            setProbe(p => ({ ...p, [providerId]: { models } }));
        } catch (err) {
            setProbe(p => ({ ...p, [providerId]: { error: err.message } }));
        }
    }, [config.keys]);

    return (
        <div className="mx-4 mb-3 p-4 bg-surface-light/40 border border-white/10 rounded-xl">
            <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                    <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Zap size={13} className="text-emerald-400" /> Friday's brain — model tiers
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                        Each message tries the tiers in order until one answers. Add a key to turn a tier on.
                    </p>
                </div>
                <button onClick={onClose} className="text-slate-600 hover:text-slate-400 shrink-0"><X size={14} /></button>
            </div>

            {/* Privacy notice — the cloud tiers genuinely change the app's threat model. */}
            <div className="flex items-start gap-2 p-2.5 mb-3 bg-amber-500/5 border border-amber-500/20 rounded-lg">
                <ShieldAlert size={13} className="text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[10px] text-amber-200/80 leading-relaxed">
                    Cloud tiers send your financial summary — balances, debts, income, spending by category —
                    to that provider. Free tiers commonly train on what you send them. Ollama and the built-in
                    analysis stay entirely on this device. With no keys saved, nothing leaves your machine.
                </p>
            </div>

            <div className="space-y-2">
                {config.tiers.map((providerId, i) => {
                    const provider = PROVIDERS[providerId];
                    if (!provider) return null;
                    const key = config.keys?.[providerId] || '';
                    const state = probe[providerId] || {};
                    const enabled = !provider.keyLabel || !!key;
                    const isActive = activeBrain?.providerId === providerId;

                    return (
                        <div key={providerId}
                            className={`p-3 rounded-lg border transition-all ${
                                isActive ? 'bg-emerald-500/5 border-emerald-500/30' : 'bg-black/20 border-white/5'
                            }`}>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="flex flex-col">
                                    <button onClick={() => move(i, -1)} disabled={i === 0}
                                        className="text-slate-600 hover:text-emerald-400 disabled:opacity-20 disabled:hover:text-slate-600">
                                        <ChevronUp size={12} />
                                    </button>
                                    <button onClick={() => move(i, 1)} disabled={i === config.tiers.length - 1}
                                        className="text-slate-600 hover:text-emerald-400 disabled:opacity-20 disabled:hover:text-slate-600">
                                        <ChevronDown size={12} />
                                    </button>
                                </div>
                                <span className="text-[9px] uppercase tracking-wider font-bold text-slate-500 w-24 shrink-0 leading-tight">
                                    {TIER_NAMES[i] || `Tier ${i + 1}`}
                                </span>
                                <span className={`text-xs font-semibold ${enabled ? 'text-white' : 'text-slate-500'}`}>
                                    {provider.label}
                                </span>
                                {provider.local && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                        private
                                    </span>
                                )}
                                {isActive && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                                        answered last
                                    </span>
                                )}
                                <span className="flex-1" />
                                <button onClick={() => test(providerId)} disabled={!enabled || state.loading}
                                    className="text-[10px] px-2 py-1 rounded-md bg-white/5 border border-white/10 text-slate-300 hover:border-emerald-500/30 disabled:opacity-30">
                                    {state.loading ? <Loader2 size={10} className="animate-spin" /> : 'Test'}
                                </button>
                            </div>

                            <p className="text-[10px] text-slate-500 mb-2 ml-[104px]">{provider.note}</p>

                            <div className="ml-[104px] space-y-2">
                                {provider.keyLabel && (
                                    <div className="flex gap-2 items-center">
                                        <input
                                            type={reveal[providerId] ? 'text' : 'password'}
                                            value={key}
                                            onChange={e => setKey(providerId, e.target.value)}
                                            placeholder={`${provider.keyLabel} — ${provider.keyHint}`}
                                            className="flex-1 bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-600 font-mono"
                                        />
                                        <button onClick={() => setReveal(r => ({ ...r, [providerId]: !r[providerId] }))}
                                            className="text-[10px] text-slate-500 hover:text-slate-300 px-1">
                                            {reveal[providerId] ? 'hide' : 'show'}
                                        </button>
                                        <a href={provider.keyUrl} target="_blank" rel="noreferrer"
                                            className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 shrink-0">
                                            Get key <ExternalLink size={9} />
                                        </a>
                                    </div>
                                )}

                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-slate-500 shrink-0">Model</span>
                                    <select
                                        value={config.models?.[providerId] || 'auto'}
                                        onChange={e => setModel(providerId, e.target.value)}
                                        className="flex-1 bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white">
                                        <option value="auto">Auto — best available (recommended)</option>
                                        {(state.models || []).map(m => (
                                            <option key={m.id} value={m.id}>{m.id}</option>
                                        ))}
                                        {config.models?.[providerId] && config.models[providerId] !== 'auto'
                                            && !(state.models || []).some(m => m.id === config.models[providerId]) && (
                                            <option value={config.models[providerId]}>{config.models[providerId]}</option>
                                        )}
                                    </select>
                                </div>

                                {state.error && (
                                    <p className="text-[10px] text-red-400">{state.error}</p>
                                )}
                                {state.models && (
                                    <p className="text-[10px] text-emerald-400 flex items-center gap-1">
                                        <Check size={10} />
                                        {state.models.length} model{state.models.length === 1 ? '' : 's'} reachable · auto picks{' '}
                                        <code className="font-mono text-emerald-300">{state.models[0].id}</code>
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="flex items-center justify-between mt-3">
                <button onClick={() => update({ tiers: DEFAULT_TIERS })}
                    className="text-[10px] text-slate-500 hover:text-slate-300">
                    Reset tier order
                </button>
                <p className="text-[10px] text-slate-500">
                    If every tier fails, the built-in rule-based analysis always answers.
                </p>
            </div>
        </div>
    );
}
