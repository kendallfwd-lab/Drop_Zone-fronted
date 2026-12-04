import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Copy, MessageSquarePlus, MessagesSquare, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, Send, Trash2, Sparkles } from 'lucide-react';
import { adminRequest } from '../api/adminApi.js';
import LightningMascot from './LightningMascot.jsx';
import { renderBoldMarkdown } from './BoldMarkdownText.jsx';
import '../styles/assistant-chat.css';

const prompts = [
  '¿Qué productos están bajo el mínimo?',
  '¿Cuántas unidades hay sin conteo confirmado?',
  '¿Cuánto vendimos en los últimos 7 días?',
  '¿Qué políticas de privacidad están cargadas?',
];
const now = () => new Date().toISOString();
const makeThread = () => ({ id: crypto.randomUUID(), title: 'Nueva conversación', createdAt: now(), updatedAt: now(), messages: [] });
const storageKey = user => `dropzone:assistant:v2:${user?.id || user?.sub || user?.email || 'admin'}`;

function loadStoredThreads(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '{}');
    const threads = Array.isArray(parsed.threads)
      ? parsed.threads.map(thread => ({ ...thread, messages: Array.isArray(thread.messages) ? thread.messages.map(({ demo, ...message }) => message) : [] }))
      : [];
    return { threads, activeId: parsed.activeId || null };
  }
  catch { return { threads: [], activeId: null }; }
}
function timeLabel(value) { return new Intl.DateTimeFormat('es-CR', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)); }

export default function AssistantChat({ user }) {
  const key = storageKey(user);
  const initial = useMemo(() => loadStoredThreads(key), [key]);
  const [threads, setThreads] = useState(initial.threads);
  const [activeId, setActiveId] = useState(initial.activeId);
  const [draft, setDraft] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyCollapsed, setHistoryCollapsed] = useState(() => {
    try { return localStorage.getItem(`dropzone:assistant:history-collapsed:${key}`) === 'true'; }
    catch { return false; }
  });
  const [answerMode, setAnswerMode] = useState('data');
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const endRef = useRef(null);
  const messagesRef = useRef(null);
  const followLatestRef = useRef(true);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const current = threads.find(thread => thread.id === activeId) || null;
  const visibleThreads = threads.filter(thread => thread.title.toLowerCase().includes(historySearch.toLowerCase())).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  useEffect(() => { adminRequest('/agents').then(result => { setAgents(result.items || []); setSelectedAgent(result.items?.[0]?.id || ''); setGeminiAvailable(Boolean(result.geminiAvailable)); }).catch(() => {}); }, []);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify({ threads: threads.slice(0, 30), activeId })); } catch { /* El historial de este navegador puede estar desactivado o lleno. */ } }, [key, threads, activeId]);
  useEffect(() => { try { localStorage.setItem(`dropzone:assistant:history-collapsed:${key}`, String(historyCollapsed)); } catch { /* La preferencia visual es opcional. */ } }, [key, historyCollapsed]);
  useEffect(() => { if (followLatestRef.current) endRef.current?.scrollIntoView({ behavior: current?.messages?.length > 1 ? 'smooth' : 'auto', block: 'end' }); }, [activeId, current?.messages?.length, busy]);
  useEffect(() => { if (!current?.messages?.length && messagesRef.current) messagesRef.current.scrollTop = 0; }, [activeId, current?.messages?.length]);

  const newConversation = () => { const thread = makeThread(); followLatestRef.current = true; setShowJumpToLatest(false); setThreads(items => [thread, ...items].slice(0, 30)); setActiveId(thread.id); setDraft(''); };
  const resetAssistant = () => { followLatestRef.current = true; setShowJumpToLatest(false); setThreads([]); setActiveId(null); setDraft(''); setHistorySearch(''); setHistoryOpen(false); };
  const deleteConversation = (id, event) => {
    event?.stopPropagation();
    const next = threads.filter(thread => thread.id !== id);
    setThreads(next);
    if (activeId === id) setActiveId(next[0]?.id || null);
  };
  const sendMessage = async (event, text = draft) => {
    event?.preventDefault();
    const question = String(text || '').trim();
    if (!question || busy) return;
    const thread = current || makeThread();
    const userMessage = { id: crypto.randomUUID(), role: 'user', content: question, createdAt: now() };
    followLatestRef.current = true; setShowJumpToLatest(false); setDraft(''); setBusy(true);
    if (current) setThreads(items => items.map(item => item.id === thread.id ? { ...item, title: item.messages.length ? item.title : question.slice(0, 52), updatedAt: now(), messages: [...item.messages, userMessage] } : item));
    else { setThreads(items => [{ ...thread, title: question.slice(0, 52), updatedAt: now(), messages: [userMessage] }, ...items].slice(0, 30)); setActiveId(thread.id); }
    try {
      const result = answerMode === 'gemini' && selectedAgent ? await adminRequest(`/agents/${selectedAgent}/run`, { method: 'POST', body: JSON.stringify({ message: question }) }) : await adminRequest('/assistant/query', { method: 'POST', body: JSON.stringify({ message: question }) });
      const selectedAgentName = agents.find(agent => agent.id === selectedAgent)?.name;
      const assistantMessage = { id: crypto.randomUUID(), role: 'assistant', content: result.answer, sources: result.sources || (answerMode === 'gemini' ? [`Gemini · ${selectedAgentName || result.model || 'Agente'}`] : []), demo: Boolean(result.demo), createdAt: now() };
      setThreads(items => items.map(item => item.id === thread.id ? { ...item, updatedAt: now(), messages: [...item.messages, assistantMessage] } : item));
    } catch (error) {
      const assistantMessage = { id: crypto.randomUUID(), role: 'assistant', content: `No pude consultar la información ahora. ${error.message}`, sources: [], createdAt: now(), failed: true };
      setThreads(items => items.map(item => item.id === thread.id ? { ...item, updatedAt: now(), messages: [...item.messages, assistantMessage] } : item));
    } finally { setBusy(false); }
  };
  const onComposerKeyDown = event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); sendMessage(event); } };
  const handleMessagesScroll = event => { const element = event.currentTarget; const isAtLatest = element.scrollHeight - element.scrollTop - element.clientHeight < 48; followLatestRef.current = isAtLatest; setShowJumpToLatest(!isAtLatest); };
  const jumpToLatest = () => { followLatestRef.current = true; setShowJumpToLatest(false); endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); };
  const toggleHistory = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches) setHistoryOpen(value => !value);
    else setHistoryCollapsed(value => !value);
  };
  const historyToggleLabel = historyOpen ? 'Cerrar conversaciones' : historyCollapsed ? 'Mostrar conversaciones' : 'Ocultar conversaciones';

  return (
    <section className={`dz-assistant-app${historyOpen ? ' history-open' : ''}${historyCollapsed ? ' history-collapsed' : ''}`} aria-label="Chat IA de Drop Zone">
      <aside className="dz-chat-history">
        <div className="dz-chat-history-head"><div><b>Conversaciones</b><small>Solo visibles para tu usuario</small></div><button type="button" onClick={newConversation} title="Nueva conversación" aria-label="Nueva conversación"><MessageSquarePlus size={18}/></button></div>
        <label className="dz-chat-history-search"><Search size={15}/><input value={historySearch} onChange={event => setHistorySearch(event.target.value)} placeholder="Buscar chats"/></label>
        <button type="button" className="dz-chat-sidebar-collapse" onClick={() => { setHistoryCollapsed(true); setHistoryOpen(false); }} title="Ocultar conversaciones" aria-label="Ocultar conversaciones"><PanelLeftClose size={17}/><span>Ocultar conversaciones</span></button>
        <div className="dz-chat-thread-list">
          {visibleThreads.map(thread => <div key={thread.id} className={`dz-chat-thread ${activeId === thread.id ? 'active' : ''}`}><button type="button" className="dz-chat-thread-open" onClick={() => { setActiveId(thread.id); setHistoryOpen(false); }}><span className="dz-thread-icon"><LightningMascot size="tiny"/></span><span className="dz-thread-copy"><b>{thread.title}</b><small>{thread.messages.at(-1)?.content || 'Nueva conversación'}</small></span></button><div className="dz-thread-actions"><small>{timeLabel(thread.updatedAt)}</small><button type="button" className="dz-thread-delete" onClick={event => deleteConversation(thread.id, event)} aria-label="Eliminar conversación"><Trash2 size={13}/></button></div></div>)}
          {!visibleThreads.length && <p className="dz-chat-history-empty">Tus conversaciones aparecerán aquí.</p>}
        </div>
        <div className="dz-chat-history-foot"><LightningMascot size="small"/><span><b>Rayo, tu compañero</b><small>Te ayuda a consultar la tienda.</small></span></div>
      </aside>

      <div className="dz-chat-main"><button type="button" className="dz-chat-history-desktop-toggle" onClick={() => setHistoryCollapsed(value => !value)} aria-label={historyCollapsed ? 'Mostrar conversaciones' : 'Ocultar conversaciones'} title={historyCollapsed ? 'Mostrar conversaciones' : 'Ocultar conversaciones'}>{historyCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>
        <header className="dz-chat-header"><button type="button" className="dz-chat-mobile-history" onClick={() => setHistoryOpen(value => !value)} aria-label="Abrir conversaciones"><MessagesSquare size={18}/></button><div className="dz-chat-header-mascot"><LightningMascot size="small"/><span className={`dz-chat-online-dot${geminiAvailable ? '' : ' offline'}`} title={geminiAvailable ? 'IA disponible' : 'IA no configurada'}/></div><div><h2>IA de Drop Zone</h2><p>Tu asistente inteligente de Drop Zone CR.</p></div><span className="dz-chat-source-badge">{answerMode === 'data' ? 'Documentación' : 'IA'}</span><button type="button" className="dz-chat-reset-button" onClick={resetAssistant} aria-label="Reiniciar chat" title="Reiniciar chat y mostrar la bienvenida"><RotateCcw size={16}/><span>Reiniciar</span></button><button type="button" className="dz-chat-new-button" onClick={newConversation} aria-label="Nueva conversación" title="Nueva conversación"><MessageSquarePlus size={17}/></button></header>
        <div className="dz-chat-modebar"><label><span>Responder con</span><select value={answerMode} onChange={event => setAnswerMode(event.target.value)}><option value="data">Documentación</option><option value="gemini" disabled={!geminiAvailable}>IA {!geminiAvailable ? '(configura la clave en el backend)' : ''}</option></select></label>{answerMode === 'gemini' && <label><span>Agente</span><select value={selectedAgent} onChange={event => setSelectedAgent(event.target.value)}>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label>}{answerMode === 'data' && <small><Sparkles size={13}/> Las métricas y políticas se consultan directamente en las fuentes.</small>}</div>
        <div ref={messagesRef} className={`dz-chat-messages ${current?.messages?.length ? 'has-messages' : ''}`} onScroll={handleMessagesScroll}>
          {!current?.messages?.length ? <div className="dz-chat-welcome"><LightningMascot size="large"/><h3>¡Hola! Soy la IA de Drop Zone.</h3><p>Estoy aquí para ayudarte a consultar información, gestionar pedidos y simplificar tus tareas.<br/>¿En qué te puedo ayudar hoy?</p><div className="dz-chat-suggestions">{prompts.map(prompt => <button type="button" key={prompt} onClick={() => sendMessage(null, prompt)}><span><LightningMascot size="tiny"/></span>{prompt}</button>)}</div></div> : <div className="dz-chat-message-list">{current.messages.map(message => <article key={message.id} className={`dz-chat-message ${message.role}${message.failed ? ' failed' : ''}`}>
            {message.role === 'assistant' && <LightningMascot size="tiny"/>}
            <div className="dz-chat-bubble-wrap"><div className="dz-chat-bubble"><p>{message.role === 'assistant' ? renderBoldMarkdown(message.content) : message.content}</p></div><div className="dz-chat-message-meta"><time>{timeLabel(message.createdAt)}</time>{message.demo && <span>Modo demostración</span>}{message.role === 'assistant' && <button type="button" onClick={() => navigator.clipboard?.writeText(message.content)} title="Copiar respuesta" aria-label="Copiar respuesta"><Copy size={13}/></button>}</div></div>
          </article>)}{busy && <div className="dz-chat-message assistant dz-chat-thinking"><LightningMascot size="tiny"/><div className="dz-chat-bubble"><span className="dz-chat-typing"><i/><i/><i/></span><small>Analizando tu solicitud…</small></div></div>}<div ref={endRef}/></div>}
          {current?.messages?.length > 0 && showJumpToLatest && <button type="button" className="dz-chat-jump" onClick={jumpToLatest}><ArrowDown size={15}/> Volver al último mensaje</button>}</div>
        <div className="dz-chat-composer-area"><form className="dz-chat-composer" onSubmit={sendMessage}><textarea value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={onComposerKeyDown} rows={2} maxLength={1200} placeholder="Pregunta sobre la tienda, ventas o inventario…" aria-label="Escribe tu pregunta"/><button type="submit" disabled={busy || !draft.trim()} aria-label="Enviar mensaje"><Send size={18}/></button></form><div className="dz-chat-composer-note"><span>Rayo puede equivocarse. Verifica los datos importantes en sus fuentes.</span><span>{draft.length}/1200 · Enter para enviar · Shift+Enter para nueva línea</span></div></div>
      </div>
    </section>
  );
}
