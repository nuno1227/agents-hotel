import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { GambiarraSession } from '../browserMock.js';

interface PromptBarProps {
  mobile?: boolean;
  onSelectAgent?: (agentId: number) => void;
  onDeselect?: () => void;
}

function shortId(value: string | undefined, max = 18): string {
  const text = String(value || '');
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

function authToken(): string {
  return new URLSearchParams(location.hash.slice(1)).get('ga') || '';
}

function folderLabel(cwd?: string): string {
  if (!cwd) return '';
  const parts = cwd.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] || cwd;
}

export function PromptBar({ mobile = false, onSelectAgent, onDeselect }: PromptBarProps) {
  const [sessions, setSessions] = useState<GambiarraSession[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [text, setText] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(
    null,
  );
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onSessions = (e: Event) => {
      const detail = (e as CustomEvent<GambiarraSession[]>).detail;
      if (Array.isArray(detail)) setSessions(detail);
    };
    const onSelect = (e: Event) => {
      const id = (e as CustomEvent<number | null>).detail ?? null;
      setSelectedId(id);
      setPickerOpen(false);
      setFeedback(null);
      if (id !== null) {
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener('ga-sessions', onSessions);
    window.addEventListener('ga-agent-select', onSelect);
    return () => {
      window.removeEventListener('ga-sessions', onSessions);
      window.removeEventListener('ga-agent-select', onSelect);
    };
  }, []);

  const selected = useMemo(
    () => (selectedId === null ? null : sessions.find((s) => s.agentId === selectedId) ?? null),
    [sessions, selectedId],
  );

  const sortedSessions = useMemo(
    () =>
      sessions.slice().sort((a, b) => {
        const pa = a.promptable ? 1 : 0;
        const pb = b.promptable ? 1 : 0;
        if (pa !== pb) return pb - pa;
        const aa = a.activity === 'inicio' ? 1 : 0;
        const ab = b.activity === 'inicio' ? 1 : 0;
        if (aa !== ab) return ab - aa;
        return (b.at || 0) - (a.at || 0);
      }),
    [sessions],
  );

  const sendPrompt = useCallback(async () => {
    const message = text.trim();
    if (!selected || !message || busy) return;
    if (!selected.promptable) {
      setFeedback({
        kind: 'err',
        text: selected.promptHint || 'Esta fonte não suporta envio de prompt por aqui.',
      });
      return;
    }
    setBusy(true);
    setFeedback({ kind: 'info', text: `Enviando para ${selected.source}…` });
    try {
      const token = authToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch('/prompt', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          source: selected.source,
          session: selected.session,
          message,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        queued?: boolean;
        error?: string;
      };
      if (res.ok && data.ok) {
        setHistory((prev) => [message, ...prev.filter((m) => m !== message)].slice(0, 20));
        setHistoryIdx(-1);
        setText('');
        setFeedback({
          kind: 'ok',
          text: `Enviado para ${selected.source}${data.queued ? ' (na fila).' : ' (iniciado).'}` ,
        });
      } else {
        setFeedback({
          kind: 'err',
          text: data.error || `Falha ao enviar (HTTP ${res.status}).`,
        });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Erro de rede ao enviar o prompt.' });
    } finally {
      setBusy(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [selected, text, busy]);

  const posClass = mobile
    ? 'absolute left-10 right-10 bottom-10 z-30'
    : 'absolute left-10 bottom-76 z-30 max-w-[calc(100vw-20px)]';

  const pickerList = pickerOpen && sortedSessions.length > 0 && (
    <div className="w-[460px] max-w-[calc(100vw-20px)] max-h-[240px] overflow-y-auto pixel-panel p-6 flex flex-col gap-4">
      {sortedSessions.map((s) => {
        const isCurrent = s.agentId === selectedId;
        const folder = folderLabel(s.cwd);
        return (
          <button
            key={s.agentId}
            type="button"
            onClick={() => {
              setSelectedId(s.agentId);
              setPickerOpen(false);
              setFeedback(null);
              onSelectAgent?.(s.agentId);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
            className={`flex items-center justify-between gap-10 px-10 py-8 text-left cursor-pointer border ${
              isCurrent
                ? 'bg-active-bg border-accent-bright'
                : 'bg-bg-dark/60 border-transparent hover:bg-panel-hover hover:border-border'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="font-sans text-[14px] font-semibold text-text truncate">
                {s.source} · {shortId(s.target || s.session, 22)}
              </div>
              {folder && (
                <div className="font-sans text-[12px] text-text-muted truncate">{folder}</div>
              )}
            </div>
            <span
              className={`shrink-0 px-8 py-2 font-sans text-[12px] font-medium border ${
                s.promptable
                  ? 'bg-[#1b3d2b] border-[#387c56] text-[#8ef0b8]'
                  : 'bg-bg-thumb border-border text-text-muted'
              }`}
            >
              {s.promptable ? (s.activity === 'inicio' ? 'ativa' : 'pronta') : 'sem canal'}
            </span>
          </button>
        );
      })}
    </div>
  );

  if (!selected) {
    return (
      <div className={`${posClass} flex flex-col items-start gap-6 pointer-events-auto`}>
        {pickerList}
        <div className="pixel-panel px-12 py-8 flex items-center gap-10">
          <span className="inline-block size-8 shrink-0 bg-status-success" />
          <span className="font-sans text-[14px] text-text">
            Clique em um personagem para enviar prompt
          </span>
          {sortedSessions.length > 0 && (
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="px-10 py-4 bg-btn-bg hover:bg-btn-hover border border-border font-sans text-[13px] font-medium text-text cursor-pointer"
            >
              Sessões ({sortedSessions.length})
            </button>
          )}
        </div>
      </div>
    );
  }

  const folder = folderLabel(selected.cwd);

  return (
    <div className={`${posClass} flex flex-col items-start gap-6 pointer-events-auto`}>
      {pickerList}
      <div className="w-[480px] max-w-[calc(100vw-20px)] pixel-panel p-12 flex flex-col gap-8">
        <div className="flex items-center justify-between gap-8">
          <div className="flex items-center gap-8 min-w-0 flex-1">
            <span
              className={`inline-block size-10 shrink-0 ${
                selected.promptable ? 'bg-status-success' : 'bg-text-muted'
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="font-sans text-[14px] font-semibold text-text truncate">
                {selected.source} · {shortId(selected.target || selected.session, 24)}
              </div>
              {(folder || selected.channel) && (
                <div className="font-sans text-[12px] text-text-muted truncate">
                  {[folder, selected.channel ? `canal: ${selected.channel}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>
            <span
              className={`shrink-0 px-8 py-2 font-sans text-[12px] font-medium border ${
                selected.promptable
                  ? selected.activity === 'inicio'
                    ? 'bg-[#4a3616] border-[#9e7328] text-[#ffd580]'
                    : 'bg-[#1b3d2b] border-[#387c56] text-[#8ef0b8]'
                  : 'bg-bg-thumb border-border text-text-muted'
              }`}
            >
              {selected.promptable
                ? selected.activity === 'inicio'
                  ? 'trabalhando'
                  : 'pronta'
                : 'sem canal'}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {sortedSessions.length > 1 && (
              <button
                type="button"
                title="Trocar sessão"
                onClick={() => setPickerOpen((v) => !v)}
                className="px-8 py-4 bg-btn-bg hover:bg-btn-hover border border-border font-sans text-[12px] text-text cursor-pointer"
              >
                Trocar
              </button>
            )}
            <button
              type="button"
              title="Fechar seleção (Esc)"
              onClick={() => {
                setSelectedId(null);
                setPickerOpen(false);
                setFeedback(null);
                onDeselect?.();
              }}
              className="px-8 py-4 bg-btn-bg hover:bg-btn-hover border border-border font-sans text-[13px] font-bold text-text-muted hover:text-text cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {selected.promptable ? (
          <div className="flex items-stretch gap-8">
            <textarea
              ref={inputRef}
              rows={2}
              value={text}
              disabled={busy}
              onChange={(e) => {
                setText(e.target.value);
                setHistoryIdx(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setSelectedId(null);
                  setPickerOpen(false);
                  onDeselect?.();
                  return;
                }
                if (e.key === 'ArrowUp' && !text && history.length > 0) {
                  e.preventDefault();
                  const next = Math.min(historyIdx + 1, history.length - 1);
                  setHistoryIdx(next);
                  setText(history[next]);
                  return;
                }
                if (e.key === 'Enter' && (!e.shiftKey || e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void sendPrompt();
                }
              }}
              placeholder={`Prompt para ${selected.source}… (Enter envia · Shift+Enter quebra linha · ↑ histórico)`}
              className="flex-1 min-w-0 resize-none bg-bg-dark border-2 border-border px-10 py-8 font-sans text-[14px] leading-snug text-text placeholder:text-text-muted focus:border-accent-bright focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !text.trim()}
              onClick={() => void sendPrompt()}
              className="shrink-0 px-14 py-8 bg-accent hover:bg-accent-bright border-2 border-accent-bright font-sans text-[14px] font-semibold text-white disabled:opacity-(--btn-disabled-opacity) disabled:cursor-not-allowed cursor-pointer"
            >
              {busy ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
        ) : (
          <div className="bg-bg-dark border-2 border-border px-10 py-8 font-sans text-[13px] leading-snug text-text-muted">
            {selected.promptHint || 'Esta fonte não expõe canal local de prompt.'}
          </div>
        )}

        {feedback && (
          <div
            className={`font-sans text-[13px] leading-snug ${
              feedback.kind === 'ok'
                ? 'text-status-success'
                : feedback.kind === 'err'
                  ? 'text-[#ff8f99]'
                  : 'text-text-muted'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
