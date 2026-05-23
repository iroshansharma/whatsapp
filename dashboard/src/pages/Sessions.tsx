import { useState, useEffect, useCallback, useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Plus, QrCode, RefreshCw, Trash2, Eye, Loader2, Play, Square, X, Search, Filter } from 'lucide-react';
import { sessionApi, type Session } from '../services/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useToast } from '../components/Toast';
import { useWebSocket } from '../hooks/useWebSocket';
import { useRole } from '../hooks/useRole';
import { PageHeader } from '../components/PageHeader';
import './Sessions.css';

export function Sessions() {
  const { t } = useTranslation();
  useDocumentTitle(t('sessions.title'));
  const toast = useToast();
  const { canWrite } = useRole();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [authMethod, setAuthMethod] = useState<'qr' | 'phone'>('qr');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [creating, setCreating] = useState(false);
  const [qrData, setQrData] = useState<{ sessionId: string; sessionName: string; qrCode: string } | null>(null);
  const [pairingCodeData, setPairingCodeData] = useState<{
    sessionId: string;
    sessionName: string;
    pairingCode: string;
    phoneNumber: string;
    instructions: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useWebSocket({
    onSessionStatus: useCallback(
      (event: { sessionId: string; status: string }) => {
        setSessions(prev =>
          prev.map(s => (s.id === event.sessionId ? { ...s, status: event.status as Session['status'] } : s)),
        );
        if (event.status === 'ready') {
          toast.success(t('sessions.toasts.readyTitle'), t('sessions.toasts.readyDesc'));
        } else if (event.status === 'disconnected') {
          toast.warning(t('sessions.toasts.disconnectedTitle'), t('sessions.toasts.disconnectedDesc'));
        }
      },
      [toast, t],
    ),
  });

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const data = await sessionApi.list();
      setSessions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('sessions.create.errorDefault'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const qrRefreshInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentSessionName = useRef<string>('');

  const fetchQR = useCallback(async (sessionId: string) => {
    try {
      const qr = await sessionApi.getQR(sessionId);
      setQrData({ sessionId, sessionName: currentSessionName.current, qrCode: qr.qrCode });
      if (qr.status === 'ready') {
        setQrData(null);
        currentSessionName.current = '';
        fetchSessions();
      }
    } catch {
      setQrData(null);
      currentSessionName.current = '';
      fetchSessions();
    }
  }, []);

  useEffect(() => {
    if (qrData) {
      currentSessionName.current = qrData.sessionName;
      qrRefreshInterval.current = setInterval(() => {
        fetchQR(qrData.sessionId);
      }, 5000);
    }
    return () => {
      if (qrRefreshInterval.current) clearInterval(qrRefreshInterval.current);
    };
  }, [qrData, fetchQR]);

  const pairingCodeRefreshInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentPairingSessionName = useRef<string>('');

  const fetchPairingCode = useCallback(async (sessionId: string) => {
    try {
      const pCode = await sessionApi.getPairingCode(sessionId);
      setPairingCodeData({
        sessionId,
        sessionName: currentPairingSessionName.current,
        pairingCode: pCode.pairingCode,
        phoneNumber: pCode.phoneNumber,
        instructions: pCode.instructions,
      });
      if (pCode.status === 'ready') {
        setPairingCodeData(null);
        currentPairingSessionName.current = '';
        fetchSessions();
      }
    } catch {
      const sess = sessions.find(s => s.id === sessionId);
      if (sess?.status === 'ready') {
        setPairingCodeData(null);
        currentPairingSessionName.current = '';
        fetchSessions();
      }
    }
  }, [sessions]);

  useEffect(() => {
    if (pairingCodeData) {
      currentPairingSessionName.current = pairingCodeData.sessionName;
      pairingCodeRefreshInterval.current = setInterval(() => {
        fetchPairingCode(pairingCodeData.sessionId);
      }, 5000);
    }
    return () => {
      if (pairingCodeRefreshInterval.current) clearInterval(pairingCodeRefreshInterval.current);
    };
  }, [pairingCodeData, fetchPairingCode]);

  const handleCreate = async () => {
    if (!newSessionName.trim()) return;
    try {
      setCreating(true);
      const newSession = await sessionApi.create(
        newSessionName,
        authMethod,
        authMethod === 'phone' ? phoneNumber : undefined
      );
      setSessions([...sessions, newSession]);
      setNewSessionName('');
      setPhoneNumber('');
      setAuthMethod('qr');
      setShowCreateModal(false);
      toast.success(t('sessions.create.successTitle'), t('sessions.create.successDesc', { name: newSession.name }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('sessions.create.errorDefault');
      setError(msg);
      toast.error(t('sessions.create.errorTitle'), msg);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    const session = sessions.find(s => s.id === id);
    try {
      await sessionApi.delete(id);
      setSessions(sessions.filter(s => s.id !== id));
      toast.success(
        t('sessions.delete.successTitle'),
        session ? t('sessions.delete.successDescNamed', { name: session.name }) : t('sessions.delete.successDescGeneric'),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('sessions.delete.errorDefault');
      console.error('Failed to delete:', err);
      toast.error(t('sessions.delete.errorTitle'), msg);
    } finally {
      setDeleteConfirmId(null);
    }
  };

  const handleStart = async (id: string) => {
    const session = sessions.find(s => s.id === id);
    if (session && ['initializing', 'connecting', 'qr_ready', 'pairing_code_ready'].includes(session.status)) {
      if (session.authMethod === 'phone') {
        handleShowPairingCode(id);
      } else {
        handleShowQR(id);
      }
      return;
    }

    try {
      await sessionApi.start(id);
      setSessions(sessions.map(s => (s.id === id ? { ...s, status: 'connecting' } : s)));
      await fetchSessions();
      
      const updatedSession = sessions.find(s => s.id === id) || session;
      if (updatedSession?.authMethod === 'phone') {
        handleShowPairingCode(id);
      } else {
        handleShowQR(id);
      }
    } catch (err) {
      console.error('Failed to start:', err);
      await fetchSessions();
      if (err instanceof Error && err.message.includes('already started')) {
        const updatedSession = sessions.find(s => s.id === id) || session;
        if (updatedSession?.authMethod === 'phone') {
          handleShowPairingCode(id);
        } else {
          handleShowQR(id);
        }
      }
    }
  };

  const handleShowQR = async (id: string) => {
    const session = sessions.find(s => s.id === id);
    const sessionName = session?.name || '';
    try {
      const qr = await sessionApi.getQR(id);
      setQrData({ sessionId: id, sessionName, qrCode: qr.qrCode });
    } catch (err) {
      console.error('Failed to get QR:', err);
      setError(t('sessions.qr.unavailable'));
    }
  };

  const handleShowPairingCode = async (id: string) => {
    const session = sessions.find(s => s.id === id);
    const sessionName = session?.name || '';
    try {
      const pCode = await sessionApi.getPairingCode(id);
      setPairingCodeData({
        sessionId: id,
        sessionName,
        pairingCode: pCode.pairingCode,
        phoneNumber: pCode.phoneNumber,
        instructions: pCode.instructions,
      });
    } catch (err) {
      console.error('Failed to get pairing code:', err);
      setPairingCodeData({
        sessionId: id,
        sessionName,
        pairingCode: '',
        phoneNumber: session?.phoneNumber || '',
        instructions: '',
      });
    }
  };

  const handleStop = async (id: string) => {
    try {
      await sessionApi.stop(id);
      setSessions(sessions.map(s => (s.id === id ? { ...s, status: 'disconnected' } : s)));
      if (qrData?.sessionId === id) setQrData(null);
    } catch (err) {
      console.error('Failed to stop:', err);
      fetchSessions();
    }
  };

  const formatLastActive = (date?: string) => {
    if (!date) return t('common.never');
    const diff = Date.now() - new Date(date).getTime();
    if (diff < 60000) return t('common.justNow');
    if (diff < 3600000) return t('common.minAgo', { count: Math.floor(diff / 60000) });
    return new Date(date).toLocaleDateString();
  };

  const formatStatus = (status: string) => t(`sessionStatus.${status}`, { defaultValue: status });

  const filteredSessions = sessions.filter(s => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && s.status === 'ready') ||
      (statusFilter === 'inactive' && ['created', 'idle', 'disconnected'].includes(s.status)) ||
      (statusFilter === 'connecting' && ['initializing', 'connecting', 'qr_ready', 'pairing_code_ready'].includes(s.status));
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div
        className="sessions-page"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}
      >
        <Loader2 className="animate-spin" size={32} />
      </div>
    );
  }

  return (
    <div className="sessions-page">
      <PageHeader
        title={t('sessions.title')}
        subtitle={t('sessions.subtitle')}
        actions={
          canWrite && (
            <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
              <Plus size={18} />
              {t('sessions.newSession')}
            </button>
          )
        }
      />

      <div className="filters-bar">
        <div className="search-input">
          <Search size={18} />
          <input
            type="text"
            placeholder={t('sessions.searchPlaceholder')}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <Filter size={16} />
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">{t('sessions.filter.all')}</option>
            <option value="active">{t('sessions.filter.active')}</option>
            <option value="inactive">{t('sessions.filter.inactive')}</option>
            <option value="connecting">{t('sessions.filter.connecting')}</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          style={{
            background: '#FEE2E2',
            padding: '1rem',
            borderRadius: '8px',
            color: '#DC2626',
            marginBottom: '1rem',
          }}
        >
          {error}
        </div>
      )}

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{t('sessions.create.title')}</h2>
              <button className="btn-icon" onClick={() => setShowCreateModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <label>{t('sessions.create.label')}</label>
              <input
                type="text"
                placeholder={t('sessions.create.placeholder')}
                value={newSessionName}
                onChange={e => {
                  const value = e.target.value.toLowerCase().replace(/\s+/g, '-');
                  setNewSessionName(value);
                }}
                onKeyDown={e => e.key === 'Enter' && handleCreate()}
              />
              <p className="input-hint">
                <Trans i18nKey="sessions.create.hint" components={{ code: <code /> }} />
              </p>
              {newSessionName && !/^[a-z0-9-]+$/.test(newSessionName) && (
                <p className="input-error">{t('sessions.create.invalidChars')}</p>
              )}
              {newSessionName && newSessionName.length > 50 && (
                <p className="input-error">{t('sessions.create.tooLong', { length: newSessionName.length })}</p>
              )}
              {newSessionName &&
                /^[a-z0-9-]+$/.test(newSessionName) &&
                newSessionName.length <= 50 &&
                sessions.some(s => s.name === newSessionName) && (
                  <p className="input-error">{t('sessions.create.duplicate')}</p>
                )}

              <div style={{ marginTop: '1.25rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Login Method</label>
                <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="authMethod"
                      value="qr"
                      checked={authMethod === 'qr'}
                      onChange={() => setAuthMethod('qr')}
                    />
                    <span>QR Code Link</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="authMethod"
                      value="phone"
                      checked={authMethod === 'phone'}
                      onChange={() => setAuthMethod('phone')}
                    />
                    <span>Phone Number Pairing Code</span>
                  </label>
                </div>
              </div>

              {authMethod === 'phone' && (
                <div style={{ marginTop: '1rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>WhatsApp Phone Number</label>
                  <input
                    type="text"
                    placeholder="e.g., 919990165534"
                    value={phoneNumber}
                    onChange={e => {
                      const val = e.target.value.replace(/\D/g, ''); // Enforce digits only
                      setPhoneNumber(val);
                    }}
                    style={{ marginBottom: '0.25rem' }}
                  />
                  <p className="input-hint">
                    Enter the phone number linked to your WhatsApp in full international format (digits only, no <code>+</code> or spaces). Example: <code>14155552671</code>
                  </p>
                  {phoneNumber && !/^\d{8,15}$/.test(phoneNumber) && (
                    <p className="input-error">Phone number must be between 8 and 15 digits only.</p>
                  )}
                </div>
              )}

              <div style={{
                marginTop: '1.25rem',
                background: '#fef3c7',
                borderLeft: '4px solid #d97706',
                padding: '0.75rem',
                borderRadius: '4px',
                fontSize: '13px',
                color: '#78350f',
                textAlign: 'left'
              }}>
                <strong>Compliance Warning:</strong> Use only for accounts you own and with user consent. For production business messaging, use the official WhatsApp Business Cloud API.
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowCreateModal(false)}>
                {t('common.cancel')}
              </button>
              <button
                className="btn-primary"
                onClick={handleCreate}
                disabled={
                  creating ||
                  !newSessionName.trim() ||
                  !/^[a-z0-9-]+$/.test(newSessionName) ||
                  newSessionName.length > 50 ||
                  sessions.some(s => s.name === newSessionName) ||
                  (authMethod === 'phone' && (!phoneNumber || !/^\d{8,15}$/.test(phoneNumber)))
                }
              >
                {creating ? <Loader2 className="animate-spin" size={16} /> : t('common.create')}
              </button>
            </div>
          </div>
        </div>
      )}

      {qrData && (
        <div className="modal-overlay" onClick={() => setQrData(null)}>
          <div className="modal qr-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>{t('sessions.qr.title')}</h2>
                <span className="session-name">{qrData.sessionName}</span>
              </div>
              <button className="btn-close" onClick={() => setQrData(null)} aria-label={t('common.close')}>
                <X size={20} color="#64748b" />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              {qrData.qrCode ? (
                <>
                  <img src={qrData.qrCode} alt="QR" style={{ maxWidth: '280px', borderRadius: '12px' }} />
                  <div className="qr-instructions">
                    <p className="qr-step"><Trans i18nKey="sessions.qr.step1" components={{ strong: <strong /> }} /></p>
                    <p className="qr-step"><Trans i18nKey="sessions.qr.step2" components={{ strong: <strong /> }} /></p>
                    <p className="qr-step"><Trans i18nKey="sessions.qr.step3" components={{ strong: <strong /> }} /></p>
                  </div>
                  <p className="qr-auto-refresh">
                    <RefreshCw size={14} className="spin-slow" /> {t('sessions.qr.autoRefresh')}
                  </p>
                </>
              ) : (
                <div style={{ padding: '2rem' }}>
                  <Loader2 className="animate-spin" size={48} />
                  <p>{t('sessions.qr.generating')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {pairingCodeData && (
        <div className="modal-overlay" onClick={() => setPairingCodeData(null)}>
          <div className="modal qr-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>WhatsApp Phone Pairing</h2>
                <span className="session-name">{pairingCodeData.sessionName}</span>
              </div>
              <button className="btn-close" onClick={() => setPairingCodeData(null)} aria-label={t('common.close')}>
                <X size={20} color="#64748b" />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              {pairingCodeData.pairingCode ? (
                <>
                  <div className="pairing-code-container" style={{ margin: '1.5rem 0' }}>
                    <div style={{
                      display: 'flex',
                      gap: '8px',
                      justifyContent: 'center',
                      marginBottom: '1rem'
                    }}>
                      {pairingCodeData.pairingCode.split('').map((char, index) => (
                        <div key={index} style={{
                          background: '#f1f5f9',
                          border: '2px solid #cbd5e1',
                          borderRadius: '8px',
                          width: '40px',
                          height: '50px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '24px',
                          fontWeight: 'bold',
                          color: '#0f172a',
                          fontFamily: 'monospace'
                        }}>
                          {char}
                        </div>
                      ))}
                    </div>
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => {
                        navigator.clipboard.writeText(pairingCodeData.pairingCode);
                        toast.success('Copied!', 'Pairing code copied to clipboard');
                      }}
                    >
                      Copy Code
                    </button>
                  </div>

                  <div className="qr-instructions" style={{ textAlign: 'left', background: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
                    <p style={{ margin: '0 0 8px 0', fontWeight: '600', color: '#334155' }}>Instructions:</p>
                    <p className="qr-step"><strong>1.</strong> Open WhatsApp on your phone</p>
                    <p className="qr-step"><strong>2.</strong> Tap <strong>Menu</strong> or <strong>Settings</strong> &rarr; <strong>Linked Devices</strong></p>
                    <p className="qr-step"><strong>3.</strong> Tap <strong>Link a Device</strong> &rarr; <strong>Link with phone number instead</strong></p>
                    <p className="qr-step"><strong>4.</strong> Enter the 8-character code shown above</p>
                  </div>
                  
                  <p className="qr-auto-refresh">
                    <RefreshCw size={14} className="spin-slow" /> Code updates automatically when linked.
                  </p>
                </>
              ) : (
                <div style={{ padding: '2rem' }}>
                  <Loader2 className="animate-spin" size={48} style={{ margin: '0 auto 1rem auto' }} />
                  <p>Generating pairing code for WhatsApp...</p>
                  <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
                    Connecting to phone: <strong>{pairingCodeData.phoneNumber || 'unknown'}</strong>
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedSession && (
        <div className="modal-overlay" onClick={() => setSelectedSession(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{t('sessions.details.title')}</h2>
              <button className="btn-icon" onClick={() => setSelectedSession(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-item">
                  <span className="detail-label">{t('sessions.details.name')}</span>
                  <span className="detail-value">{selectedSession.name}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">{t('sessions.details.status')}</span>
                  <span className={`status-badge ${selectedSession.status}`}>{formatStatus(selectedSession.status)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">{t('sessions.details.sessionId')}</span>
                  <span className="detail-value mono">{selectedSession.id}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">{t('sessions.details.phone')}</span>
                  <span className="detail-value">{selectedSession.phone || t('sessions.details.phoneNone')}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">{t('sessions.details.created')}</span>
                  <span className="detail-value">{new Date(selectedSession.createdAt).toLocaleString()}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">{t('sessions.details.lastActive')}</span>
                  <span className="detail-value">
                    {selectedSession.lastActive ? new Date(selectedSession.lastActive).toLocaleString() : t('common.never')}
                  </span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setSelectedSession(null)}>
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmId && (
        <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
          <div className="modal confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{t('sessions.delete.title')}</h2>
              <button className="btn-icon" onClick={() => setDeleteConfirmId(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p>
                <Trans
                  i18nKey="sessions.delete.message"
                  values={{ name: sessions.find(s => s.id === deleteConfirmId)?.name }}
                  components={{ strong: <strong /> }}
                />
              </p>
              <p className="text-muted">{t('sessions.delete.warning')}</p>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setDeleteConfirmId(null)}>
                {t('common.cancel')}
              </button>
              <button className="btn-danger" onClick={() => handleDelete(deleteConfirmId)}>
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="sessions-grid">
        {filteredSessions.length === 0 ? (
          <div className="empty-state">
            <QrCode size={48} />
            <h3>{t('sessions.empty.title')}</h3>
            <p>{t('sessions.empty.description')}</p>
          </div>
        ) : (
          filteredSessions.map(session => (
            <div key={session.id} className="session-card">
              <div className="card-header">
                <h3 title={session.name}>{session.name}</h3>
                <span className={`status-pill ${session.status}`}>{formatStatus(session.status)}</span>
              </div>

              {session.status === 'initializing' || session.status === 'connecting' || session.status === 'qr_ready' || session.status === 'pairing_code_ready' ? (
                <div className="qr-placeholder">
                  {session.authMethod === 'phone' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                      <div style={{ fontSize: '12px', color: '#16a34a', fontWeight: 'bold', background: '#dcfce7', padding: '2px 10px', borderRadius: '9999px', marginBottom: '4px' }}>
                        Phone Link
                      </div>
                      <div style={{ fontSize: '20px', fontWeight: 'bold', letterSpacing: '2px', background: '#f8fafc', border: '1px dashed #cbd5e1', padding: '6px 12px', borderRadius: '6px', color: '#475569', fontFamily: 'monospace' }}>
                        {session.pairingCode || '••••••••'}
                      </div>
                    </div>
                  ) : (
                    <QrCode size={80} className="qr-icon" />
                  )}
                  <p>
                    {session.status === 'qr_ready'
                      ? t('sessions.qr.scanToConnect')
                      : session.status === 'pairing_code_ready'
                      ? 'Pairing code ready'
                      : session.authMethod === 'phone'
                      ? 'Preparing pairing code...'
                      : t('sessions.qr.preparing')}
                  </p>
                  {session.authMethod === 'phone' ? (
                    <button
                      className="btn-sm"
                      onClick={() => handleShowPairingCode(session.id)}
                      disabled={session.status !== 'pairing_code_ready'}
                    >
                      {session.status === 'pairing_code_ready' ? 'Show Code' : t('sessions.qr.loading')}
                    </button>
                  ) : (
                    <button
                      className="btn-sm"
                      onClick={() => handleShowQR(session.id)}
                      disabled={session.status !== 'qr_ready'}
                    >
                      {session.status === 'qr_ready' ? t('sessions.qr.showQr') : t('sessions.qr.loading')}
                    </button>
                  )}
                </div>
              ) : (
                <div className="session-info">
                  <div className="info-row">
                    <span className="info-label">{t('sessions.card.phone')}</span>
                    <span className="info-value">{session.phone || '—'}</span>
                  </div>
                  <div className="info-row">
                    <span className="info-label">{t('sessions.card.sessionId')}</span>
                    <span className="info-value mono">{session.id.substring(0, 12)}</span>
                  </div>
                  <div className="info-row">
                    <span className="info-label">{t('sessions.card.lastActive')}</span>
                    <span className="info-value">{formatLastActive(session.lastActive)}</span>
                  </div>
                </div>
              )}

              <div className="card-actions">
                <button className="btn-action" onClick={() => setSelectedSession(session)}>
                  <Eye size={16} />
                  {t('sessions.actions.view')}
                </button>
                {canWrite &&
                (session.status === 'created' || session.status === 'idle' || session.status === 'disconnected') ? (
                  <button className="btn-action" onClick={() => handleStart(session.id)}>
                    <Play size={16} />
                    {t('sessions.actions.start')}
                  </button>
                ) : canWrite && ['ready', 'initializing', 'connecting', 'qr_ready', 'pairing_code_ready'].includes(session.status) ? (
                  <button className="btn-action" onClick={() => handleStop(session.id)}>
                    <Square size={16} />
                    {t('sessions.actions.stop')}
                  </button>
                ) : canWrite ? (
                  <button className="btn-action" onClick={() => handleStart(session.id)}>
                    <RefreshCw size={16} />
                    {t('sessions.actions.reconnect')}
                  </button>
                ) : null}
                {canWrite && (
                  <button className="btn-action danger" onClick={() => setDeleteConfirmId(session.id)}>
                    <Trash2 size={16} />
                    {t('sessions.actions.delete')}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
