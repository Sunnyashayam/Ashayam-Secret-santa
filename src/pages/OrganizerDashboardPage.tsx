import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  KeyRound,
  LogOut,
  Megaphone,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { formatBudget, formatDateTime } from '../constants';
import type { EventSettings, OrganizerDashboardData } from '../types';

interface OrganizerDashboardPageProps {
  token: string;
  onLogout: () => void;
  onPublicDataChanged: () => void;
}

type DashboardTab = 'participants' | 'draw' | 'settings' | 'announcements' | 'guide';

const APPS_SCRIPT_SNIPPET = `// Paste into Google Sheets -> Extensions -> Apps Script -> Code.gs
// Set ORGANIZER_PASSWORD in Project Settings -> Script Properties
// Deploy -> New deployment -> Web app -> Execute as: Me, Access: Anyone
// Full source code is saved in /google-apps-script/Code.gs in this repository.`;

export function OrganizerDashboardPage({
  token,
  onLogout,
  onPublicDataChanged,
}: OrganizerDashboardPageProps) {
  const [tab, setTab] = useState<DashboardTab>('participants');
  const [data, setData] = useState<OrganizerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Participants state
  const [searchQuery, setSearchQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newHint, setNewHint] = useState('');
  const [addingParticipant, setAddingParticipant] = useState(false);
  const [issuedCodeModal, setIssuedCodeModal] = useState<{
    fullName: string;
    accessCode: string;
    reason: 'added' | 'reset';
  } | null>(null);
  const [copiedIssuedCode, setCopiedIssuedCode] = useState(false);

  // Exclusions & Draw state
  const [excludeA, setExcludeA] = useState('');
  const [excludeB, setExcludeB] = useState('');
  const [runningDraw, setRunningDraw] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [resettingDraw, setResettingDraw] = useState(false);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<EventSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Announcements state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getOrganizerDashboard(token);
      setData(res);
      setSettingsForm(res.settings);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to load organizer dashboard.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const participantMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of data?.participants ?? []) {
      map.set(p.id, p.fullName);
    }
    return map;
  }, [data?.participants]);

  const filteredParticipants = useMemo(() => {
    const list = data?.participants ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) => p.fullName.toLowerCase().includes(q) || p.giftHint.toLowerCase().includes(q)
    );
  }, [data?.participants, searchQuery]);

  async function handleAddParticipant(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (newName.trim().length < 2) {
      setBanner({ type: 'error', text: 'Please enter a full name (at least 2 characters).' });
      return;
    }

    setAddingParticipant(true);
    try {
      const res = await api.addParticipantManually(token, newName.trim(), newHint.trim());
      setNewName('');
      setNewHint('');
      setIssuedCodeModal({
        fullName: res.participant.fullName,
        accessCode: res.accessCode,
        reason: 'added',
      });
      setCopiedIssuedCode(false);
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not add volunteer.',
      });
    } finally {
      setAddingParticipant(false);
    }
  }

  async function handleRemoveParticipant(id: string, fullName: string) {
    setBanner(null);
    try {
      await api.removeParticipant(token, id);
      setBanner({ type: 'success', text: `Removed ${fullName} from the participant list.` });
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not remove participant.',
      });
    }
  }

  async function handleResetVolunteerCode(id: string) {
    setBanner(null);
    try {
      const res = await api.resetParticipantCode(token, id);
      setIssuedCodeModal({
        fullName: res.fullName,
        accessCode: res.accessCode,
        reason: 'reset',
      });
      setCopiedIssuedCode(false);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not issue a new code.',
      });
    }
  }

  async function handleExportCsv() {
    setBanner(null);
    try {
      await api.downloadParticipantsCsv(token);
      setBanner({ type: 'success', text: 'Participant list CSV downloaded.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not export CSV.',
      });
    }
  }

  async function handleToggleRegistration() {
    if (!data) return;
    setBanner(null);
    try {
      const updated = {
        ...data.settings,
        registrationOpen: !data.settings.registrationOpen,
      };
      await api.updateSettings(token, updated);
      setBanner({
        type: 'success',
        text: updated.registrationOpen
          ? 'Registrations are now open.'
          : 'Registrations are now closed.',
      });
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not update registration status.',
      });
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!settingsForm) return;
    setBanner(null);
    setSavingSettings(true);
    try {
      await api.updateSettings(token, settingsForm);
      setBanner({ type: 'success', text: 'Event budget and instructions updated.' });
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not save settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddExclusion(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!excludeA || !excludeB || excludeA === excludeB) {
      setBanner({ type: 'error', text: 'Please pick two different volunteers.' });
      return;
    }
    try {
      await api.addExclusion(token, excludeA, excludeB);
      setExcludeA('');
      setExcludeB('');
      setBanner({ type: 'success', text: 'Exclusion rule added.' });
      await loadDashboard();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not add exclusion pair.',
      });
    }
  }

  async function handleRemoveExclusion(id: string) {
    setBanner(null);
    try {
      await api.removeExclusion(token, id);
      setBanner({ type: 'success', text: 'Exclusion rule removed.' });
      await loadDashboard();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not remove exclusion.',
      });
    }
  }

  async function handleRunDraw() {
    setBanner(null);
    setRunningDraw(true);
    try {
      const res = await api.runDraw(token);
      setBanner({
        type: 'success',
        text: `Secret Santa draw completed successfully for all ${res.draw.matchedCount} volunteers! Registrations are now automatically closed.`,
      });
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not conduct the draw.',
      });
    } finally {
      setRunningDraw(false);
    }
  }

  async function handleConfirmResetDraw(e: FormEvent) {
    e.preventDefault();
    if (resetConfirmInput.trim().toUpperCase() !== 'RESET') return;
    setResettingDraw(true);
    setBanner(null);
    try {
      await api.resetDraw(token);
      setShowResetModal(false);
      setResetConfirmInput('');
      setBanner({
        type: 'success',
        text: 'The Secret Santa draw has been reset. You can now edit participants or run a new draw.',
      });
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not reset draw.',
      });
    } finally {
      setResettingDraw(false);
    }
  }

  async function handleAddAnnouncement(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSavingAnn(true);
    try {
      await api.addAnnouncement(token, annTitle.trim(), annMessage.trim());
      setAnnTitle('');
      setAnnMessage('');
      setBanner({ type: 'success', text: 'Announcement published to all volunteers.' });
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not publish announcement.',
      });
    } finally {
      setSavingAnn(false);
    }
  }

  async function handleRemoveAnnouncement(id: string) {
    setBanner(null);
    try {
      await api.removeAnnouncement(token, id);
      setBanner({ type: 'success', text: 'Announcement removed.' });
      await loadDashboard();
      onPublicDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not remove announcement.',
      });
    }
  }

  async function copyIssuedCode() {
    if (!issuedCodeModal) return;
    try {
      await navigator.clipboard.writeText(issuedCodeModal.accessCode);
      setCopiedIssuedCode(true);
      setTimeout(() => setCopiedIssuedCode(false), 2500);
    } catch {
      setCopiedIssuedCode(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <p className="text-sm text-[#526059]">Loading Organizer Dashboard...</p>
      </div>
    );
  }

  if (!data || !settingsForm) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <p className="text-sm text-[#8B1E2E]">Could not load organizer data.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E3DDD3]">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold">
            Ashayam Foundation · Administrator Console
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#16221C] mt-1">
            Organizer Dashboard
          </h1>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#4A5952] border border-[#D4CCC0] hover:border-[#14422E] hover:text-[#14422E] rounded-md transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`mt-6 flex items-start justify-between gap-4 p-4 rounded-md border text-sm ${
            banner.type === 'error'
              ? 'bg-[#FDF2F4] border-[#8B1E2E]/25 text-[#6E1623]'
              : 'bg-[#EFF6F2] border-[#14422E]/25 text-[#113626]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === 'error' ? (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            ) : (
              <Check className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs underline underline-offset-2 shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Newly Issued / Reset Volunteer Secret Code Banner */}
      {issuedCodeModal && (
        <div className="mt-6 bg-[#113626] text-[#FAF8F4] rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#CFA75E]">
                {issuedCodeModal.reason === 'added'
                  ? 'Volunteer Added — Private Code Issued'
                  : 'New Secret Code Issued'}
              </p>
              <p className="font-serif text-xl font-semibold mt-1">
                {issuedCodeModal.fullName}
              </p>
              <p className="text-xs text-[#D7E2DC] mt-1">
                Share this code privately with {issuedCodeModal.fullName}. For security, it is only
                displayed once.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xl font-semibold tracking-wider bg-white/10 px-4 py-2 rounded-md select-all tabular-nums">
                {issuedCodeModal.accessCode}
              </span>
              <button
                type="button"
                onClick={copyIssuedCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white text-[#113626] hover:bg-[#F3EFE8] rounded-md cursor-pointer"
              >
                {copiedIssuedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedIssuedCode ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => setIssuedCodeModal(null)}
                className="text-xs text-[#E5DEC9] hover:text-white underline underline-offset-2 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KPI Operational Strip */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 bg-white border border-[#E3DDD3] rounded-lg p-5 sm:p-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#66756E]">Registered Volunteers</p>
          <p className="font-serif text-3xl font-semibold text-[#16221C] mt-1 tabular-nums">
            {data.participants.length}
          </p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wider text-[#66756E]">Registration Status</p>
          <div className="mt-1.5 flex items-center gap-3">
            <span className="text-base font-semibold text-[#14422E]">
              {data.settings.registrationOpen ? 'Open' : 'Closed'}
            </span>
            {!data.draw.completed && (
              <button
                type="button"
                onClick={handleToggleRegistration}
                className="text-xs font-medium text-[#8B1E2E] hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                {data.settings.registrationOpen ? 'Close Now' : 'Re-open'}
              </button>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wider text-[#66756E]">Gift Budget</p>
          <p className="text-base font-semibold text-[#16221C] mt-1.5 tabular-nums">
            {formatBudget(
              data.settings.minBudget,
              data.settings.maxBudget,
              data.settings.currencySymbol
            )}
          </p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wider text-[#66756E]">Secret Santa Draw</p>
          <p className="text-base font-semibold text-[#14422E] mt-1.5">
            {data.draw.completed ? `Completed (${data.draw.matchedCount})` : 'Not Yet Drawn'}
          </p>
          {data.draw.completedAt && (
            <p className="text-xs text-[#66756E] mt-0.5 tabular-nums">
              {formatDateTime(data.draw.completedAt)}
            </p>
          )}
        </div>
      </div>

      {/* Interactive Tab Bar */}
      <div
        role="tablist"
        aria-label="Organizer sections"
        className="mt-8 flex flex-wrap items-center gap-1 p-1 bg-[#EFEAE0] rounded-lg w-fit"
      >
        {(
          [
            { id: 'participants', label: `Participants (${data.participants.length})` },
            { id: 'draw', label: 'Draw & Exclusions' },
            { id: 'settings', label: 'Budget & Settings' },
            { id: 'announcements', label: `Announcements (${data.announcements.length})` },
            { id: 'guide', label: 'Deployment Guide' },
          ] as ReadonlyArray<{ id: DashboardTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'bg-white text-[#14422E] font-semibold shadow-xs'
                : 'text-[#4A5952] hover:text-[#16221C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PARTICIPANTS */}
      {tab === 'participants' && (
        <div className="mt-8 space-y-8">
          {/* Manual Add Form */}
          <form
            onSubmit={handleAddParticipant}
            className="bg-white border border-[#E3DDD3] rounded-lg p-6"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#16221C]">
              <UserPlus className="w-4 h-4 text-[#14422E]" />
              Add Volunteer Manually
            </div>
            <p className="text-xs text-[#526059] mt-1">
              {data.draw.completed
                ? 'Reset the draw first if you need to add or remove volunteers.'
                : 'Useful for volunteers without internet access. A private access code will be generated for you to share with them.'}
            </p>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                required
                disabled={data.draw.completed}
                placeholder="Volunteer full name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="md:col-span-5 px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md disabled:opacity-50"
              />
              <input
                type="text"
                disabled={data.draw.completed}
                placeholder="Optional gift hint"
                value={newHint}
                onChange={(e) => setNewHint(e.target.value)}
                className="md:col-span-5 px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={data.draw.completed || addingParticipant}
                className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {addingParticipant ? 'Adding...' : 'Add'}
              </button>
            </div>
          </form>

          {/* Participant Table */}
          <div className="bg-white border border-[#E3DDD3] rounded-lg overflow-hidden">
            <div className="p-5 border-b border-[#E3DDD3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#66756E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  placeholder="Search volunteers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md"
                />
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={data.participants.length === 0}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#14422E] border border-[#14422E] hover:bg-[#14422E] hover:text-white disabled:opacity-40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>

            {filteredParticipants.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#526059]">
                {data.participants.length === 0
                  ? 'No volunteers have registered yet. Share the Registration link or add volunteers above.'
                  : 'No volunteers match your search filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF8F4] border-b border-[#E3DDD3] text-xs uppercase tracking-wider text-[#526059]">
                    <tr>
                      <th className="py-3 px-5 font-semibold w-12">#</th>
                      <th className="py-3 px-5 font-semibold">Volunteer Name</th>
                      <th className="py-3 px-5 font-semibold">Gift Hint</th>
                      <th className="py-3 px-5 font-semibold">Registered</th>
                      <th className="py-3 px-5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0]">
                    {filteredParticipants.map((p, idx) => (
                      <tr key={p.id} className="hover:bg-[#FAF8F4]/70">
                        <td className="py-3.5 px-5 text-[#66756E] tabular-nums">{idx + 1}</td>
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-[#16221C]">{p.fullName}</p>
                          <p className="text-xs text-[#66756E]">
                            {p.addedByOrganizer ? 'Added by organizer' : 'Self-registered'}
                          </p>
                        </td>
                        <td className="py-3.5 px-5 text-[#4A5952] max-w-xs">
                          {p.giftHint || <span className="text-[#86928C]">—</span>}
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#526059] whitespace-nowrap tabular-nums">
                          {formatDateTime(p.registeredAt)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleResetVolunteerCode(p.id)}
                              title="Generate a fresh access code if this volunteer misplaced theirs"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#14422E] hover:underline underline-offset-2 cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              New Code
                            </button>
                            <button
                              type="button"
                              disabled={data.draw.completed}
                              onClick={() => handleRemoveParticipant(p.id, p.fullName)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B1E2E] hover:underline underline-offset-2 disabled:opacity-35 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DRAW & EXCLUSIONS */}
      {tab === 'draw' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Draw Control Card */}
          <div className="lg:col-span-6 bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-8">
            <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold">
              Automated Random Matching
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#16221C] mt-1.5">
              {data.draw.completed ? 'Secret Santa Draw Completed' : 'Ready to Conduct the Draw'}
            </h2>

            <p className="text-sm text-[#4A5952] leading-relaxed mt-3">
              {data.draw.completed
                ? `All ${data.draw.matchedCount} registered volunteers have been securely paired. Assignments remain locked and private—each volunteer can now reveal their own recipient on the My Match page.`
                : 'Our server-side algorithm guarantees zero self-matches, one unique recipient per giver, one unique giver per recipient, and strict enforcement of all exclusion pairs below.'}
            </p>

            <div className="mt-6 pt-5 border-t border-[#E3DDD3] space-y-2 text-sm text-[#4A5952]">
              <p className="tabular-nums">
                <strong className="text-[#16221C]">Participants ready:</strong>{' '}
                {data.participants.length}
              </p>
              <p className="tabular-nums">
                <strong className="text-[#16221C]">Active exclusions:</strong>{' '}
                {data.exclusions.length}
              </p>
              {data.draw.completed && data.draw.completedAt && (
                <p className="tabular-nums">
                  <strong className="text-[#16221C]">Completed on:</strong>{' '}
                  {formatDateTime(data.draw.completedAt)}
                </p>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              {!data.draw.completed ? (
                <button
                  type="button"
                  disabled={runningDraw || data.participants.length < 2}
                  onClick={handleRunDraw}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  {runningDraw ? 'Matching Volunteers...' : 'Start Secret Santa Draw'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setResetConfirmInput('');
                    setShowResetModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#8B1E2E] border border-[#8B1E2E] hover:bg-[#8B1E2E] hover:text-white rounded-md transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Draw
                </button>
              )}
            </div>

            {!data.draw.completed && data.participants.length < 2 && (
              <p className="text-xs text-[#8B1E2E] mt-3">
                Register at least 2 volunteers before starting the draw.
              </p>
            )}
          </div>

          {/* Exclusions Manager */}
          <div className="lg:col-span-6 bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-8">
            <h2 className="font-serif text-xl font-semibold text-[#16221C]">
              Matching Exclusions
            </h2>
            <p className="text-sm text-[#4A5952] mt-1.5">
              Prevent two specific volunteers (for example, family members or housemates) from
              being matched with each other in either direction.
            </p>

            <form onSubmit={handleAddExclusion} className="mt-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  aria-label="First volunteer to exclude"
                  disabled={data.draw.completed || data.participants.length < 2}
                  value={excludeA}
                  onChange={(e) => setExcludeA(e.target.value)}
                  className="px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md disabled:opacity-50"
                >
                  <option value="">Select first volunteer</option>
                  {data.participants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Second volunteer to exclude"
                  disabled={data.draw.completed || data.participants.length < 2}
                  value={excludeB}
                  onChange={(e) => setExcludeB(e.target.value)}
                  className="px-3 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md disabled:opacity-50"
                >
                  <option value="">Select second volunteer</option>
                  {data.participants
                    .filter((p) => p.id !== excludeA)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}
                      </option>
                    ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={data.draw.completed || !excludeA || !excludeB}
                className="px-4 py-2 text-sm font-semibold text-[#14422E] border border-[#14422E] hover:bg-[#14422E] hover:text-white disabled:opacity-40 rounded-md transition-colors cursor-pointer"
              >
                Add Exclusion Pair
              </button>
            </form>

            <div className="mt-6 border-t border-[#E3DDD3] pt-5">
              {data.exclusions.length === 0 ? (
                <p className="text-xs text-[#66756E]">No exclusion rules added.</p>
              ) : (
                <ul className="divide-y divide-[#EFEAE0] text-sm">
                  {data.exclusions.map((ex) => (
                    <li key={ex.id} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-[#16221C]">
                        <strong>{participantMap.get(ex.participantAId) || 'Unknown'}</strong>
                        {' '}cannot match with{' '}
                        <strong>{participantMap.get(ex.participantBId) || 'Unknown'}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={data.draw.completed}
                        onClick={() => handleRemoveExclusion(ex.id)}
                        className="text-xs text-[#8B1E2E] hover:underline disabled:opacity-35 cursor-pointer"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BUDGET & SETTINGS */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-8 bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-8 max-w-3xl space-y-6"
        >
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#16221C]">
              Gift Budget & Event Details
            </h2>
            <p className="text-sm text-[#4A5952] mt-1">
              Changes appear immediately on the Home, Registration, Rules, and Reveal pages.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="set-currency" className="block text-sm font-semibold text-[#16221C] mb-1.5">
                Currency Symbol
              </label>
              <input
                id="set-currency"
                type="text"
                maxLength={6}
                value={settingsForm.currencySymbol}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, currencySymbol: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md"
              />
            </div>

            <div>
              <label htmlFor="set-min-budget" className="block text-sm font-semibold text-[#16221C] mb-1.5">
                Minimum Gift Budget
              </label>
              <input
                id="set-min-budget"
                type="number"
                min={0}
                required
                value={settingsForm.minBudget}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, minBudget: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="set-max-budget" className="block text-sm font-semibold text-[#16221C] mb-1.5">
                Maximum Gift Budget
              </label>
              <input
                id="set-max-budget"
                type="number"
                min={0}
                required
                value={settingsForm.maxBudget}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, maxBudget: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-deadline" className="block text-sm font-semibold text-[#16221C] mb-1.5">
                Registration Closing Info
              </label>
              <input
                id="set-deadline"
                type="text"
                value={settingsForm.registrationDeadline}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, registrationDeadline: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md"
              />
            </div>

            <div>
              <label htmlFor="set-event-date" className="block text-sm font-semibold text-[#16221C] mb-1.5">
                Celebration Date & Time
              </label>
              <input
                id="set-event-date"
                type="text"
                value={settingsForm.eventDate}
                onChange={(e) => setSettingsForm({ ...settingsForm, eventDate: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-venue" className="block text-sm font-semibold text-[#16221C] mb-1.5">
              Celebration Venue
            </label>
            <input
              id="set-venue"
              type="text"
              value={settingsForm.eventVenue}
              onChange={(e) => setSettingsForm({ ...settingsForm, eventVenue: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md"
            />
          </div>

          <div>
            <label htmlFor="set-instructions" className="block text-sm font-semibold text-[#16221C] mb-1.5">
              Gift Exchange Instructions
            </label>
            <textarea
              id="set-instructions"
              rows={3}
              value={settingsForm.eventInstructions}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, eventInstructions: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md resize-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <input
              id="set-reg-open"
              type="checkbox"
              disabled={data.draw.completed}
              checked={settingsForm.registrationOpen}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, registrationOpen: e.target.checked })
              }
              className="w-4 h-4 accent-[#14422E]"
            />
            <label htmlFor="set-reg-open" className="text-sm text-[#16221C]">
              Keep volunteer registrations open
              {data.draw.completed && ' (locked while draw is active)'}
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {savingSettings ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: ANNOUNCEMENTS */}
      {tab === 'announcements' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAddAnnouncement}
            className="lg:col-span-5 bg-white border border-[#E3DDD3] rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#16221C]">
              <Megaphone className="w-4 h-4 text-[#8B1E2E]" />
              Post New Announcement
            </div>
            <div>
              <label htmlFor="ann-title" className="block text-xs font-semibold text-[#16221C] mb-1">
                Title
              </label>
              <input
                id="ann-title"
                type="text"
                required
                minLength={3}
                maxLength={120}
                placeholder="e.g., Draw Completed — Check Your Match!"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="ann-msg" className="block text-xs font-semibold text-[#16221C] mb-1">
                Message
              </label>
              <textarea
                id="ann-msg"
                rows={4}
                required
                minLength={5}
                maxLength={500}
                placeholder="Write a warm update for Ashayam Foundation volunteers..."
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingAnn}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {savingAnn ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E3DDD3] rounded-lg p-6">
            <h2 className="font-serif text-xl font-semibold text-[#16221C]">
              Published Announcements
            </h2>
            {data.announcements.length === 0 ? (
              <p className="text-sm text-[#526059] mt-4">No active announcements.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EFEAE0]">
                {data.announcements.map((a) => (
                  <li key={a.id} className="py-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-[#16221C] text-sm">{a.title}</p>
                      <p className="text-sm text-[#4A5952] leading-relaxed mt-1">{a.message}</p>
                      <p className="text-xs text-[#66756E] mt-1.5 tabular-nums">
                        {formatDateTime(a.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAnnouncement(a.id)}
                      className="text-xs font-medium text-[#8B1E2E] hover:underline shrink-0 cursor-pointer"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: DEPLOYMENT & GOOGLE APPS SCRIPT GUIDE */}
      {tab === 'guide' && (
        <div className="mt-8 bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-8 max-w-4xl space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#9C732C] font-semibold">
              Free & Low-Cost Hosting Options
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#16221C] mt-1">
              Setup & Deployment Instructions
            </h2>
            <p className="text-sm text-[#4A5952] leading-relaxed mt-2">
              This platform runs immediately on a secure Node.js + Express backend (protecting your
              organizer password, participant access hashes, and private match list on the server).
              You can host it directly or connect it to Google Sheets + GitHub Pages for zero-cost
              hosting.
            </p>
          </div>

          <div className="border-t border-[#E3DDD3] pt-5 space-y-4 text-sm text-[#4A5952]">
            <h3 className="font-serif text-lg font-semibold text-[#16221C]">
              Option A (Recommended): Deploy Full-Stack App Directly
            </h3>
            <ol className="list-decimal pl-5 space-y-2 leading-relaxed">
              <li>
                Set the <code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5 rounded">ORGANIZER_PASSWORD</code> secret in your hosting environment (or keep the password you claimed on first launch).
              </li>
              <li>
                Run <code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5 rounded">npm run build</code> followed by <code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5 rounded">npm start</code> on any free Node.js tier (Google Cloud Run, Render, Railway, or AI Studio Publish).
              </li>
              <li>
                All volunteer registrations, hashed access codes, exclusions, and locked matches are persisted safely on the server and never exposed publicly.
              </li>
            </ol>
          </div>

          <div className="border-t border-[#E3DDD3] pt-5 space-y-4 text-sm text-[#4A5952]">
            <h3 className="font-serif text-lg font-semibold text-[#16221C]">
              Option B: Free GitHub Pages + Google Apps Script + Google Sheets
            </h3>
            <ol className="list-decimal pl-5 space-y-2 leading-relaxed">
              <li>
                Create a private Google Sheet named <strong>Ashayam Secret Santa 2026</strong> and
                open <strong>Extensions &rarr; Apps Script</strong>.
              </li>
              <li>
                Copy the included file{' '}
                <code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5 rounded">
                  /google-apps-script/Code.gs
                </code>{' '}
                into the Apps Script editor and run{' '}
                <code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5 rounded">
                  setupSheets()
                </code>{' '}
                once to initialize the tabs.
              </li>
              <li>
                In Apps Script, open <strong>Project Settings &rarr; Script Properties</strong> and
                add property <code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5 rounded">ORGANIZER_PASSWORD</code> with your secret administrator password.
              </li>
              <li>
                Click <strong>Deploy &rarr; New Deployment &rarr; Web app</strong>, set{' '}
                <em>Execute as: Me</em> and <em>Who has access: Anyone</em>, and copy the Web App URL.
              </li>
              <li>
                Host the built frontend (<code className="font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5 rounded">dist/</code>) on GitHub Pages (Settings &rarr; Pages) and point API requests to your Apps Script Web App URL.
              </li>
            </ol>

            <pre className="p-4 rounded-md bg-[#113626] text-[#E5DEC9] text-xs font-mono overflow-x-auto leading-relaxed">
              {APPS_SCRIPT_SNIPPET}
            </pre>
          </div>
        </div>
      )}

      {/* Reset Draw Confirmation Warning Modal */}
      {showResetModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-draw-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E3DDD3] rounded-lg max-w-md w-full p-6 sm:p-8 shadow-xl">
            <div className="flex items-center gap-2 text-[#8B1E2E] font-semibold text-sm">
              <AlertTriangle className="w-5 h-5" />
              Warning: Reset Secret Santa Draw
            </div>
            <h3 id="reset-draw-title" className="font-serif text-2xl font-semibold text-[#16221C] mt-2">
              Clear All Current Pairings?
            </h3>
            <p className="text-sm text-[#4A5952] leading-relaxed mt-2">
              Resetting the draw will permanently erase all current Secret Santa assignments. If
              any volunteers have already unwrapped their match, they will receive a different
              recipient when you run a new draw.
            </p>

            <form onSubmit={handleConfirmResetDraw} className="mt-5 space-y-4">
              <div>
                <label htmlFor="confirm-reset-text" className="block text-xs font-semibold text-[#16221C] mb-1.5">
                  Type <span className="font-mono text-[#8B1E2E]">RESET</span> to confirm
                </label>
                <input
                  id="confirm-reset-text"
                  type="text"
                  autoComplete="off"
                  placeholder="RESET"
                  value={resetConfirmInput}
                  onChange={(e) => setResetConfirmInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md uppercase"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A5952] hover:text-[#16221C] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    resettingDraw || resetConfirmInput.trim().toUpperCase() !== 'RESET'
                  }
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#8B1E2E] hover:bg-[#6E1623] disabled:opacity-40 rounded-md cursor-pointer"
                >
                  {resettingDraw ? 'Resetting...' : 'Confirm Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
