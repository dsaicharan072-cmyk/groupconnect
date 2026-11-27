// ============================================================
//  client/src/components/ChatPanel.tsx
//  Movable & Expandable Floating Proximity Chat (Prompt 5 Item 7)
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { NearbyPlayer, ChatMessage } from '../shared/types';
import {
  sendChatMessage,
  toggleMutePlayer,
  isPlayerMuted,
  onHistoryChange,
  markAllAsRead,
} from '../services/chatService';
import './ChatPanel.css';

interface ChatPanelProps {
  nearby: NearbyPlayer[];
  myNickname: string;
  onStartVideoCall?: (targetId: string) => void;
}

interface ChatLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  isCollapsed: boolean;
  isMaximized: boolean;
}

const STORAGE_KEY = 'groupconnect_chat_panel_v5';

function getDefaultLayout(): ChatLayout {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const width = Math.min(360, Math.max(280, Math.round(vw * 0.3)));
  const height = Math.min(380, Math.max(260, Math.round(vh * 0.4)));
  return {
    x: 24,
    y: Math.max(76, vh - height - 36),
    width,
    height,
    isCollapsed: false,
    isMaximized: false,
  };
}

function loadSavedLayout(): ChatLayout {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        typeof parsed.x === 'number' &&
        typeof parsed.y === 'number' &&
        typeof parsed.width === 'number' &&
        typeof parsed.height === 'number'
      ) {
        return parsed;
      }
    }
  } catch {}
  return getDefaultLayout();
}

export default function ChatPanel({ nearby, myNickname, onStartVideoCall }: ChatPanelProps) {
  const [layout, setLayout] = useState<ChatLayout>(loadSavedLayout);
  const [preMaximized, setPreMaximized] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const [targetId, setTargetId] = useState<'nearby' | string>('nearby');
  const [text, setText] = useState('');
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Dragging state
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, initialX: 0, initialY: 0 });

  // Resizing state
  const isResizingRef = useRef(false);
  const resizeStartRef = useRef({ mouseX: 0, mouseY: 0, initialW: 0, initialH: 0 });

  // Save layout changes to localStorage
  const saveLayout = useCallback((newLayout: ChatLayout) => {
    setLayout(newLayout);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newLayout));
    } catch {}
  }, []);

  // Clamp layout to viewport
  const clampLayout = useCallback(
    (l: ChatLayout): ChatLayout => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxWidth = Math.max(280, Math.round(vw * 0.8));
      const maxHeight = Math.max(200, Math.round(vh * 0.8));

      const width = Math.min(maxWidth, Math.max(280, l.width));
      const height = Math.min(maxHeight, Math.max(200, l.height));
      const x = Math.max(10, Math.min(vw - width - 10, l.x));
      const y = Math.max(60, Math.min(vh - height - 10, l.y));

      return { ...l, x, y, width, height };
    },
    []
  );

  // Re-clamp on window resize
  useEffect(() => {
    const handleResize = () => {
      if (!layout.isMaximized) {
        setLayout((prev) => clampLayout(prev));
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [clampLayout, layout.isMaximized]);

  // Subscribe to in-memory chat history updates
  useEffect(() => {
    const unsub = onHistoryChange((newHistory, unread) => {
      setHistory(newHistory);
      setUnreadCount(unread);
    });
    return unsub;
  }, []);

  // Scroll to bottom when history updates
  useEffect(() => {
    if (!layout.isCollapsed) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [history, layout.isCollapsed]);

  // Keyboard shortcut listener: Enter focuses chat, Esc blurs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (document.activeElement !== inputRef.current) {
          e.preventDefault();
          if (layout.isCollapsed) {
            saveLayout({ ...layout, isCollapsed: false });
          }
          inputRef.current?.focus();
        }
      } else if (e.key === 'Escape') {
        if (document.activeElement === inputRef.current) {
          inputRef.current?.blur();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [layout, saveLayout]);

  // If selected target is no longer nearby, fallback to 'nearby'
  useEffect(() => {
    if (targetId !== 'nearby' && !nearby.some((p) => p.id === targetId)) {
      setTargetId('nearby');
    }
  }, [nearby, targetId]);

  // --- DRAG HANDLERS ---
  const handleDragPointerDown = (e: React.PointerEvent) => {
    if (layout.isMaximized) return;
    // Don't drag if clicking buttons or select
    const target = e.target as HTMLElement;
    if (target.closest('button, select, input')) return;

    e.preventDefault();
    e.stopPropagation();

    isDraggingRef.current = true;
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialX: layout.x,
      initialY: layout.y,
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (!isDraggingRef.current) return;
      ev.preventDefault();
      const dx = ev.clientX - dragStartRef.current.mouseX;
      const dy = ev.clientY - dragStartRef.current.mouseY;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nextX = Math.max(10, Math.min(vw - layout.width - 10, dragStartRef.current.initialX + dx));
      const nextY = Math.max(60, Math.min(vh - layout.height - 10, dragStartRef.current.initialY + dy));

      setLayout((prev) => ({ ...prev, x: nextX, y: nextY }));
    };

    const handlePointerUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setLayout((current) => {
          saveLayout(current);
          return current;
        });
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  // --- RESIZE HANDLERS ---
  const handleResizePointerDown = (e: React.PointerEvent) => {
    if (layout.isMaximized) return;
    e.preventDefault();
    e.stopPropagation();

    isResizingRef.current = true;
    resizeStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialW: layout.width,
      initialH: layout.height,
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (!isResizingRef.current) return;
      ev.preventDefault();
      const dx = ev.clientX - resizeStartRef.current.mouseX;
      const dy = ev.clientY - resizeStartRef.current.mouseY;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxW = Math.max(280, Math.round(vw * 0.8));
      const maxH = Math.max(200, Math.round(vh * 0.8));

      const nextW = Math.min(maxW, Math.max(280, resizeStartRef.current.initialW + dx));
      const nextH = Math.min(maxH, Math.max(200, resizeStartRef.current.initialH + dy));

      setLayout((prev) => ({ ...prev, width: nextW, height: nextH }));
    };

    const handlePointerUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
        setLayout((current) => {
          saveLayout(current);
          return current;
        });
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  // --- TOGGLE MAXIMIZE ---
  const handleToggleMaximize = () => {
    if (layout.isMaximized) {
      // Restore
      const restored = preMaximized || getDefaultLayout();
      const next: ChatLayout = {
        ...layout,
        ...restored,
        isMaximized: false,
      };
      saveLayout(next);
      setPreMaximized(null);
    } else {
      // Maximize to right 1/3
      setPreMaximized({
        x: layout.x,
        y: layout.y,
        width: layout.width,
        height: layout.height,
      });

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxW = Math.max(340, Math.round(vw / 3));
      const maxH = Math.max(300, vh - 96);
      const next: ChatLayout = {
        ...layout,
        x: vw - maxW - 16,
        y: 76,
        width: maxW,
        height: maxH,
        isMaximized: true,
        isCollapsed: false,
      };
      saveLayout(next);
    }
  };

  // --- TOGGLE COLLAPSE ---
  const handleToggleCollapse = () => {
    const nextCollapsed = !layout.isCollapsed;
    saveLayout({ ...layout, isCollapsed: nextCollapsed });
    if (!nextCollapsed) {
      markAllAsRead();
    }
  };

  // --- SEND MESSAGE ---
  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() || isSending || nearby.length === 0) return;

    setIsSending(true);
    setErrorMessage(null);

    const to = targetId === 'nearby' ? 'nearby' : [targetId];
    const ack = await sendChatMessage(text, to, myNickname);

    setIsSending(false);
    if (!ack.ok) {
      setErrorMessage(ack.error || 'Failed to send message');
    } else {
      setText('');
      setErrorMessage(null);
    }
  };

  const hasNearby = nearby.length > 0;

  // Render Collapsed Floating Pill/Bubble
  if (layout.isCollapsed) {
    return (
      <div
        className="chat-collapsed-root"
        style={{
          left: `${layout.x}px`,
          top: `${layout.y}px`,
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          id="chat-collapsed-bubble"
          className="chat-collapsed-bubble"
          onClick={handleToggleCollapse}
          title="Expand Chat"
        >
          💬 Chat
          {unreadCount > 0 && <span className="chat-unread-badge">{unreadCount}</span>}
        </button>
      </div>
    );
  }

  return (
    <div
      id="chat-window-container"
      className={`chat-window-container ${layout.isMaximized ? 'is-maximized' : ''}`}
      style={{
        left: `${layout.x}px`,
        top: `${layout.y}px`,
        width: `${layout.width}px`,
        height: `${layout.height}px`,
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="chat-window-card">
        {/* Draggable Title Header */}
        <div
          id="chat-drag-header"
          className="chat-window-header"
          onPointerDown={handleDragPointerDown}
        >
          <div className="chat-window-title">
            <span className="chat-drag-grip">⋮⋮</span>
            <span>💬 Proximity Chat</span>
            {unreadCount > 0 && <span className="chat-unread-badge">{unreadCount}</span>}
          </div>

          <div className="chat-window-actions">
            <button
              id="chat-maximize-btn"
              className="chat-action-btn"
              onClick={handleToggleMaximize}
              title={layout.isMaximized ? 'Restore Window' : 'Maximize to Right Side'}
              aria-label={layout.isMaximized ? 'Restore' : 'Maximize'}
            >
              {layout.isMaximized ? '🗗' : '🗖'}
            </button>
            <button
              id="chat-collapse-btn"
              className="chat-action-btn"
              onClick={handleToggleCollapse}
              title="Minimize Chat"
              aria-label="Minimize"
            >
              ─
            </button>
          </div>
        </div>

        {/* Target Selector Toolbar */}
        <div className="chat-toolbar">
          <div className="chat-target-select-wrap">
            <span>To:</span>
            <select
              id="chat-target-select"
              className="chat-target-select"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value as any)}
              disabled={!hasNearby}
            >
              <option value="nearby">All nearby ({nearby.length})</option>
              {nearby.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname} ({p.distance}t)
                </option>
              ))}
            </select>
          </div>
          <span className="chat-nearby-indicator">
            {hasNearby ? `🟢 ${nearby.length} nearby` : '⚪ No one nearby'}
          </span>
        </div>

        {/* Scrollable Message History Body */}
        <div className="chat-messages-container" id="chat-messages-scroll">
          {history.length === 0 ? (
            <div className="chat-history-empty">
              <span>No messages yet. Walk close to colleagues (&le; 2 tiles) to chat!</span>
            </div>
          ) : (
            history.map((msg) => {
              const isSelf = msg.from.nickname === myNickname || msg.from.nickname === 'You';
              const targetUserIdOrId = msg.from.userId || msg.from.id;
              const muted = isPlayerMuted(targetUserIdOrId);

              return (
                <div key={msg.id} className="chat-message-bubble">
                  <div className="chat-message-meta">
                    <span className={`chat-sender-name ${isSelf ? 'is-self' : ''}`}>
                      {msg.from.nickname}
                      {msg.private && <span className="chat-private-tag">Direct</span>}
                    </span>
                    <span className="chat-time">
                      {new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div className="chat-message-body">{msg.text}</div>

                  {!isSelf && (
                    <div className="chat-item-actions">
                      <button
                        className="chat-micro-action-btn"
                        onClick={() => toggleMutePlayer(targetUserIdOrId, !muted)}
                      >
                        {muted ? '🔊 Unmute' : '🔇 Mute'}
                      </button>
                      {onStartVideoCall && (
                        <button
                          className="chat-micro-action-btn chat-video-call-action"
                          onClick={() => onStartVideoCall(msg.from.id)}
                        >
                          📹 Video call
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input & Send Footer */}
        <form className="chat-input-bar" onSubmit={handleSend}>
          <input
            id="chat-input"
            ref={inputRef}
            type="text"
            className="chat-input"
            placeholder={hasNearby ? 'Type a message... (Enter to send)' : 'No one nearby'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!hasNearby}
            maxLength={500}
            autoComplete="off"
          />
          <button
            id="chat-send-btn"
            type="submit"
            className="chat-send-btn"
            disabled={!hasNearby || !text.trim() || isSending}
          >
            Send
          </button>
        </form>

        {errorMessage && <div className="chat-error-banner">{errorMessage}</div>}

        {/* Bottom-Right Corner Resize Handle */}
        {!layout.isMaximized && (
          <div
            id="chat-resize-handle"
            className="chat-resize-handle"
            onPointerDown={handleResizePointerDown}
            title="Drag to resize chat window"
          >
            <span className="chat-resize-grip">◢</span>
          </div>
        )}
      </div>
    </div>
  );
}
