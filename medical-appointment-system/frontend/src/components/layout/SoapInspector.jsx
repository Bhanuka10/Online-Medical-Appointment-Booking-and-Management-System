/**
 * SOAP inspector - a demonstration aid.
 *
 * Shows the real XML envelopes exchanged with the backend: every click in the
 * application produces a SOAP request and a SOAP response, and this panel
 * lists them. Enabled with VITE_ENABLE_SOAP_INSPECTOR=true (see .env.example).
 * The Authorization header is never recorded.
 */
import { useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Braces, Copy, ExternalLink, Lock, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { SOAP_ENDPOINT, WSDL_URL, soapInspector } from '../../services/soapClient';
import { cn } from '../../utils/format';

const ENABLED = import.meta.env.VITE_ENABLE_SOAP_INSPECTOR === 'true';

/** Indents an XML string for reading. */
function prettyXml(xml) {
  if (!xml) return '(no response received)';
  let depth = 0;
  return xml
    .replace(/>\s*</g, '>\n<')
    .split('\n')
    .map((line) => {
      if (/^<\//.test(line)) depth = Math.max(0, depth - 1);
      const indented = `${'  '.repeat(depth)}${line}`;
      if (/^<[^!?/][^>]*[^/]>$/.test(line) && !/<\/[^>]+>$/.test(line)) depth += 1;
      return indented;
    })
    .join('\n');
}

function Exchange({ exchange }) {
  const [tab, setTab] = useState('request');
  const isFault = exchange.status !== 200;
  const xml = prettyXml(tab === 'request' ? exchange.request : exchange.response);

  const copy = async () => {
    await navigator.clipboard.writeText(xml);
    toast.success('XML copied to the clipboard');
  };

  return (
    <details className="group border-b border-slate-700/70">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-slate-800">
        <span
          className={cn(
            'w-11 shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-xs font-bold',
            isFault ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300',
          )}
        >
          {exchange.status || 'ERR'}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-sm text-slate-100">{exchange.operation}</span>
        {exchange.authenticated ? <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Sent with an ID token" /> : null}
        <span className="shrink-0 font-mono text-xs text-slate-400">{exchange.durationMs} ms</span>
      </summary>
      <div className="bg-slate-950 px-4 pb-4">
        <div className="flex items-center justify-between py-2">
          <div className="flex gap-1">
            {['request', 'response'].map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setTab(name)}
                className={cn('rounded px-2.5 py-1 text-xs font-semibold capitalize', tab === name ? 'bg-primary-600 text-white' : 'text-slate-400 hover:text-white')}
              >
                {name}
              </button>
            ))}
          </div>
          <button type="button" onClick={copy} className="flex items-center gap-1 text-xs text-slate-400 hover:text-white">
            <Copy className="h-3.5 w-3.5" /> Copy
          </button>
        </div>
        <pre className="scroll-slim max-h-72 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-xs leading-relaxed text-sky-100">{xml}</pre>
      </div>
    </details>
  );
}

export function SoapInspector() {
  const [open, setOpen] = useState(false);
  const exchanges = useSyncExternalStore(soapInspector.subscribe, soapInspector.getSnapshot);
  if (!ENABLED) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-raised transition-transform hover:scale-105"
        aria-label="Open the SOAP inspector"
      >
        <Braces className="h-4 w-4 text-secondary-300" />
        SOAP
        <span className="rounded-full bg-white/15 px-1.5 font-mono">{exchanges.length}</span>
      </button>

      <AnimatePresence>
        {open ? (
          <div className="fixed inset-0 z-[60]">
            <motion.div className="absolute inset-0 bg-slate-900/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              className="absolute inset-y-0 left-0 flex w-full max-w-xl flex-col bg-slate-900 text-slate-200 shadow-overlay"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              role="dialog"
              aria-label="SOAP inspector"
            >
              <header className="flex items-start justify-between gap-3 border-b border-slate-700 px-4 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold text-white">
                    <Braces className="h-4 w-4 text-secondary-300" /> SOAP inspector
                  </p>
                  <p className="mt-1 truncate font-mono text-xs text-slate-400">POST {SOAP_ENDPOINT}</p>
                  <a href={WSDL_URL} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-secondary-300 hover:underline">
                    Open the WSDL <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={soapInspector.clear} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Clear the list">
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Close">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </header>
              <div className="scroll-slim flex-1 overflow-y-auto">
                {exchanges.length === 0 ? (
                  <p className="p-6 text-sm text-slate-400">No SOAP messages yet. Use the application and the XML envelopes will appear here.</p>
                ) : (
                  exchanges.map((exchange) => <Exchange key={exchange.id} exchange={exchange} />)
                )}
              </div>
              <footer className="border-t border-slate-700 px-4 py-2 text-xs text-slate-500">
                Latest {exchanges.length} exchange(s), newest first. <Lock className="inline h-3 w-3 text-amber-300" /> = sent with a Firebase ID token.
              </footer>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
