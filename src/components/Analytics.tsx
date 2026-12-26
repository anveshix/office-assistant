import React from 'react';
import { FileText, Clock, AlertCircle, CheckCircle } from 'lucide-react';
import { SavedFile } from '../types';

interface AnalyticsProps {
  savedFiles: SavedFile[];
}

export default function Analytics({ savedFiles }: AnalyticsProps) {
  const getAnalytics = () => {
    const total = savedFiles.length;
    const byStatus = {
      draft: savedFiles.filter(f => f.status === 'draft').length,
      pending: savedFiles.filter(f => f.status === 'pending').length,
      completed: savedFiles.filter(f => f.status === 'completed').length,
      urgent: savedFiles.filter(f => f.priority === 'urgent').length
    };
    
    const totalTimeSaved = savedFiles.reduce((acc, file) => {
      const minutes = parseInt(file.estimatedSavings) || 45;
      return acc + minutes;
    }, 0);
    
    const byDepartment: Record<string, number> = {};
    savedFiles.forEach(file => {
      byDepartment[file.department] = (byDepartment[file.department] || 0) + 1;
    });

    return { total, byStatus, totalTimeSaved, byDepartment };
  };

  const analytics = getAnalytics();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Stats Cards */}
      <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-sm p-6 text-white">
        <div className="flex items-center justify-between mb-2">
          <FileText className="w-8 h-8 opacity-80" />
          <span className="text-3xl font-bold">{analytics.total}</span>
        </div>
        <h3 className="text-lg font-semibold">Total Files</h3>
        <p className="text-blue-100 text-sm">All time generated</p>
      </div>
      
      <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-sm p-6 text-white">
        <div className="flex items-center justify-between mb-2">
          <Clock className="w-8 h-8 opacity-80" />
          <span className="text-3xl font-bold">{Math.floor(analytics.totalTimeSaved / 60)}h</span>
        </div>
        <h3 className="text-lg font-semibold">Time Saved</h3>
        <p className="text-green-100 text-sm">{analytics.totalTimeSaved} minutes total</p>
      </div>
      
      <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl shadow-sm p-6 text-white">
        <div className="flex items-center justify-between mb-2">
          <AlertCircle className="w-8 h-8 opacity-80" />
          <span className="text-3xl font-bold">{analytics.byStatus.pending}</span>
        </div>
        <h3 className="text-lg font-semibold">Pending</h3>
        <p className="text-yellow-100 text-sm">Awaiting approval</p>
      </div>
      
      <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl shadow-sm p-6 text-white">
        <div className="flex items-center justify-between mb-2">
          <CheckCircle className="w-8 h-8 opacity-80" />
          <span className="text-3xl font-bold">{analytics.byStatus.completed}</span>
        </div>
        <h3 className="text-lg font-semibold">Completed</h3>
        <p className="text-purple-100 text-sm">Successfully processed</p>
      </div>

      {/* Department Breakdown */}
      <div className="md:col-span-2 lg:col-span-4 bg-white rounded-xl shadow-sm p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Files by Department</h3>
        <div className="space-y-3">
          {Object.entries(analytics.byDepartment).map(([dept, count]) => (
            <div key={dept} className="flex items-center justify-between">
              <span className="text-gray-700 font-medium">{dept}</span>
              <div className="flex items-center space-x-3">
                <div className="w-48 bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-blue-600 h-3 rounded-full transition-all"
                    style={{ width: `${(count / Math.max(analytics.total, 1)) * 100}%` }}
                  ></div>
                </div>
                <span className="text-gray-600 font-semibold w-12 text-right">{count}</span>
              </div>
            </div>
          ))}
          {Object.keys(analytics.byDepartment).length === 0 && (
            <p className="text-gray-500 text-sm">No data available yet.</p>
          )}
        </div>
      </div>

      {/* Status Breakdown */}
      <div className="md:col-span-2 bg-white rounded-xl shadow-sm p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Status Overview</h3>
        <div className="space-y-4">
          {Object.entries(analytics.byStatus).map(([status, count]) => (
            <div key={status} className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`w-3 h-3 rounded-full ${
                  status === 'completed' ? 'bg-green-500' :
                  status === 'pending' ? 'bg-yellow-500' :
                  status === 'urgent' ? 'bg-red-500' :
                  'bg-gray-500'
                }`}></div>
                <span className="text-gray-700 font-medium capitalize">{status}</span>
              </div>
              <span className="text-gray-800 font-bold text-xl">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Productivity Stats */}
      <div className="md:col-span-2 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl shadow-sm p-6 text-white">
        <h3 className="text-lg font-semibold mb-4">Productivity Impact</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-orange-300 pb-2">
            <span>Avg. time per file (manual)</span>
            <span className="font-bold">60 min</span>
          </div>
          <div className="flex items-center justify-between border-b border-orange-300 pb-2">
            <span>Avg. time with AI</span>
            <span className="font-bold">5 min</span>
          </div>
          <div className="flex items-center justify-between border-b border-orange-300 pb-2">
            <span>Efficiency gain</span>
            <span className="font-bold">92%</span>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span>Files that would take</span>
            <span className="font-bold">{analytics.total * 60} min manually</span>
          </div>
        </div>
      </div>
    </div>
  );
}
