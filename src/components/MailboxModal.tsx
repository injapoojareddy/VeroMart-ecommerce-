import { useEffect, useState } from 'react';
import { Mail, RefreshCw, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { EmailRecord } from '../types.ts';

interface MailboxModalProps {
  open: boolean;
  onClose: () => void;
  onEmailCountChange: (count: number) => void;
}

export function MailboxModal({ open, onClose, onEmailCountChange }: MailboxModalProps) {
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) fetchEmails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function fetchEmails() {
    setLoading(true);
    try {
      const res = await apiFetch<{ emails: EmailRecord[] }>('/api/emails');
      const list = res.emails || [];
      setEmails(list);
      onEmailCountChange(list.length);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch {
      setEmails([]);
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  const selected = emails.find((e) => e.id === selectedId) || emails[0] || null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-5xl w-full h-[85vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-slate-900" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Transactional Mailbox Inspector
              </h2>
              <p className="text-xs text-slate-500">
                Inspect order receipts, registration approvals, verification links &amp; shipment alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchEmails}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Email List */}
          <div className="md:col-span-4 border-r border-slate-200 overflow-y-auto divide-y divide-slate-100">
            {emails.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No transactional emails recorded yet.</p>
            ) : (
              emails.map((email) => {
                const active = selected?.id === email.id;
                return (
                  <button
                    key={email.id}
                    type="button"
                    onClick={() => setSelectedId(email.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      active ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                      <span className={active ? 'text-amber-300 font-semibold' : 'text-amber-700 font-semibold'}>
                        {email.type.replace(/_/g, ' ')}
                      </span>
                      <span className={`font-mono-num ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                        {new Date(email.sentAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs font-semibold line-clamp-1">{email.subject}</p>
                    <p className={`text-[11px] mt-0.5 truncate ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      To: {email.to}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Sandboxed Email HTML Preview */}
          <div className="md:col-span-8 flex flex-col bg-slate-50 overflow-hidden">
            {selected ? (
              <>
                <div className="px-6 py-4 bg-white border-b border-slate-200 space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">{selected.subject}</h3>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                    <span>
                      Recipient: <strong className="text-slate-800">{selected.recipientName}</strong> ({selected.to})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      {new Date(selected.sentAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
                <div className="flex-1 p-4 overflow-hidden">
                  <iframe
                    title={selected.subject}
                    sandbox=""
                    srcDoc={selected.body}
                    className="w-full h-full bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                Select an email message to preview
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
