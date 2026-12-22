import { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { api } from '../api';
import { CopilotResponse } from '../types';

interface AiCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
}

const PRESET_QUESTIONS = [
  'What is our current revenue?',
  'Which products generate the most revenue?',
  'Which regions perform best?',
  'Who are our most valuable customers?',
  'Which customers are likely to churn?',
  'What will sales look like next month?',
  'Which products are likely to have high demand?',
  'What are the most common complaints?',
  'Which products should be recommended to a customer?',
];

function renderBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {p.slice(2, -2)}
        </strong>
      );
    }
    if (p.startsWith('_') && p.endsWith('_')) {
      return (
        <em key={i} className="italic text-slate-600">
          {p.slice(1, -1)}
        </em>
      );
    }
    if (p.startsWith('`') && p.endsWith('`')) {
      return (
        <code key={i} className="px-1 py-0.5 rounded bg-slate-100 text-indigo-700 font-mono text-[11px]">
          {p.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{p}</span>;
  });
}

export default function AiCopilotDrawer({ open, onClose }: AiCopilotDrawerProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    { role: 'user' | 'assistant'; text: string; meta?: CopilotResponse }[]
  >([
    {
      role: 'assistant',
      text: 'Hi! I am the AI Assistant for the **AI-Powered Customer & Business Intelligence Platform**. Ask any business question about sales, regions, customers, churn risk, forecasts, demand, reviews, or product recommendations — every answer is queried live from the SQLite database.',
    },
  ]);

  if (!open) return null;

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res: CopilotResponse = await api.askCopilot(q);
      setMessages((m) => [...m, { role: 'assistant', text: res.answer, meta: res }]);
    } catch (err: any) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: `Sorry, could not process that query: ${err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-950 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold leading-tight">AI Business Copilot</h2>
              <p className="text-[11px] text-slate-400">AI-Powered Customer &amp; Business Intelligence Platform</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Questions */}
        <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/80">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-indigo-500" />
            Quick Business Questions
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {PRESET_QUESTIONS.map((pq) => (
              <button
                key={pq}
                onClick={() => ask(pq)}
                className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition-colors"
              >
                {pq}
              </button>
            ))}
          </div>
        </div>

        {/* Chat history */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-md'
                    : 'bg-slate-50 border border-slate-200/80 text-slate-700 rounded-bl-md'
                }`}
              >
                {msg.meta?.category && (
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 mb-1.5">
                    {msg.meta.category}
                  </div>
                )}
                <div className="space-y-1">
                  {msg.text.split('\n').map((line, li) => (
                    <p key={li} className={line.startsWith('- ') ? 'pl-2' : ''}>
                      {msg.role === 'user' ? line : renderBold(line)}
                    </p>
                  ))}
                </div>
                {msg.meta?.sql_used && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/70 text-[10px] font-mono text-slate-500 truncate">
                    Source: {msg.meta.sql_used}
                  </div>
                )}
                {msg.meta?.follow_ups && msg.meta.follow_ups.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.meta.follow_ups.map((f) => (
                      <button
                        key={f}
                        onClick={() => ask(f)}
                        className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-500">
                Querying database &amp; generating insight…
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="p-3 border-t border-slate-200 bg-white flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about revenue, churn, demand, complaints…"
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 text-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
