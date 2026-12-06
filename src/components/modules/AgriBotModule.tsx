import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { useAgri } from '../../context/AgriContext';
import { apiClient } from '../../lib/apiClient';
import type { UiLanguage } from '../../i18n/translations';
import { ErrorAlert, SourceBanner } from '../SourceNotice';

const STARTER_QUESTIONS: Record<UiLanguage, string[]> = {
  English: [
    'Best split Urea and DAP schedule for my active plot?',
    'When should I irrigate during hot afternoons to save water?',
    'How do I prevent early blight and whiteflies organically?',
    'Which short-duration Zaid crop fits after Rabi wheat?',
  ],
  Hindi: [
    'मेरे खेत के लिए यूरिया और डीएपी डालने का सही समय क्या है?',
    'गर्मी में सिंचाई कब करें ताकि पानी बचे?',
    'सफेद मक्खी और झुलसा रोग से जैविक बचाव कैसे करें?',
    'रबी गेहूँ के बाद जायद में कौन सी फसल बोएं?',
  ],
  Gujarati: [
    'મારા ખેતર માટે યુરિયા અને DAP ખાતર આપવાનો યોગ્ય સમય કયો છે?',
    'ગરમીમાં પાણી બચાવવા પિયત ક્યારે આપવું?',
    'સફેદ માખી અને પાનના ટપકાંથી જૈવિક બચાવ કેવી રીતે કરવો?',
    'રવિ ઘઉં પછી ઉનાળુ (ઝાયદ) પાકમાં શું વાવી શકાય?',
  ],
};

export function AgriBotModule() {
  const {
    activeFarm,
    chatMessages,
    saveChatTurn,
    clearChat,
    systemStatus,
    uiLanguage,
    setUiLanguage,
    textModelChoice,
    setTextModelChoice,
  } = useAgri();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [lastSource, setLastSource] = useState<'LIVE_OLLAMA' | 'RULE_BASELINE' | 'DEMO' | null>(null);
  const [lastModel, setLastModel] = useState<string | null>(null);
  const [lastNotice, setLastNotice] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, sending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;
    setError(null);
    setLastFailedMessage(null);
    setInput('');
    setSending(true);

    try {
      await saveChatTurn({
        farmId: activeFarm?.id,
        sender: 'user',
        content: trimmed,
        source: 'USER',
      });

      const historyPayload = chatMessages.slice(-8).map((m) => ({
        sender: m.sender,
        content: m.content,
      }));

      const res = await apiClient.chatAgriBot({
        message: trimmed,
        language: uiLanguage,
        modelOverride: textModelChoice,
        history: historyPayload,
        farmContext: activeFarm
          ? {
              name: activeFarm.name,
              district: activeFarm.district,
              state: activeFarm.state,
              areaAcres: activeFarm.areaAcres,
              soilType: activeFarm.soilType,
              irrigationType: activeFarm.irrigationType,
              season: activeFarm.season,
              currentCrop: activeFarm.currentCrop,
              soilPh: activeFarm.soilPh,
              nitrogen: activeFarm.nitrogen,
              phosphorus: activeFarm.phosphorus,
              potassium: activeFarm.potassium,
            }
          : undefined,
      });

      const replyText = typeof res?.reply === 'string' ? res.reply.trim() : '';
      if (!replyText) {
        throw new Error('AgriBot returned an empty response. Please try asking again.');
      }

      const normalizedSource = res.source === 'LIVE_OLLAMA' ? 'LIVE_OLLAMA' : 'RULE_BASELINE';
      setLastSource(normalizedSource);
      setLastModel(typeof res.model === 'string' && res.model.trim() ? res.model.trim() : null);
      setLastNotice(typeof res.notice === 'string' && res.notice.trim() ? res.notice.trim() : null);

      await saveChatTurn({
        ...(activeFarm?.id ? { farmId: activeFarm.id } : {}),
        sender: 'assistant',
        content: replyText,
        source: normalizedSource,
      });
    } catch (err) {
      setLastFailedMessage(trimmed);
      setError(err instanceof Error ? err.message : 'AgriBot could not reply right now.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#17211A]">AgriBot AI Assistant</h2>
          <p className="text-sm text-[#526157] mt-1">
            Farmer-friendly guidance in English, Hindi, or Gujarati.
            {activeFarm ? ` Using saved plot: ${activeFarm.name} (${activeFarm.areaAcres} ac).` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="AgriBot response language"
            value={uiLanguage}
            onChange={(e) => setUiLanguage(e.target.value as UiLanguage)}
            className="min-h-[40px] px-3 rounded-xl border border-[#D7E2D2] bg-white text-xs font-semibold text-[#17211A]"
          >
            <option value="English">English</option>
            <option value="Hindi">हिंदी (Hindi)</option>
            <option value="Gujarati">ગુજરાતી (Gujarati)</option>
          </select>
          <select
            aria-label="AgriBot AI model"
            value={textModelChoice}
            onChange={(e) => setTextModelChoice(e.target.value as 'llama3.2' | 'qwen2.5')}
            className="min-h-[40px] px-3 rounded-xl border border-[#D7E2D2] bg-white text-xs font-semibold text-[#17211A]"
          >
            <option value="llama3.2">Llama 3.2</option>
            <option value="qwen2.5">Qwen 2.5</option>
          </select>
          {chatMessages.length > 0 && (
            <button
              type="button"
              onClick={() => void clearChat()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D7E2D2] bg-white text-xs font-semibold text-[#526157] hover:text-[#DC2626] hover:border-red-200 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Chat
            </button>
          )}
        </div>
      </div>

      <SourceBanner
        source={lastSource ?? (systemStatus?.ollamaConfigured ? 'LIVE_OLLAMA' : 'RULE_BASELINE')}
        modelOrProvider={
          lastModel ??
          (systemStatus?.ollamaConfigured
            ? textModelChoice
            : 'agrismart-offline-advisor-v2')
        }
        notice={
          lastNotice ??
          (systemStatus?.ollamaConfigured
            ? 'Advisory guidance only — always verify chemical pesticides or dosages with your local KVK officer.'
            : 'Offline Advisory Mode: OLLAMA_API_KEY is not configured on the server, so AgriBot uses deterministic farming guidance.')
        }
      />

      {error && (
        <ErrorAlert
          message={error}
          onRetry={lastFailedMessage ? () => void sendMessage(lastFailedMessage) : undefined}
        />
      )}

      <section className="bg-white border border-[#D7E2D2] rounded-3xl flex flex-col h-[540px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {chatMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-6">
              <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center">
                <MessageSquare className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="font-display text-lg font-bold text-[#17211A]">
                  Ask AgriBot about your fields
                </h3>
                <p className="text-xs text-[#526157] leading-relaxed">
                  Pick a starter question below or ask in English, Hindi, or Gujarati about crops,
                  soil pH, irrigation, fertilizers, or pest prevention.
                </p>
              </div>
            </div>
          ) : (
            chatMessages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-[#166534] text-white'
                        : 'bg-[#F5F8F3] border border-[#D7E2D2] text-[#17211A]'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <span className="text-[11px] text-[#526157] mt-1 px-1">
                    {isUser
                      ? 'You'
                      : msg.source === 'LIVE_OLLAMA'
                        ? 'AgriBot · Live Ollama'
                        : 'AgriBot · Offline Advisory'}{' '}
                    ·{' '}
                    <span className="font-mono tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-start">
              <div className="rounded-2xl bg-[#F5F8F3] border border-[#D7E2D2] px-4 py-3 text-xs text-[#526157] animate-pulse">
                AgriBot is preparing guidance...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Starter Question Bar */}
        <div className="px-4 py-2.5 border-t border-[#E9EFE6] bg-[#F5F8F3]/60 flex items-center gap-2 overflow-x-auto">
          {STARTER_QUESTIONS[uiLanguage].map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => void sendMessage(q)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#D7E2D2] bg-white hover:border-[#166534] text-xs font-medium text-[#17211A] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Message Input */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-[#D7E2D2] bg-white flex items-center gap-2.5"
        >
          <label htmlFor="agribot-input" className="sr-only">
            Ask AgriBot a farming question
          </label>
          <input
            id="agribot-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about crops, soil, fertilizers, irrigation, or pests..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D7E2D2] bg-[#F5F8F3] text-sm focus:outline-none focus:border-[#166534] focus:bg-white"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message to AgriBot"
            className="min-h-[44px] px-4 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532D] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
