import React, { useRef, useEffect } from 'react';
import { Bot, X, Sparkles, ChevronRight, Loader2, Send } from 'lucide-react';

const AIAdvisor = React.memo(function AIAdvisor({
    chatMessages,
    chatInput,
    chatLoading,
    advisorReportGenerated,
    transactions,
    ollamaOnline,
    showOllamaGuide,
    setChatInput,
    setAdvisorReportGenerated,
    setActiveTab,
    setShowOllamaGuide,
    sendChat,
    chatEndRef,
}) {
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
                        <p className="text-xs text-slate-400">Powered by smart analysis · Your data never leaves your device</p>
                    </div>
                    <button onClick={() => setShowOllamaGuide(g => !g)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all ${
                            ollamaOnline === true  ? 'bg-emerald-500/10 border-emerald-500/20' :
                            ollamaOnline === false ? 'bg-amber-500/10 border-amber-500/25 hover:bg-amber-500/15' :
                            'bg-slate-500/10 border-slate-500/20'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${ollamaOnline === true ? 'bg-emerald-400 pulse-dot' : ollamaOnline === false ? 'bg-amber-400' : 'bg-slate-400 pulse-dot'}`} />
                        <span className={`text-[10px] font-medium ${ollamaOnline === true ? 'text-emerald-400' : ollamaOnline === false ? 'text-amber-400' : 'text-slate-400'}`}>
                            {ollamaOnline === true ? 'Ollama connected' : ollamaOnline === false ? 'Offline mode — setup?' : 'Ready'}
                        </span>
                    </button>
                </div>
                {/* Ollama setup guide — shows when offline or toggled */}
                {(ollamaOnline === false || showOllamaGuide) && (
                    <div className="mx-4 mb-3 p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl">
                        <div className="flex items-start justify-between gap-2 mb-2">
                            <p className="text-xs font-semibold text-amber-300">🤖 Connect Ollama for full AI responses</p>
                            <button onClick={() => setShowOllamaGuide(false)} className="text-slate-600 hover:text-slate-400 shrink-0"><X size={13} /></button>
                        </div>
                        <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">Currently using rule-based analysis. For conversational AI with full context, install Ollama and load the qwen3:8b model.</p>
                        <div className="space-y-1.5">
                            {[
                                { n: 1, label: 'Install Ollama', cmd: 'brew install ollama  (or download from ollama.com)' },
                                { n: 2, label: 'Start the server', cmd: 'ollama serve' },
                                { n: 3, label: 'Pull the model', cmd: 'ollama pull qwen3:8b' },
                            ].map(s => (
                                <div key={s.n} className="flex items-start gap-2">
                                    <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">{s.n}</span>
                                    <div>
                                        <p className="text-[11px] text-slate-300 font-medium">{s.label}</p>
                                        <code className="text-[10px] text-amber-300/80 font-mono">{s.cmd}</code>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-3">Your financial data never leaves your device. Ollama runs 100% locally.</p>
                    </div>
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
