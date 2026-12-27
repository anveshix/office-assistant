import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { FileText, Clock, BarChart3, Settings as SettingsIcon, Bell, Library, PenTool, BookOpen, Sparkles } from 'lucide-react';
import FileTracker from './components/FileTracker';
import Analytics from './components/Analytics';
import Settings from './components/Settings';

import GovtDraftingSkills from './components/GovtDraftingSkills';
import { SavedFile, UserProfile } from './types';
import { useStored } from './lib/store';
import { Toaster } from './ui';
import { health as getHealth, type Health } from './services/geminiService';
import { fromGenerated, fromTemplate } from './studio/convert';
import { TEMPLATES } from './studio/templates';
import { DEFAULT_PADS, DEFAULT_SIGNATORIES } from './studio/Setup';
import type { LetterDraft, LetterPad, Signatory } from './studio/model';
import Studio from './studio/Studio';
import { useOffice } from './studio/office';

const CreateFile = lazy(() => import('./components/CreateFile'));
const Chatbot = lazy(() => import('./components/Chatbot'));
const Registers = lazy(() => import('./studio/Registers'));
const DEFAULT_USER: UserProfile = { name: 'लिपिक (Clerk)', office: '', role: '' };
const NO_FILES: SavedFile[] = [];
type Tab = 'studio' | 'create' | 'registers' | 'skills' | 'tracker' | 'analytics' | 'settings';

export default function App() {
  const [profile, setCurrentUser] = useStored<UserProfile>('current_user', DEFAULT_USER);
  const office = useOffice();
  const currentUser = office.user ? { ...profile, name: office.user.name } : profile;
  const [savedFiles, setSavedFiles] = useStored<SavedFile[]>('saved_files', NO_FILES);
  const [pads] = useStored<LetterPad[]>('pads', DEFAULT_PADS);
  const [sgs] = useStored<Signatory[]>('signatories', DEFAULT_SIGNATORIES);
  const [activeTab, setActiveTab] = useState<Tab>('studio');
  const [incoming, setIncoming] = useState<LetterDraft | null>(null);
  const [desk, setDesk] = useState('all');
  const [health, setHealth] = useState<Health>({ ai: false, codeRequired: false, server: false });
  useEffect(() => { void getHealth().then(setHealth); }, []);
  const openStudio = (d: LetterDraft) => { setIncoming(d); setActiveTab('studio'); };
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSaveFile = (file: SavedFile) => {
    setSavedFiles(prev => [...prev.filter(f => f.id !== file.id), file]);
  };

  const handleUpdateStatus = (id: number, status: 'draft' | 'pending' | 'completed') => {
    setSavedFiles(prev => prev.map(f => f.id === id ? { ...f, status, updatedAt: new Date().toISOString() } : f));
  };

  const handleDeleteFile = (id: number) => {
    setSavedFiles(prev => prev.filter(f => f.id !== id));
  };

  const handleClearData = () => {
    setSavedFiles([]);
  };

  const pendingCount = savedFiles.filter(f => f.status === 'pending').length;
  const notifications = savedFiles.filter(f => f.status === 'pending');

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-[1500px] mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-sm relative overflow-hidden">
                <PenTool className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 tracking-tight">कार्यालय सहायक (Office AIsistant)</h1>
                <p className="text-sm text-gray-500">{[currentUser.name, currentUser.office].filter(Boolean).join(' • ')}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <div className="relative" ref={notificationRef}>
                <button 
                  onClick={() => setShowNotifications(!showNotifications)} 
                  aria-label="लंबित फ़ाइलें (Pending files)" className="relative p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <Bell className="w-6 h-6" />
                  {notifications.length > 0 && (
                    <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
                  )}
                </button>
                
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-200 z-50 overflow-hidden">
                    <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                      <h3 className="font-semibold text-gray-800">Notifications</h3>
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium">{notifications.length} Pending</span>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-gray-500 text-sm">No pending tasks!</div>
                      ) : (
                        notifications.map(file => (
                          <div 
                            key={file.id} 
                            className="p-4 border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer" 
                            onClick={() => { setActiveTab('tracker'); setShowNotifications(false); }}
                          >
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-xs font-semibold text-gray-500">{file.fileNumber}</span>
                              {(file.priority === 'urgent' || file.urgency === 'urgent') && (
                                <span className="text-[10px] font-bold bg-red-100 text-red-700 px-1.5 py-0.5 rounded uppercase">Urgent</span>
                              )}
                            </div>
                            <p className="text-sm text-gray-800 font-medium line-clamp-2">{file.subject}</p>
                            <p className="text-xs text-gray-500 mt-1 flex items-center">
                              <Clock className="w-3 h-3 mr-1" />
                              Timeline: {file.timeline}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-gray-200 sticky top-[73px] z-30 shadow-sm">
        <div className="max-w-[1500px] mx-auto px-4">
          <div className="flex space-x-1 overflow-x-auto hide-scrollbar">
            {[
              { id: 'studio', label: 'पत्र स्टूडियो (Letter Studio)', icon: FileText },
              { id: 'create', label: 'AI मसौदा (AI Draft)', icon: Sparkles },
              { id: 'registers', label: 'पंजी व सूची (Registers)', icon: Library },
              { id: 'skills', label: 'लेखन मार्गदर्शिका (Guide)', icon: BookOpen },
              { id: 'tracker', label: 'AI फ़ाइलें (Tracker)', icon: Clock, badge: pendingCount },
              { id: 'analytics', label: 'आँकड़े (Analytics)', icon: BarChart3 },
              { id: 'settings', label: 'सेटिंग्स (Settings)', icon: SettingsIcon }
            ].map(tab => (
              <button
                key={tab.id}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id as Tab)}
                className={`flex items-center space-x-2 px-5 py-3.5 font-medium text-sm transition-all relative whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge ? (
                  <span className="ml-1.5 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-[1500px] mx-auto px-4 py-6">
        <Suspense fallback={<p role="status" className="text-sm text-gray-600">खुल रहा है… (Loading…)</p>}>
        {activeTab === 'studio' && (
          <Studio incoming={incoming} onTaken={() => setIncoming(null)} userName={currentUser.name} aiReady={health.ai} />
        )}
        {activeTab === 'registers' && (
          <Registers userName={currentUser.name} onOpen={openStudio} />
        )}
        {activeTab === 'create' && (
          <CreateFile currentUser={currentUser} onSave={handleSaveFile} savedFiles={savedFiles} onOpenStudio={openStudio} aiReady={health.ai} initialDesk={desk} />
        )}
        {activeTab === 'skills' && (
          <GovtDraftingSkills onSelectTemplate={(deskId, natureId) => {
            const id = ({ note_sheet: 'note_proposal', official_letter: 'info_request', office_order: 'office_order', show_cause_notice: 'show_cause', rti_reply: 'rti_reply' } as Record<string, string>)[natureId];
            const tpl = TEMPLATES.find(t => t.id === id);
            if (tpl) openStudio(fromTemplate(tpl, pads[0], sgs[0]));
            else { setDesk(deskId); setActiveTab('create'); }
          }} />
        )}
        {activeTab === 'tracker' && (
          <FileTracker 
            savedFiles={savedFiles} 
            onUpdateStatus={handleUpdateStatus} 
            onDelete={handleDeleteFile}
            onView={file => openStudio(fromGenerated(file, pads[0], sgs[0]))}
          />
        )}
        {activeTab === 'analytics' && (
          <Analytics savedFiles={savedFiles} />
        )}
        {activeTab === 'settings' && (
          <Settings 
            currentUser={currentUser} 
            onUpdateUser={setCurrentUser} 
            savedFiles={savedFiles}
            onClearData={handleClearData}
            health={health}
          />
        )}
        </Suspense>
      </main>

      {/* Global Chatbot */}
      {health.ai && <Suspense fallback={null}><Chatbot /></Suspense>}
      <Toaster />
    </div>
  );
}
