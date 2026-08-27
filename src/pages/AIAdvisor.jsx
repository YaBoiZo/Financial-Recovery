import React, { useRef, useEffect } from 'react';
import { Bot, Sparkles, ChevronRight, Loader2, Send, Settings2 } from 'lucide-react';
import BrainSettings from '../components/BrainSettings';

const AIAdvisor = React.memo(function AIAdvisor({
    chatMessages,
    chatInput,
    chatLoading,
    advisorReportGenerated,
    transactions,
    brainConfig,
    setBrainConfig,
    activeBrain,
    showBrainPanel,
    setChatInput,
    setAdvisorReportGenerated,
    setActiveTab,
    setShowBrainPanel,
    sendChat,
    chatEndRef,
}) {
    // The status pill reflects which tier actually produced the last answer,
    // not which one we hope is available.
    const onCloud = activeBrain && activeBrain.providerId !== 'local' && activeBrain.providerId !== 'ollama';
    const pill = !activeBrain
        ? { tone: 'slate', text: 'Choose a brain' }
        : activeBrain.providerId === 'local'
            ? { tone: 'amber', text: 'Built-in analysis' }
            : { tone: 'emerald', text: activeBrain.label };
    return (
        <div className="flex flex-col h-[calc(100vh-180px)] animate-fade-in">
            <div className="glass-card flex-1 flex flex-col overflow-hidden">
                {/* Chat Header */}
                <div className="p-4 border-b border-white/5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center">
                        <Bot size={20} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-white">Financial Advisor AI</h3>
                        <p className="text-xs text-slate-400">
                            {activeBrain?.model
                                ? <>Running <span className="font-mono text-slate-300">{activeBrain.model}</span>{onCloud ? ' · sent to the cloud' : ' · stays on this device'}</>
                                : 'Tiered models with automatic fallback'}
                        </p>
                    </div>
                    <button onClick={() => setShowBrainPanel(g => !g)}
                        title="Model tiers"
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all ${
                            pill.tone === 'emerald' ? 'bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/15' :
                            pill.tone === 'amber'   ? 'bg-amber-500/10 border-amber-500/25 hover:bg-amber-500/15' :
                            'bg-slate-500/10 border-slate-500/20 hover:bg-slate-500/15'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                            pill.tone === 'emerald' ? 'bg-emerald-400 pulse-dot' :
                            pill.tone === 'amber' ? 'bg-amber-400' : 'bg-slate-400 pulse-dot'
                        }`} />
                        <span className={`text-[10px] font-medium ${
                            pill.tone === 'emerald' ? 'text-emerald-400' :
                            pill.tone === 'amber' ? 'text-amber-400' : 'text-slate-400'
                        }`}>{pill.text}</span>
                        <Settings2 size={10} className="text-slate-500" />
                    </button>
                </div>
                {showBrainPanel && (
                    <BrainSettings
                        config={brainConfig}
                        setConfig={setBrainConfig}
                        activeBrain={activeBrain}
                        onClose={() => setShowBrainPanel(false)}
                    />
                )}

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {chatMessages.length === 0 && !chatLoading && (
                        <div className="flex flex-col items-center justify-center h-full text-center px-4">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/20 flex items-center justify-center mb-5">
                                <Sparkles size={28} className="text-emerald-400" />
                            </div>
                            <h3 className="text-white font-semibold mb-2">
                                {transactions.length > 0 ? 'Ready to analyze your finances' : 'Your personal finance advisor'}
                            </h3>
                            <p className="text-slate-400 text-sm max-w-sm leading-relaxed">
                                {transactions.length > 0
                                    ? 'I have your financial data loaded. Ask me anything, or generate a full report to see where you stand and exactly what to do next.'
                                    : 'Import your bank transactions first — then I\'ll generate a personalized report with specific actions based on your real numbers.'}
                            </p>
                            {transactions.length > 0 && !advisorReportGenerated && (
                                <button onClick={() => { setAdvisorReportGenerated(true); sendChat('Generate my comprehensive financial health report', true); }}
                                    className="mt-5 btn-primary px-5 py-2.5 text-white text-sm">
                                    Generate My Financial Report
                                </button>
                            )}
                            {transactions.length === 0 && (
                                <button onClick={() => setActiveTab('transactions')}
                                    className="mt-5 btn-primary px-5 py-2.5 text-white text-sm">
                                    Import Transactions <ChevronRight size={14} className="inline ml-1" />
                                </button>
                            )}
                        </div>
                    )}
                    {chatMessages.map((m, i) => (
                        <div key={i} className={`flex ${m.role === 'user' && !m.isSystem ? 'justify-end' : 'justify-start'}`}>
                            {m.isSystem ? null : (
                                <div className={`max-w-[85%] px-4 py-3 text-sm leading-relaxed ${m.role === 'user' ? 'chat-bubble-user text-white' : 'chat-bubble-ai text-slate-200'}`}>
                                    {m.role === 'assistant' ? (
                                        <div className="whitespace-pre-wrap" dangerouslySetInnerHTML={{
                                            __html: m.content
                                                .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white">$1</strong>')
                                                .replace(/#{1,3}\s(.+)/g, '<h4 class="text-emerald-400 font-semibold mt-3 mb-1">$1</h4>')
                                                .replace(/^- (.+)/gm, '<span class="block ml-2">• $1</span>')
                                                .replace(/(\d+)\.\s/g, '<span class="text-emerald-400 font-mono font-bold">$1. </span>')
                                        }} />
                                    ) : m.content}
                                </div>
                            )}
                        </div>
                    ))}
                    {chatLoading && (
                        <div className="flex justify-start">
                            <div className="chat-bubble-ai px-4 py-3 flex items-center gap-2">
                                <Loader2 size={16} className="animate-spin text-emerald-400" />
                                <span className="text-sm text-slate-400">Analyzing your finances...</span>
                            </div>
                        </div>
                    )}
                    <div ref={chatEndRef} />
                </div>

                {/* Chat Input */}
                <div className="p-4 border-t border-white/5">
                    <div className="flex gap-2">
                        <input value={chatInput} onChange={e => setChatInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendChat(chatInput)}
                            placeholder="Ask about your finances..."
                            className="flex-1 bg-surface-light border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500" />
                        <button onClick={() => sendChat(chatInput)} disabled={chatLoading || !chatInput.trim()}
                            className="btn-primary disabled:opacity-40 disabled:shadow-none text-white px-4">
                            <Send size={18} />
                        </button>
                    </div>
                    <div className="flex gap-2 mt-2 flex-wrap">
                        {['How can I reduce spending?', 'Best debt payoff strategy?', 'Am I saving enough?', 'Generate my financial report'].map(q => (
                            <button key={q} onClick={() => sendChat(q)}
                                className="text-xs bg-surface-light border border-white/5 text-slate-400 hover:text-white hover:border-emerald-500/30 rounded-lg px-3 py-1.5 transition-all">
                                {q}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
});

export default AIAdvisor;
