import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle, Loader } from 'lucide-react';
import { analyzeDocumentFormat } from '../services/geminiService';
import { LearnedFormat } from '../types';
import { useStored } from '../lib/store';
import { errText, toast } from '../ui';

const NONE: LearnedFormat[] = [];

export default function TemplateManager() {
  const [learnedFormats, setLearnedFormats] = useStored<LearnedFormat[]>('learned_formats', NONE);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const imageData = reader.result as string;
        const formatAnalysis = await analyzeDocumentFormat(imageData);
        
        const newFormat: LearnedFormat = {
          id: Date.now().toString(),
          name: file.name,
          structureContext: formatAnalysis,
          createdAt: new Date().toISOString()
        };

        setLearnedFormats(p => [...p, newFormat]);
        toast('प्रारूप सीख लिया गया (format learned)');
      } catch (error) {
        toast(errText(error), true);
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-6">नमूने से प्रारूप सीखें (Learn a format from a sample)</h2>
      
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={isAnalyzing}
        className="w-full border-2 border-dashed border-gray-300 rounded-lg p-8 hover:border-blue-500 transition-all flex flex-col items-center justify-center text-gray-500 hover:text-blue-600 mb-6"
      >
        {isAnalyzing ? <Loader className="w-10 h-10 animate-spin mb-3" /> : <Upload className="w-10 h-10 mb-3" />}
        <p className="font-medium text-lg">{isAnalyzing ? 'Analyzing Format...' : 'नमूना पत्र चुनें (Choose a sample letter)'}</p>
        <p className="text-sm mt-1">JPG, PNG, WebP. चित्र Google Gemini को भेजा जाएगा (the image is sent to Google Gemini)</p>
      </button>
      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload} className="hidden" />

      <div className="space-y-4">
        <h3 className="font-semibold text-gray-700">सीखे हुए प्रारूप (Learned templates)</h3>
        {learnedFormats.length === 0 && <p className="text-sm text-gray-400">अभी कोई प्रारूप नहीं (none yet).</p>}
        {learnedFormats.map(fmt => (
          <div key={fmt.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <FileText className="w-5 h-5 text-blue-600" />
              <div>
                <p className="font-medium text-gray-800">{fmt.name}</p>
                <p className="text-xs text-gray-500">{new Date(fmt.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
            <button onClick={() => {
              const filtered = learnedFormats.filter(f => f.id !== fmt.id);
              setLearnedFormats(filtered);
            }} className="text-red-500 text-sm hover:underline">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
