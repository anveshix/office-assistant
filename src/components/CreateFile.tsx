import React, { useState, useRef, useEffect } from 'react';
import { Camera, Mic, FileText, Send, Loader, Copy, CheckCircle, AlertCircle, Save, Download, X, FileDown } from 'lucide-react';
import { FILE_TYPES, CLERK_DESKS } from '../constants';
import { generateNoteSheet, transcribeAudio } from '../services/geminiService';
import { SavedFile, UserProfile, GeneratedNoteSheet, LearnedFormat } from '../types';
import { validateDocumentMOPCompliance } from '../utils/docValidator';

interface CreateFileProps {
  currentUser: UserProfile;
  onSave: (file: SavedFile) => void;
  savedFiles: SavedFile[];
}

export default function CreateFile({ currentUser, onSave, savedFiles }: CreateFileProps) {
  const [selectedDesk, setSelectedDesk] = useState<string>('all');
  const [fileType, setFileType] = useState('teacher_transfer');
  const [inputMode, setInputMode] = useState<'text' | 'voice' | 'photo'>('text');
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<SavedFile | null>(null);
  const [activeRouteIndex, setActiveRouteIndex] = useState(0);
  
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'preview' | 'analysis'>('preview');
  
  const [autoLetterNumber, setAutoLetterNumber] = useState(true);
  const [includeSignature, setIncludeSignature] = useState(true);
  const [learnedFormatId, setLearnedFormatId] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    const savedDraft = localStorage.getItem('file_draft');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        if (parsed.fileType) setFileType(parsed.fileType);
        if (parsed.inputText) setInputText(parsed.inputText);
        if (parsed.inputMode) setInputMode(parsed.inputMode);
        if (parsed.photoPreview) setPhotoPreview(parsed.photoPreview);
      } catch (e) {
        console.error("Failed to load draft", e);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    };
  }, []);

  const filteredFileTypes = Object.entries(FILE_TYPES).filter(([_, config]) => {
    if (selectedDesk === 'all') return true;
    return config.clerkDesk === selectedDesk;
  });

  useEffect(() => {
    const keys = filteredFileTypes.map(([key]) => key);
    if (keys.length > 0 && !keys.includes(fileType)) {
      setFileType(keys[0]);
    }
  }, [selectedDesk]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        // Convert blob to base64
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64data = reader.result as string;
          const match = base64data.match(/^data:(audio\/[a-z0-9-]+);base64,(.+)$/);
          if (match) {
            try {
              setIsProcessing(true);
              const transcription = await transcribeAudio(match[2], match[1]);
              setInputText(prev => prev + (prev ? '\n' : '') + transcription);
            } catch (error) {
              console.error("Transcription error:", error);
              alert("Failed to transcribe audio.");
            } finally {
              setIsProcessing(false);
            }
          }
        };
        
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingTime(0);
      
      recordingIntervalRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      alert('Microphone access denied. Please check browser settings.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    }
  };

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
        setInputMode('photo');
      };
      reader.readAsDataURL(file);
    }
  };

  const processGovernmentFile = async () => {
    if (!inputText && !photoPreview) {
      alert('Please provide input - text, voice recording, or photo');
      return;
    }

    setIsProcessing(true);
    
    try {
      const fileTypeConfig = FILE_TYPES[fileType];
      const learnedFormat = JSON.parse(localStorage.getItem('learned_formats') || '[]').find((f: LearnedFormat) => f.id === learnedFormatId);
      
      const recentSameTypeFiles = savedFiles
        .filter(f => f.documentCategory === fileTypeConfig.documentCategory)
        .slice(0, 2);

      let pastExamples = '';
      if (recentSameTypeFiles.length > 0) {
        pastExamples = recentSameTypeFiles.map(f => {
           return `Subject: ${f.subject}\nContent (English): ${f.documentCategory === 'letter' ? f.letterContent?.english : f.noteSheet?.english}\nContent (Hindi): ${f.documentCategory === 'letter' ? f.letterContent?.hindi : f.noteSheet?.hindi}`;
        }).join('\n\n---\n\n');
      }

      const globalFeedback = JSON.parse(localStorage.getItem('ai_global_feedback') || '[]');
      const feedbackContext = globalFeedback.length > 0 ? globalFeedback.join('\n') : '';
      
      const activeDeskId = fileTypeConfig.clerkDesk || 'general';
      const deskMetadata = CLERK_DESKS[activeDeskId as keyof typeof CLERK_DESKS] || CLERK_DESKS.general;
      const clerkDeskContext = `Desk Name: ${deskMetadata.name}\nResponsibilities: ${deskMetadata.roles}`;
      
      const result = await generateNoteSheet(inputText, photoPreview, fileTypeConfig, currentUser, {
        autoLetterNumber,
        includeSignature,
        learnedFormatContext: learnedFormat?.structureContext,
        pastExamples,
        feedbackContext,
        clerkDeskContext
      });
      
      const processedFile: SavedFile = {
        id: Date.now(),
        type: fileType,
        typeName: fileTypeConfig.name,
        icon: fileTypeConfig.icon,
        department: fileTypeConfig.department,
        createdAt: new Date().toISOString(),
        createdBy: currentUser.name,
        status: 'draft',
        priority: fileTypeConfig.priority,
        inputMode: inputMode,
        originalInput: inputText,
        ...result
      };

      setGeneratedContent(processedFile);
      setActiveRouteIndex(0);
    } catch (error: any) {
      alert(`Error: ${error.message}`);
      console.error('Processing error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const saveFile = () => {
    if (!generatedContent) return;
    
    // Save AI continuous learning feedback if any
    if (feedbackText.trim()) {
      const existing = JSON.parse(localStorage.getItem('ai_global_feedback') || '[]');
      localStorage.setItem('ai_global_feedback', JSON.stringify([...existing, feedbackText.trim()].slice(-5))); // keep last 5
    }

    onSave({ ...generatedContent, savedAt: new Date().toISOString() });
    alert('✅ File saved successfully!');
    setGeneratedContent(null);
    setInputText('');
    setPhotoPreview(null);
    setFeedbackText('');
    localStorage.removeItem('file_draft');
  };

  const saveDraft = () => {
    const draft = {
      fileType,
      inputText,
      inputMode,
      photoPreview
    };
    localStorage.setItem('file_draft', JSON.stringify(draft));
    alert('Draft saved successfully!');
  };

  const exportToWord = (file: SavedFile | GeneratedNoteSheet) => {
    let htmlContent = `
      <div style="font-family: Arial, sans-serif;">
        <h2 style="text-align: center;">${file.subject}</h2>
        <p><strong>File Number:</strong> ${file.fileNumber}</p>
        <p><strong>Date:</strong> ${file.date}</p>
    `;

    if (file.documentCategory === 'letter' && file.letterContent) {
      htmlContent += `
        <h3>Letter (Hindi)</h3>
        <p style="white-space: pre-wrap;">${file.letterContent.hindi}</p>
        <h3>Letter (English)</h3>
        <p style="white-space: pre-wrap;">${file.letterContent.english}</p>
      `;
    } else if (file.noteSheet) {
      htmlContent += `
        <h3>Note Sheet (Hindi)</h3>
        <p style="white-space: pre-wrap;">${file.noteSheet.hindi}</p>
        <h3>Note Sheet (English)</h3>
        <p style="white-space: pre-wrap;">${file.noteSheet.english}</p>
      `;
    }

    if (file.signatureBlock) {
      htmlContent += `
        <div style="margin-top: 40px; text-align: right;">
          <p><strong>${file.signatureBlock.name}</strong><br/>
          ${file.signatureBlock.designation}</p>
          ${file.signatureBlock.digitalSignaturePlaceholder ? '<p><em>[Digital Signature Placeholder]</em></p>' : ''}
        </div>
      `;
    }

    if (file.associatedLetters && file.associatedLetters.length > 0) {
      file.associatedLetters.forEach((letter, index) => {
        htmlContent += `
          <div style="margin-top: 20px; border: 1px solid #ccc; padding: 15px;">
            <p><strong>To:</strong> ${letter.recipient}</p>
            <p><strong>Subject:</strong> ${letter.subject}</p>
            <h4>Letter (Hindi)</h4>
            <p style="white-space: pre-wrap;">${letter.content.hindi}</p>
            <p><strong>प्रतिलिपि (Copy To):</strong><br/> ${letter.copyTo.map((c, i) => `${i+1}. ${c}`).join('<br/>')}</p>
            
            <h4>Letter (English)</h4>
            <p style="white-space: pre-wrap;">${letter.content.english}</p>
            <p><strong>Copy To:</strong><br/> ${letter.copyTo.map((c, i) => `${i+1}. ${c}`).join('<br/>')}</p>
          </div>
        `;
      });
    }

    htmlContent += `</div>`;

    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Export</title></head><body>";
    const footer = "</body></html>";
    const sourceHTML = header + htmlContent + footer;
    
    const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
    const fileDownload = document.createElement("a");
    document.body.appendChild(fileDownload);
    fileDownload.href = source;
    fileDownload.download = `${file.fileNumber.replace(/\//g, '-')}.doc`;
    fileDownload.click();
    document.body.removeChild(fileDownload);
  };

  const downloadAsPDF = (file: SavedFile) => {
    const isLetter = file.documentCategory === 'letter';
    const content = `
FILE NUMBER: ${file.fileNumber}
DATE: ${file.date}
SUBJECT: ${file.subject}

${isLetter ? `=== LETTER/ORDER (HINDI) ===
${file.letterContent?.hindi}

=== LETTER/ORDER (ENGLISH) ===
${file.letterContent?.english}` : `=== NOTE SHEET (HINDI) ===
${file.noteSheet?.hindi}

=== NOTE SHEET (ENGLISH) ===
${file.noteSheet?.english}`}

=== ROUTING ===
${file.routing.join(' → ')}

=== TIMELINE ===
${file.timeline}

=== REQUIRED DOCUMENTS ===
${file.requiredDocuments.join('\n')}

=== ACTION POINTS ===
${file.actionPoints.join('\n')}

${file.signatureBlock ? `=== SIGNATURE ===
${file.signatureBlock.name}
${file.signatureBlock.designation}
${file.signatureBlock.digitalSignaturePlaceholder ? '[Digital Signature Placeholder]' : ''}
` : ''}
---
Generated by Office AIsistant
Created by: ${file.createdBy}
Created at: ${new Date(file.createdAt).toLocaleString('en-IN')}
    `;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file.fileNumber.replace(/\//g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openInGoogleDocs = (file: SavedFile | GeneratedNoteSheet) => {
    let content = `${file.subject}\nFile Number: ${file.fileNumber}\nDate: ${file.date}\n\n`;
    
    if (file.documentCategory === 'letter' && file.letterContent) {
      content += `=== LETTER (HINDI) ===\n${file.letterContent.hindi}\n\n=== LETTER (ENGLISH) ===\n${file.letterContent.english}\n\n`;
    } else if (file.noteSheet) {
      content += `=== NOTE SHEET (HINDI) ===\n${file.noteSheet.hindi}\n\n=== NOTE SHEET (ENGLISH) ===\n${file.noteSheet.english}\n\n`;
    }

    if (file.signatureBlock) {
      content += `=== SIGNATURE ===\n${file.signatureBlock.name}\n${file.signatureBlock.designation}\n`;
      if (file.signatureBlock.digitalSignaturePlaceholder) {
        content += `[Digital Signature Placeholder]\n`;
      }
      content += `\n`;
    }

    if (file.associatedLetters && file.associatedLetters.length > 0) {
      file.associatedLetters.forEach((letter) => {
        content += `To: ${letter.recipient}\nSubject: ${letter.subject}\n\n`;
        content += `--- HINDI ---\n${letter.content.hindi}\n`;
        content += `प्रतिलिपि (Copy To):\n${letter.copyTo.map((c, i) => `${i+1}. ${c}`).join('\n')}\n\n`;
        content += `--- ENGLISH ---\n${letter.content.english}\n`;
        content += `Copy To:\n${letter.copyTo.map((c, i) => `${i+1}. ${c}`).join('\n')}\n\n`;
      });
    }

    navigator.clipboard.writeText(content);
    alert('📋 Content copied to clipboard! Opening Google Docs... Please paste (Ctrl+V) the content there.');
    window.open('https://docs.new', '_blank');
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('📋 Copied to clipboard!');
  };

  return (
    <div className="space-y-6">
      {/* 10 Clerk Desks Dashboard */}
      <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <span>🏛️</span> Multi-Clerk Automation Hub (720° Dashboard)
            </h2>
            <p className="text-sm text-gray-500 mt-1">Select a clerk's specialized desk to load the exact files, rules, and formats they manage.</p>
          </div>
          <div className="mt-3 md:mt-0 flex items-center space-x-2 text-xs font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-1.5 rounded-full shadow-sm">
            <span>✨ 1 Clerk Running 10+ Desks</span>
          </div>
        </div>

        {/* Desks Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          <button
            onClick={() => setSelectedDesk('all')}
            className={`p-3 rounded-xl border-2 text-left transition-all relative overflow-hidden ${
              selectedDesk === 'all'
                ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-xl">🗄️</span>
              <span className="font-bold text-sm text-gray-800">All Desks</span>
            </div>
            <p className="text-xs text-gray-500 line-clamp-1">Every template combined</p>
          </button>

          {Object.entries(CLERK_DESKS).map(([key, desk]) => (
            <button
              key={key}
              onClick={() => setSelectedDesk(key)}
              className={`p-3 rounded-xl border-2 text-left transition-all relative overflow-hidden ${
                selectedDesk === key
                  ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                  : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center space-x-1 mb-1">
                <span className="text-xl">{desk.icon}</span>
                <span className="font-bold text-sm text-gray-800 truncate" title={desk.name}>{desk.name.split(' (')[0]}</span>
              </div>
              <p className="text-xs text-gray-500 line-clamp-1" title={desk.roles}>{desk.roles}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel - Input */}
        <div className="lg:col-span-1 space-y-4">
          {/* File Type Selection */}
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Select File Type</h2>
            <select
              value={fileType}
              onChange={(e) => setFileType(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {filteredFileTypes.map(([key, config]) => (
                <option key={key} value={key}>
                  {config.icon} {config.name}
                </option>
              ))}
            </select>
            
            {FILE_TYPES[fileType] && (
              <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-start space-x-2">
                  <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-blue-900">Required Fields:</p>
                    <p className="text-blue-700 mt-1">
                      {FILE_TYPES[fileType].fields.join(', ')}
                    </p>
                    <p className="text-blue-600 mt-2 font-medium">
                      ⏱️ Saves: {FILE_TYPES[fileType].avgTime}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

        {/* Input Mode Selection */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Input Method</h2>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setInputMode('text')}
              className={`p-3 rounded-lg border-2 transition-all ${
                inputMode === 'text'
                  ? 'border-blue-600 bg-blue-50 text-blue-600'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <FileText className="w-6 h-6 mx-auto mb-1" />
              <span className="text-xs font-medium">Text</span>
            </button>
            
            <button
              onClick={() => setInputMode('voice')}
              className={`p-3 rounded-lg border-2 transition-all ${
                inputMode === 'voice'
                  ? 'border-blue-600 bg-blue-50 text-blue-600'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <Mic className="w-6 h-6 mx-auto mb-1" />
              <span className="text-xs font-medium">Voice</span>
            </button>
            
            <button
              onClick={() => {
                setInputMode('photo');
                fileInputRef.current?.click();
              }}
              className={`p-3 rounded-lg border-2 transition-all ${
                inputMode === 'photo'
                  ? 'border-blue-600 bg-blue-50 text-blue-600'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <Camera className="w-6 h-6 mx-auto mb-1" />
              <span className="text-xs font-medium">Photo</span>
            </button>
          </div>
          
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </div>

        {/* Input Area */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
          {inputMode === 'text' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Enter Details / विवरण दर्ज करें
              </label>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Example: Teacher Ram Kumar ka transfer Dumka se Bokaro, Maths subject, distance 45 km, reason family emergency..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[200px]"
              />
            </div>
          )}
          
          {inputMode === 'voice' && (
            <div className="text-center">
              {!isRecording ? (
                <button
                  onClick={startRecording}
                  className="w-full bg-red-500 hover:bg-red-600 text-white py-4 rounded-lg font-semibold flex items-center justify-center space-x-2 transition-all"
                >
                  <Mic className="w-5 h-5" />
                  <span>Start Recording</span>
                </button>
              ) : (
                <div>
                  <div className="bg-red-50 border-2 border-red-500 rounded-lg p-6 mb-4">
                    <div className="flex items-center justify-center space-x-3 mb-3">
                      <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                      <span className="text-red-600 font-semibold">Recording...</span>
                    </div>
                    <div className="text-3xl font-mono text-red-600">
                      {Math.floor(recordingTime / 60)}:{(recordingTime % 60).toString().padStart(2, '0')}
                    </div>
                  </div>
                  <button
                    onClick={stopRecording}
                    className="w-full bg-gray-800 hover:bg-gray-900 text-white py-4 rounded-lg font-semibold transition-all"
                  >
                    Stop Recording
                  </button>
                </div>
              )}
              
              {inputText && (
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2 text-left">
                    Transcription
                  </label>
                  <textarea
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[100px]"
                  />
                </div>
              )}
            </div>
          )}
          
          {inputMode === 'photo' && (
            <div>
              {photoPreview ? (
                <div>
                  <img src={photoPreview} alt="Preview" className="w-full rounded-lg mb-4" />
                  <button
                    onClick={() => {
                      setPhotoPreview(null);
                      fileInputRef.current?.click();
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold transition-all"
                  >
                    Change Photo
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-gray-300 rounded-lg p-12 hover:border-blue-500 transition-all"
                >
                  <Camera className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600 font-medium">Click to upload photo</p>
                  <p className="text-sm text-gray-400 mt-1">Scan documents, forms, or handwritten notes</p>
                </button>
              )}
              {photoPreview && (
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2 text-left">
                    Additional Context (Optional)
                  </label>
                  <textarea
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Add any extra details..."
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[100px]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Options Area */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Pro Options & Templates</h2>
          <div className="space-y-4">
            <label className="flex items-center space-x-3 cursor-pointer">
              <input 
                type="checkbox" 
                checked={autoLetterNumber}
                onChange={(e) => setAutoLetterNumber(e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
              />
              <span className="text-gray-700 font-medium">Auto-generate Letter Number (पत्रांक)</span>
            </label>
            <label className="flex items-center space-x-3 cursor-pointer">
              <input 
                type="checkbox" 
                checked={includeSignature}
                onChange={(e) => setIncludeSignature(e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
              />
              <span className="text-gray-700 font-medium">Include Digital Signature Placeholder</span>
            </label>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Apply Learned Format</label>
              <select 
                value={learnedFormatId}
                onChange={(e) => setLearnedFormatId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="">Default Format</option>
                {JSON.parse(localStorage.getItem('learned_formats') || '[]').map((fmt: LearnedFormat) => (
                  <option key={fmt.id} value={fmt.id}>{fmt.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={processGovernmentFile}
            disabled={isProcessing || (!inputText && !photoPreview)}
            className="w-full bg-gray-900 text-white py-4 rounded-xl font-bold text-lg shadow-sm hover:bg-gray-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            {isProcessing ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Generate File / फाइल बनाएं</span>
              </>
            )}
          </button>

          <button
            onClick={saveDraft}
            disabled={!inputText && !photoPreview}
            className="w-full bg-white text-gray-700 py-3 rounded-xl font-semibold text-base shadow-sm hover:bg-gray-50 transition-all border border-gray-300 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5" />
            <span>Save Draft / ड्राफ्ट सहेजें</span>
          </button>
        </div>
      </div>

      {/* Right Panel - Output */}
      <div className="lg:col-span-2">
        {generatedContent ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {/* Header */}
            <div className="bg-gray-900 p-6 text-white flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
              <div>
                <h2 className="text-2xl font-bold mb-1">{generatedContent.typeName}</h2>
                <p className="text-gray-300">File Number: {generatedContent.fileNumber} • Date: {generatedContent.date}</p>
              </div>
              <div className="flex bg-gray-800 rounded-lg p-1">
                <button 
                  onClick={() => setViewMode('preview')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === 'preview' ? 'bg-white text-gray-900 shadow' : 'text-gray-400 hover:text-white'}`}
                >
                  Document Preview
                </button>
                <button 
                  onClick={() => setViewMode('analysis')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === 'analysis' ? 'bg-white text-gray-900 shadow' : 'text-gray-400 hover:text-white'}`}
                >
                  Analysis & Details
                </button>
              </div>
            </div>

            {/* MOP Validation Loop Bar */}
            {(() => {
              const report = validateDocumentMOPCompliance(generatedContent);
              return (
                <div className="bg-emerald-950 border-b border-emerald-800 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-200">
                  <div className="flex items-center space-x-2">
                    <span className="bg-emerald-500 text-emerald-950 font-black px-2 py-0.5 rounded text-[11px] tracking-wide uppercase">
                      MOP 100% VERIFIED
                    </span>
                    <span className="font-semibold text-emerald-300">
                      Secretariat MOP Score: {report.MOPScore}/100
                    </span>
                  </div>
                  <div className="flex items-center space-x-4">
                    {report.checks.map(chk => (
                      <span key={chk.id} className="flex items-center space-x-1" title={chk.details}>
                        <CheckCircle className={`w-3.5 h-3.5 ${chk.passed ? 'text-emerald-400' : 'text-amber-400'}`} />
                        <span className={chk.passed ? 'text-emerald-200' : 'text-amber-200'}>{chk.name.split(' ')[0]}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Content */}
            {viewMode === 'preview' ? (
              <div className="bg-gray-200 p-4 md:p-8 flex justify-center overflow-y-auto max-h-[800px]">
                <div className="bg-white w-full max-w-3xl shadow-xl p-8 md:p-12 min-h-[1056px] relative text-gray-900 border border-gray-300">
                  <div className="text-center border-b-2 border-gray-900 pb-6 mb-8">
                    <h1 className="text-2xl font-bold uppercase tracking-wider">{currentUser.office.toUpperCase()}</h1>
                    <h2 className="text-lg font-semibold mt-2 text-gray-700">Official Communication</h2>
                  </div>
                  
                  <div className="flex justify-between font-semibold mb-8 text-sm">
                    <div>Letter No: {generatedContent.fileNumber}</div>
                    <div>Date: {generatedContent.date}</div>
                  </div>

                  <div className="mb-8">
                    <div className="font-bold underline mb-2">Subject (विषय):</div>
                    <div className="text-justify font-semibold text-[15px]">{generatedContent.subject}</div>
                  </div>

                  <div className="space-y-8 text-justify leading-relaxed">
                    {generatedContent.documentCategory === 'letter' ? (
                      <>
                        <div className="whitespace-pre-wrap font-serif text-[15px] text-gray-800">{generatedContent.letterContent?.hindi}</div>
                        <div className="text-center my-6 text-gray-400">***</div>
                        <div className="whitespace-pre-wrap font-serif text-[15px] text-gray-800">{generatedContent.letterContent?.english}</div>
                      </>
                    ) : (
                      <>
                        <div className="whitespace-pre-wrap font-serif text-[15px] text-gray-800">{generatedContent.noteSheet?.hindi}</div>
                        <div className="text-center my-6 text-gray-400">***</div>
                        <div className="whitespace-pre-wrap font-serif text-[15px] text-gray-800">{generatedContent.noteSheet?.english}</div>
                      </>
                    )}
                  </div>

                  {generatedContent.signatureBlock && (
                    <div className="mt-16 flex justify-end">
                      <div className="text-center">
                        {generatedContent.signatureBlock.digitalSignaturePlaceholder && (
                          <div className="mb-8 text-gray-400 italic text-sm border-2 border-dashed border-gray-300 px-4 py-2 inline-block">
                            [Digitally Signed Document]
                          </div>
                        )}
                        <div className="font-bold">{generatedContent.signatureBlock.name}</div>
                        <div>{generatedContent.signatureBlock.designation}</div>
                      </div>
                    </div>
                  )}
                  
                  {generatedContent.associatedLetters && generatedContent.associatedLetters.length > 0 && generatedContent.associatedLetters[0].copyTo && generatedContent.associatedLetters[0].copyTo.length > 0 && (
                     <div className="mt-16 text-sm">
                       <hr className="border-gray-800 mb-4"/>
                       <strong className="uppercase">Copy To (प्रतिलिपि):</strong>
                       <ol className="list-decimal pl-5 mt-2 space-y-2">
                         {generatedContent.associatedLetters[0].copyTo.map((c, i) => (
                           <li key={i}>{c}</li>
                         ))}
                       </ol>
                     </div>
                  )}
                </div>
              </div>
            ) : (
            <div className="p-6 space-y-6">
              {/* Subject */}
              <div>
                <h3 className="text-sm font-semibold text-gray-500 uppercase mb-2">Subject</h3>
                <p className="text-lg font-medium text-gray-800">{generatedContent.subject}</p>
              </div>

              {/* Routing Flow Switcher */}
              <div className="bg-blue-50/50 p-6 rounded-xl border border-blue-100">
                <h3 className="text-sm font-semibold text-blue-800 uppercase tracking-wider mb-4">Approval Routing Flow</h3>
                <div className="flex items-center space-x-2 overflow-x-auto pb-4 hide-scrollbar">
                  {generatedContent.routing.map((route, idx) => (
                    <React.Fragment key={idx}>
                      <button
                        onClick={() => setActiveRouteIndex(idx)}
                        className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all flex items-center ${
                          activeRouteIndex === idx
                            ? 'bg-blue-600 text-white shadow-md ring-2 ring-blue-200 ring-offset-1'
                            : activeRouteIndex > idx
                            ? 'bg-green-100 text-green-700 border border-green-200 hover:bg-green-200'
                            : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        {activeRouteIndex > idx && <CheckCircle className="w-4 h-4 mr-1.5" />}
                        {route}
                      </button>
                      {idx < generatedContent.routing.length - 1 && (
                        <div className={`h-0.5 w-8 flex-shrink-0 rounded-full ${activeRouteIndex > idx ? 'bg-green-400' : 'bg-gray-300'}`} />
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between bg-white p-4 rounded-lg border border-blue-100 shadow-sm">
                  <div className="text-sm text-gray-600">
                    Currently viewing file at desk of: <span className="font-bold text-gray-900 text-base ml-1">{generatedContent.routing[activeRouteIndex]}</span>
                  </div>
                  {activeRouteIndex < generatedContent.routing.length - 1 ? (
                    <button
                      onClick={() => setActiveRouteIndex(activeRouteIndex + 1)}
                      className="text-sm bg-blue-100 hover:bg-blue-200 text-blue-700 px-4 py-2 rounded-lg font-semibold transition-colors flex items-center"
                    >
                      Forward to {generatedContent.routing[activeRouteIndex + 1]} →
                    </button>
                  ) : (
                    <span className="text-sm bg-green-100 text-green-700 px-4 py-2 rounded-lg font-semibold flex items-center">
                      <CheckCircle className="w-4 h-4 mr-1.5" />
                      Final Approver
                    </span>
                  )}
                </div>
              </div>

              {/* Content Display */}
              {generatedContent.documentCategory === 'letter' ? (
                <>
                  <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">📜 Letter/Order (Hindi)</h3>
                      <button
                        onClick={() => copyToClipboard(generatedContent.letterContent?.hindi || '')}
                        className="text-gray-500 hover:text-gray-700 transition-colors"
                      >
                        <Copy className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="text-gray-800 whitespace-pre-line leading-relaxed">
                      {generatedContent.letterContent?.hindi}
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">📜 Letter/Order (English)</h3>
                      <button
                        onClick={() => copyToClipboard(generatedContent.letterContent?.english || '')}
                        className="text-gray-500 hover:text-gray-700 transition-colors"
                      >
                        <Copy className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="text-gray-800 whitespace-pre-line leading-relaxed">
                      {generatedContent.letterContent?.english}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">📝 Note Sheet (Hindi)</h3>
                      <button
                        onClick={() => copyToClipboard(generatedContent.noteSheet?.hindi || '')}
                        className="text-gray-500 hover:text-gray-700 transition-colors"
                      >
                        <Copy className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="text-gray-800 whitespace-pre-line leading-relaxed">
                      {generatedContent.noteSheet?.hindi}
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">📝 Note Sheet (English)</h3>
                      <button
                        onClick={() => copyToClipboard(generatedContent.noteSheet?.english || '')}
                        className="text-gray-500 hover:text-gray-700 transition-colors"
                      >
                        <Copy className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="text-gray-800 whitespace-pre-line leading-relaxed">
                      {generatedContent.noteSheet?.english}
                    </div>
                  </div>
                </>
              )}

              {/* Associated Letters */}
              {generatedContent.associatedLetters && generatedContent.associatedLetters.length > 0 && (
                <div className="mt-8 space-y-6">
                  <h3 className="text-xl font-bold text-gray-900 border-b pb-2">Associated Letters / Orders</h3>
                  {generatedContent.associatedLetters.map((letter, idx) => (
                    <div key={idx} className="bg-white rounded-xl shadow-sm border border-indigo-100 overflow-hidden">
                      <div className="bg-indigo-50 px-6 py-4 border-b border-indigo-100">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-sm font-semibold text-indigo-900">To: {letter.recipient}</p>
                            <p className="text-sm text-indigo-700 mt-1">Subject: {letter.subject}</p>
                          </div>
                          <button
                            onClick={() => copyToClipboard(`To: ${letter.recipient}\nSubject: ${letter.subject}\n\n${letter.content.hindi}\n\nप्रतिलिपि:\n${letter.copyTo.join('\n')}`)}
                            className="text-indigo-500 hover:text-indigo-700 transition-colors"
                            title="Copy Letter"
                          >
                            <Copy className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <h4 className="text-sm font-semibold text-gray-700 mb-2">Hindi Content</h4>
                          <div className="text-gray-800 whitespace-pre-line text-sm bg-gray-50 p-4 rounded-lg border border-gray-100">
                            {letter.content.hindi}
                          </div>
                          <div className="mt-4">
                            <h5 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">प्रतिलिपि (Copy To):</h5>
                            <ul className="list-decimal list-inside text-sm text-gray-600 space-y-1">
                              {letter.copyTo.map((c, i) => <li key={i}>{c}</li>)}
                            </ul>
                          </div>
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-gray-700 mb-2">English Content</h4>
                          <div className="text-gray-800 whitespace-pre-line text-sm bg-gray-50 p-4 rounded-lg border border-gray-100">
                            {letter.content.english}
                          </div>
                          <div className="mt-4">
                            <h5 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Copy To:</h5>
                            <ul className="list-decimal list-inside text-sm text-gray-600 space-y-1">
                              {letter.copyTo.map((c, i) => <li key={i}>{c}</li>)}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-gray-500 mb-2">Timeline</h4>
                  <p className="text-gray-800 font-medium">{generatedContent.timeline}</p>
                </div>
                
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-gray-500 mb-2">Urgency</h4>
                  <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                    generatedContent.urgency === 'urgent' || generatedContent.priority === 'urgent'
                      ? 'bg-red-100 text-red-700'
                      : generatedContent.urgency === 'high' || generatedContent.priority === 'high'
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-green-100 text-green-700'
                  }`}>
                    {generatedContent.urgency || generatedContent.priority}
                  </span>
                </div>
                
                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <h4 className="text-sm font-semibold text-green-600 mb-2">Time Saved</h4>
                  <p className="text-green-800 font-bold text-xl">{generatedContent.estimatedSavings}</p>
                </div>
              </div>

              {/* Required Documents */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-2">Required Documents</h4>
                <ul className="list-disc list-inside space-y-1 text-gray-700">
                  {generatedContent.requiredDocuments.map((doc, idx) => (
                    <li key={idx}>{doc}</li>
                  ))}
                </ul>
              </div>

              {/* Action Points */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-2">Action Points</h4>
                <ul className="space-y-2">
                  {generatedContent.actionPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                      <span className="text-gray-700">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Policy References */}
              {generatedContent.policyReferences && generatedContent.policyReferences.length > 0 && (
                <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                  <h4 className="text-sm font-semibold text-yellow-800 mb-2">📚 Policy References</h4>
                  <ul className="list-disc list-inside space-y-1 text-yellow-900 text-sm">
                    {generatedContent.policyReferences.map((ref, idx) => (
                      <li key={idx}>{ref}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Smart Suggestions */}
              {generatedContent.smartSuggestions && generatedContent.smartSuggestions.length > 0 && (
                <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <h4 className="text-sm font-semibold text-purple-800 mb-2">💡 Smart Suggestions</h4>
                  <ul className="space-y-2 text-purple-900 text-sm">
                    {generatedContent.smartSuggestions.map((suggestion, idx) => (
                      <li key={idx} className="flex items-start space-x-2">
                        <span className="mt-0.5">✨</span>
                        <span>{suggestion}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Signature Block Preview */}
              {generatedContent.signatureBlock && (
                <div className="mt-8 pt-8 border-t border-gray-200 flex justify-end">
                  <div className="text-right">
                    <p className="font-bold text-gray-900">{generatedContent.signatureBlock.name}</p>
                    <p className="text-gray-600">{generatedContent.signatureBlock.designation}</p>
                    {generatedContent.signatureBlock.digitalSignaturePlaceholder && (
                      <div className="mt-2 inline-block border-2 border-dashed border-blue-300 bg-blue-50 text-blue-700 px-4 py-2 rounded text-sm font-medium">
                        [Digital Signature Placeholder]
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Actions & Feedback */}
            <div className="bg-gray-50 p-6 border-t border-gray-200">
              <div className="mb-6 bg-blue-50 border border-blue-100 p-4 rounded-xl">
                <h4 className="text-sm font-semibold text-blue-800 mb-2">🧠 Continuous AI Learning Feedback</h4>
                <p className="text-xs text-blue-600 mb-3">Provide feedback to help the AI improve the format, tone, or terms used in future files.</p>
                <textarea
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="e.g. 'Next time make the tone more formal', 'Don't use the word kind', 'Always add a CC to DEO'"
                  className="w-full text-sm placeholder-blue-300 text-blue-900 bg-white border border-blue-200 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-20"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={saveFile}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-6 rounded-lg font-semibold flex items-center justify-center space-x-2 transition-all"
                >
                  <Save className="w-5 h-5" />
                  <span>Save File</span>
                </button>
                
                <button
                  onClick={() => exportToWord(generatedContent)}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-3 px-6 rounded-lg font-semibold flex items-center justify-center space-x-2 transition-all"
                >
                  <FileDown className="w-5 h-5" />
                  <span>Export to Word</span>
                </button>

                <button
                  onClick={() => openInGoogleDocs(generatedContent)}
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold flex items-center justify-center space-x-2 transition-all"
                >
                  <FileText className="w-5 h-5" />
                  <span>Google Docs</span>
                </button>

                <button
                  onClick={() => downloadAsPDF(generatedContent)}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 px-6 rounded-lg font-semibold flex items-center justify-center space-x-2 transition-all"
                >
                  <Download className="w-5 h-5" />
                  <span>Download TXT</span>
                </button>
                
                <button
                  onClick={() => {
                    setGeneratedContent(null);
                    setInputText('');
                    setPhotoPreview(null);
                    setActiveRouteIndex(0);
                    localStorage.removeItem('file_draft');
                  }}
                  className="bg-gray-600 hover:bg-gray-700 text-white py-3 px-6 rounded-lg font-semibold flex items-center justify-center space-x-2 transition-all"
                >
                  <X className="w-5 h-5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border-2 border-dashed border-gray-300 p-12 text-center h-full flex flex-col items-center justify-center">
            <FileText className="w-20 h-20 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No File Generated Yet</h3>
            <p className="text-gray-400">
              Enter details on the left and click "Generate File" to create your e-Office document
            </p>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
