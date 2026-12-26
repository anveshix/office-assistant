import React from 'react';
import { UserProfile, SavedFile } from '../types';
import TemplateManager from './TemplateManager';

interface SettingsProps {
  currentUser: UserProfile;
  onUpdateUser: (user: UserProfile) => void;
  savedFiles: SavedFile[];
  onClearData: () => void;
}

export default function Settings({ currentUser, onUpdateUser, savedFiles, onClearData }: SettingsProps) {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
          <h2 className="text-xl font-semibold text-gray-800 mb-6">Settings</h2>
          {/* ... inputs ... */}
          <div className="space-y-6">
            {/* Input fields as they were */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Your Name / आपका नाम
              </label>
              <input
                type="text"
                value={currentUser.name}
                onChange={(e) => onUpdateUser({ ...currentUser, name: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Office / कार्यालय
              </label>
              <input
                type="text"
                value={currentUser.office}
                onChange={(e) => onUpdateUser({ ...currentUser, office: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Role / पद
              </label>
              <input
                type="text"
                value={currentUser.role}
                onChange={(e) => onUpdateUser({ ...currentUser, role: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Data Management</h3>
              <div className="space-y-3">
                <button
                  onClick={() => {
                    const dataStr = JSON.stringify(savedFiles, null, 2);
                    const dataBlob = new Blob([dataStr], { type: 'application/json' });
                    const url = URL.createObjectURL(dataBlob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `dc-office-backup-${new Date().toISOString().split('T')[0]}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold transition-all"
                >
                  Export All Data (Backup)
                </button>
                
                <button
                  onClick={() => {
                    if (confirm('⚠️ This will delete ALL saved files. Are you sure?')) {
                      onClearData();
                      alert('✅ All data cleared');
                    }
                  }}
                  className="w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-semibold transition-all"
                >
                  Clear All Data
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Template Manager Pane */}
        <TemplateManager />
      </div>

      {/* App Info ... */}
      <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl shadow-sm p-6 text-white">
        <h3 className="text-lg font-semibold mb-3">About This Tool</h3>
        <div className="space-y-2 text-sm text-blue-100">
          <p>✨ Office AIsistant v1.0</p>
          <p>🎯 Built for Government Offices</p>
          <p>🚀 Powered by Google Gemini</p>
          <p>💾 Local data storage (your device)</p>
          <p>🔒 No server uploads - completely private</p>
        </div>
      </div>
    </div>
  );
}
