import React, { useState, useEffect, useRef } from 'react';
import { FileText, Clock, BarChart3, Settings as SettingsIcon, Bell, Brain, PenTool, BookOpen } from 'lucide-react';
import CreateFile from './components/CreateFile';
import FileTracker from './components/FileTracker';
import Analytics from './components/Analytics';
import Settings from './components/Settings';
import Chatbot from './components/Chatbot';
import GovtDraftingSkills from './components/GovtDraftingSkills';
import { SavedFile, UserProfile } from './types';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('current_user');
    return saved ? JSON.parse(saved) : { name: 'Clerk', office: 'District Office', role: 'Data Entry Operator' };
  });

  const [savedFiles, setSavedFiles] = useState<SavedFile[]>(() => {
    const saved = localStorage.getItem('saved_files');
    return saved ? JSON.parse(saved) : [];
  });

  const [activeTab, setActiveTab] = useState<'create' | 'skills' | 'tracker' | 'analytics' | 'settings'>('create');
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

  useEffect(() => {
    localStorage.setItem('current_user', JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('saved_files', JSON.stringify(savedFiles));
  }, [savedFiles]);

  const handleSaveFile = (file: SavedFile) => {
    setSavedFiles(prev => [...prev, file]);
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
  const totalTimeSaved = savedFiles.reduce((acc, file) => acc + (parseInt(file.estimatedSavings) || 45), 0);

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-sm relative overflow-hidden">
                <Brain className="w-6 h-6 text-white absolute -left-1 -top-1 opacity-80" />
                <PenTool className="w-5 h-5 text-white absolute bottom-1.5 right-1.5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 tracking-tight">DEO/DPO Office AI Operating System</h1>
                <p className="text-sm text-gray-500">{currentUser.name} • {currentUser.office}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="hidden md:flex items-center space-x-2 bg-green-50 px-3 py-1.5 rounded-full border border-green-200">
                <Clock className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-800">
                  {Math.floor(totalTimeSaved / 60)}h {totalTimeSaved % 60}m saved
                </span>
              </div>

              {/* Notifications */}
              <div className="relative" ref={notificationRef}>
                <button 
                  onClick={() => setShowNotifications(!showNotifications)} 
                  className="relative p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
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
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex space-x-1 overflow-x-auto hide-scrollbar">
            {[
              { id: 'create', label: 'Create File', icon: FileText },
              { id: 'skills', label: 'Drafting Skills & MOP', icon: BookOpen },
              { id: 'tracker', label: 'File Tracker', icon: Clock, badge: pendingCount },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'settings', label: 'Settings', icon: SettingsIcon }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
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
      <main className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === 'create' && (
          <CreateFile currentUser={currentUser} onSave={handleSaveFile} savedFiles={savedFiles} />
        )}
        {activeTab === 'skills' && (
          <GovtDraftingSkills onSelectTemplate={() => setActiveTab('create')} />
        )}
        {activeTab === 'tracker' && (
          <FileTracker 
            savedFiles={savedFiles} 
            onUpdateStatus={handleUpdateStatus} 
            onDelete={handleDeleteFile}
            onView={(file) => {
              // In a real app, this might open a modal or navigate to a detail view
              alert(`Viewing file: ${file.fileNumber}\nSubject: ${file.subject}`);
            }}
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
          />
        )}
      </main>

      {/* Global Chatbot */}
      <Chatbot />
    </div>
  );
}
