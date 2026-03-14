import React, { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import { Send, Bot } from 'lucide-react';

const EXAMPLE_PROMPTS = [
  'Which products are low on stock?',
  'What are my pending receipts?',
  'Summarize inventory health this week',
  'Which product will stockout soonest?',
];

export default function StockMindPanel({ onClose, pageContext }) {
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      text: "Hi! I'm StockMind 🤖 Ask me anything about your inventory — stock levels, pending operations, or insights.",
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (text) => {
    const query = text || input.trim();
    if (!query) return;
    setInput('');
    setMessages(m => [...m, { role: 'user', text: query }]);
    setLoading(true);
    try {
      const { data } = await api.post('/ai/stockmind/', { query, page_context: pageContext });
      setMessages(m => [...m, { role: 'ai', text: data.response, type: data.type }]);
    } catch (e) {
      setMessages(m => [...m, { role: 'ai', text: 'Sorry, StockMind is unavailable right now.', type: 'error' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="stockmind-panel">
      <div className="stockmind-header">
        <div className="stockmind-avatar"><Bot size={18} /></div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>StockMind AI</div>
          <div style={{ fontSize: 11, opacity: 0.6 }}>Inventory Assistant</div>
        </div>
        <button
          onClick={onClose}
          style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
        >✕</button>
      </div>

      {messages.length === 1 && (
        <div className="sm-chips">
          {EXAMPLE_PROMPTS.map(p => (
            <button key={p} className="sm-chip" onClick={() => send(p)}>{p}</button>
          ))}
        </div>
      )}

      <div className="stockmind-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`sm-msg sm-msg-${msg.role}`}>
            <div className={`sm-bubble sm-bubble-${msg.role === 'user' ? 'user' : msg.type === 'error' ? 'error' : 'ai'}`}>
              {msg.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="sm-msg sm-msg-ai">
            <div className="sm-bubble sm-bubble-ai" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block', fontSize: 14 }}>⟳</span>
              Thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="stockmind-input-row">
        <textarea
          ref={inputRef}
          className="stockmind-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Ask anything about inventory..."
          rows={1}
        />
        <button
          className="ci-btn ci-btn-primary"
          style={{ padding: '8px 12px', borderRadius: 10 }}
          onClick={() => send()}
          disabled={loading || !input.trim()}
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
