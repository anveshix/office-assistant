import React, { useState } from 'react';
import { Search, Clock, CheckCircle, Eye, Trash2 } from 'lucide-react';
import { SavedFile } from '../types';

interface FileTrackerProps {
  savedFiles: SavedFile[];
  onUpdateStatus: (id: number, status: 'draft' | 'pending' | 'completed') => void;
  onDelete: (id: number) => void;
  onView: (file: SavedFile) => void;
}

export default function FileTracker({ savedFiles, onUpdateStatus, onDelete, onView }: FileTrackerProps) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const getFilteredFiles = () => {
    let filtered = savedFiles;
    
    if (filterStatus !== 'all') {
      filtered = filtered.filter(f => f.status === filterStatus || f.priority === filterStatus);
    }
    
    if (searchQuery) {
      filtered = filtered.filter(f => 
        f.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.fileNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.typeName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    return [...filtered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  };

  const filteredFiles = getFilteredFiles();

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by file number, subject..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Files</option>
              <option value="draft">Draft</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Total Files</label>
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-center">
              <span className="text-2xl font-bold text-blue-600">{filteredFiles.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Files List */}
      <div className="space-y-3">
        {filteredFiles.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center border-2 border-dashed border-gray-300">
            <Clock className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No Files Found</h3>
            <p className="text-gray-400">Create your first file to see it here</p>
          </div>
        ) : (
          filteredFiles.map(file => (
            <div key={file.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-start space-x-3 flex-1">
                    <div className="text-3xl">{file.icon}</div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-800 text-lg mb-1">{file.subject}</h3>
                      <p className="text-sm text-gray-600 mb-2">{file.typeName}</p>
                      <div className="flex flex-wrap gap-2 text-xs text-gray-500">
                        <span className="bg-gray-100 px-2 py-1 rounded">📁 {file.fileNumber || 'संख्या रहित (no number)'}</span>
                        <span className="bg-gray-100 px-2 py-1 rounded">📅 {new Date(file.createdAt).toLocaleDateString('en-IN')}</span>
                        <span className="bg-gray-100 px-2 py-1 rounded">👤 {file.createdBy}</span>
                        <span className="bg-gray-100 px-2 py-1 rounded">🏢 {file.department}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <select
                      value={file.status}
                      onChange={(e) => onUpdateStatus(file.id, e.target.value as any)}
                      className={`px-3 py-1 rounded-full text-sm font-semibold border-2 ${
                        file.status === 'completed'
                          ? 'bg-green-50 text-green-700 border-green-200'
                          : file.status === 'pending'
                          ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                          : 'bg-gray-50 text-gray-700 border-gray-200'
                      }`}
                    >
                      <option value="draft">Draft</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                    </select>
                    
                    {(file.priority === 'urgent' || file.urgency === 'urgent') && (
                      <span className="bg-red-100 text-red-700 px-2 py-1 rounded-full text-xs font-semibold">
                        🔥 URGENT
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <div className="flex items-center space-x-4 text-sm text-gray-600">
                    <span className="flex items-center space-x-1">
                      <Clock className="w-4 h-4" />
                      <span>{file.estimatedSavings || '—'} (AI estimate)</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <CheckCircle className="w-4 h-4" />
                      <span>{file.routing.join(' → ')}</span>
                    </span>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => onView(file)}
                      className="text-blue-600 hover:text-blue-700 p-2 hover:bg-blue-50 rounded-lg transition-colors"
                      title="पत्र स्टूडियो में खोलें (Open in Letter Studio)" aria-label="Open in Letter Studio"
                    >
                      <Eye className="w-5 h-5" />
                    </button>
                    
                    <button
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this file?')) {
                          onDelete(file.id);
                        }
                      }}
                      className="text-red-600 hover:text-red-700 p-2 hover:bg-red-50 rounded-lg transition-colors"
                      title="हटाएँ (Delete)" aria-label="Delete"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
