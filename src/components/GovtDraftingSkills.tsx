import React, { useState } from 'react';
import { BookOpen, ShieldCheck, FileText, Sparkles, CheckCircle2, ChevronRight, Copy, Check, ArrowRight, Layers, HelpCircle, Zap } from 'lucide-react';
import { CLERK_DESK_SKILLS, DOCUMENT_NATURE_STYLES } from '../data/govtDocumentSkills';

interface GovtDraftingSkillsProps {
  onSelectTemplate?: (deskId: string, docNatureId: string) => void;
}

export default function GovtDraftingSkills({ onSelectTemplate }: GovtDraftingSkillsProps) {
  const [activeTab, setActiveTab] = useState<'desks' | 'natures' | 'mop_rules' | 'productivity'>('desks');
  const [selectedDeskId, setSelectedDeskId] = useState<string>('establishment');
  const [selectedNatureId, setSelectedNatureId] = useState<string>('note_sheet');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedDesk = CLERK_DESK_SKILLS[selectedDeskId] || CLERK_DESK_SKILLS.establishment;
  const selectedNature = DOCUMENT_NATURE_STYLES[selectedNatureId] || DOCUMENT_NATURE_STYLES.note_sheet;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-6 md:p-8 text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 bg-blue-800/80 text-blue-200 text-xs px-3 py-1 rounded-full font-medium mb-3 border border-blue-700">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Manual of Office Procedure (MOP) & District Secretariat Standards</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Govt Office Drafting & Skills Engine</h1>
            <p className="text-blue-200 text-sm md:text-base mt-2 max-w-3xl">
              Complete procedural rules, clause structures, legal acts, and standard phraseology for all 10 district office desks. Empowering a single clerk to manage 10–20 clerks' workload with zero formatting errors.
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/15 text-center min-w-[200px]">
            <div className="text-2xl font-extrabold text-amber-300">20x Productivity</div>
            <div className="text-xs text-blue-100 mt-1">1 Clerk = 10 Desks Workload</div>
            <div className="text-[11px] text-blue-300 mt-1 font-mono">100+ Skills & Rules Integrated</div>
          </div>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-blue-800/60">
          <button
            onClick={() => setActiveTab('desks')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'desks'
                ? 'bg-white text-blue-900 shadow-md'
                : 'bg-blue-950/60 text-blue-200 hover:bg-blue-800/50 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>10 Clerk Desks Knowledge</span>
          </button>

          <button
            onClick={() => setActiveTab('natures')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'natures'
                ? 'bg-white text-blue-900 shadow-md'
                : 'bg-blue-950/60 text-blue-200 hover:bg-blue-800/50 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Document Natures & Layouts</span>
          </button>

          <button
            onClick={() => setActiveTab('mop_rules')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'mop_rules'
                ? 'bg-white text-blue-900 shadow-md'
                : 'bg-blue-950/60 text-blue-200 hover:bg-blue-800/50 hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>MOP Drafting Principles</span>
          </button>

          <button
            onClick={() => setActiveTab('productivity')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'productivity'
                ? 'bg-white text-blue-900 shadow-md'
                : 'bg-blue-950/60 text-blue-200 hover:bg-blue-800/50 hover:text-white'
            }`}
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>1-Clerk Multi-Desk Workflow</span>
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="p-6">
        {/* TAB 1: 10 CLERK DESKS */}
        {activeTab === 'desks' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Sidebar: Desk Selection List */}
            <div className="lg:col-span-4 space-y-2">
              <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 px-1">Select Clerk Desk</h2>
              {Object.values(CLERK_DESK_SKILLS).map((desk) => (
                <button
                  key={desk.id}
                  onClick={() => setSelectedDeskId(desk.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start space-x-3 ${
                    selectedDeskId === desk.id
                      ? 'border-blue-600 bg-blue-50/80 shadow-sm ring-1 ring-blue-500/20'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <span className="text-2xl mt-0.5">{desk.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-gray-900 text-sm truncate">{desk.nameHindi}</div>
                    <div className="text-xs text-gray-500 truncate mt-0.5">{desk.nameEnglish}</div>
                  </div>
                  <ChevronRight className={`w-4 h-4 mt-1 transition-transform ${selectedDeskId === desk.id ? 'text-blue-600 translate-x-0.5' : 'text-gray-400'}`} />
                </button>
              ))}
            </div>

            {/* Right Panel: Selected Desk Details */}
            <div className="lg:col-span-8 bg-gray-50/50 rounded-xl p-6 border border-gray-200 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center space-x-3">
                  <span className="text-3xl">{selectedDesk.icon}</span>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{selectedDesk.nameHindi}</h3>
                    <p className="text-xs text-gray-500 font-medium">{selectedDesk.nameEnglish}</p>
                  </div>
                </div>
                {onSelectTemplate && (
                  <button
                    onClick={() => onSelectTemplate(selectedDesk.id, 'note_sheet')}
                    className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-all shadow-sm"
                  >
                    <span>Use in Create File</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Automation Boost Banner */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-start space-x-3 text-xs text-amber-900">
                <Zap className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold">Desk Automation Capability: </span>
                  <span>{selectedDesk.automationBoost}</span>
                </div>
              </div>

              {/* Key Acts & Rules */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Governing Acts, Rules & Policies</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedDesk.keyActsAndRules.map((rule, idx) => (
                    <div key={idx} className="bg-white p-2.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-800 flex items-center space-x-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                      <span>{rule}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Core Document Types */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Core Managed Document Types</span>
                </h4>
                <div className="space-y-1.5">
                  {selectedDesk.coreDocumentTypes.map((doc, idx) => (
                    <div key={idx} className="bg-white p-2.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 flex items-center justify-between">
                      <span>{doc}</span>
                      <span className="text-[10px] text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded font-mono">Standard Format</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Specific Drafting Guidelines */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Mandatory Drafting Guidelines</span>
                </h4>
                <ul className="space-y-2">
                  {selectedDesk.draftingGuidelines.map((guide, idx) => (
                    <li key={idx} className="bg-white p-3 rounded-lg border border-gray-200 text-xs text-gray-700 leading-relaxed flex items-start space-x-2">
                      <span className="text-emerald-600 font-bold">•</span>
                      <span>{guide}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Standard Official Phraseology */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-purple-600" />
                  <span>Standard Government Phraseology (सरकारी शब्दावली)</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-purple-50/50 p-3 rounded-lg border border-purple-100">
                    <div className="text-[11px] font-bold text-purple-900 mb-2">Hindi Standard Phrases (शुद्ध हिंदी):</div>
                    <ul className="space-y-1.5 text-xs text-purple-950 font-serif leading-relaxed">
                      {selectedDesk.standardPhraseology.hindi.map((phrase, idx) => (
                        <li key={idx}>• {phrase}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-slate-100/70 p-3 rounded-lg border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-800 mb-2">English Standard Phrases:</div>
                    <ul className="space-y-1.5 text-xs text-slate-900 font-serif leading-relaxed">
                      {selectedDesk.standardPhraseology.english.map((phrase, idx) => (
                        <li key={idx}>• {phrase}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DOCUMENT NATURES & LAYOUTS */}
        {activeTab === 'natures' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Sidebar: Document Nature Selection */}
            <div className="lg:col-span-4 space-y-2">
              <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 px-1">Select Document Nature</h2>
              {Object.values(DOCUMENT_NATURE_STYLES).map((style) => (
                <button
                  key={style.id}
                  onClick={() => setSelectedNatureId(style.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                    selectedNatureId === style.id
                      ? 'border-indigo-600 bg-indigo-50/80 shadow-sm ring-1 ring-indigo-500/20'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-bold text-gray-900 text-sm">{style.nameHindi}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{style.nameEnglish}</div>
                </button>
              ))}
            </div>

            {/* Right Panel: Selected Document Nature Format */}
            <div className="lg:col-span-8 bg-gray-50/50 rounded-xl p-6 border border-gray-200 space-y-6">
              <div className="pb-4 border-b border-gray-200">
                <h3 className="text-xl font-bold text-gray-900">{selectedNature.nameHindi}</h3>
                <p className="text-xs text-gray-500 font-medium mt-0.5">{selectedNature.nameEnglish}</p>
                <p className="text-xs text-gray-700 bg-white p-3 rounded-lg border border-gray-200 mt-3 leading-relaxed">
                  <span className="font-bold text-gray-900">Purpose: </span>{selectedNature.purpose}
                </p>
              </div>

              {/* Tone & Salutation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white p-3.5 rounded-lg border border-gray-200">
                  <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Required Tone:</span>
                  <span className="text-xs font-semibold text-gray-900">{selectedNature.tone}</span>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-gray-200">
                  <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Salutation & Close:</span>
                  <span className="text-xs font-semibold text-gray-900">{selectedNature.salutationAndClose.salutation}</span>
                </div>
              </div>

              {/* Mandatory Structural Sections */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">Mandatory Structural Sequence</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedNature.mandatorySections.map((sec, idx) => (
                    <div key={idx} className="bg-white p-2.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 flex items-center space-x-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center shrink-0">{idx + 1}</span>
                      <span className="truncate">{sec}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Structure Template Code / Layout */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">Official Layout Format (Hindi)</h4>
                  <button
                    onClick={() => copyToClipboard(selectedNature.structureTemplate.hindi, 'hindi')}
                    className="flex items-center space-x-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                  >
                    {copiedKey === 'hindi' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'hindi' ? 'Copied' : 'Copy Hindi Template'}</span>
                  </button>
                </div>
                <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-[300px] border border-slate-800">
                  {selectedNature.structureTemplate.hindi}
                </pre>

                <div className="flex items-center justify-between pt-2">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">Official Layout Format (English)</h4>
                  <button
                    onClick={() => copyToClipboard(selectedNature.structureTemplate.english, 'english')}
                    className="flex items-center space-x-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                  >
                    {copiedKey === 'english' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'english' ? 'Copied' : 'Copy English Template'}</span>
                  </button>
                </div>
                <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-[300px] border border-slate-800">
                  {selectedNature.structureTemplate.english}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MOP DRAFTING PRINCIPLES */}
        {activeTab === 'mop_rules' && (
          <div className="space-y-6">
            <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-5">
              <h3 className="text-lg font-bold text-blue-900 mb-1">Manual of Office Procedure (MOP) Key Principles</h3>
              <p className="text-xs text-blue-700">Official guidelines prescribed by the Department of Administrative Reforms & Public Grievances for government document drafting.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-lg">1</div>
                <h4 className="font-bold text-gray-900 text-sm">Note-Sheet Paragraph Rules</h4>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Paragraph 1 sets the background and never receives a paragraph number. Paragraph 2 onwards are explicitly numbered (2., 3., 4.). Always leave 1.5-inch left binding margin on green note sheets.
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-lg">2</div>
                <h4 className="font-bold text-gray-900 text-sm">Precise Clause Drafting</h4>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Avoid emotional adjectives or ambiguous claims. State exact dates, treasury codes, PRAN numbers, gazette notification references, and specific rule clauses (e.g., CCS Rule 10(1) for suspensions).
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-lg">3</div>
                <h4 className="font-bold text-gray-900 text-sm">Multi-Officer Copy To (प्रतिलिपि)</h4>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Every official order must end with an endorsement memo (ज्ञापांक) distributing copies to higher authorities (for information) and subordinate officers/Headmasters (for strict compliance).
                </p>
              </div>
            </div>

            <div className="bg-slate-900 text-white rounded-xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-amber-400 uppercase tracking-wider">Government Hierarchy Movement Path (नस्ती संचरण क्रम)</h4>
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
                <div className="bg-slate-800 px-4 py-2 rounded-lg border border-slate-700">1. Dealing Clerk (संबद्ध लिपिक)</div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
                <div className="bg-slate-800 px-4 py-2 rounded-lg border border-slate-700">2. Head Clerk / Superintendent (प्रधान लिपिक)</div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
                <div className="bg-slate-800 px-4 py-2 rounded-lg border border-slate-700">3. Programme Officer / ADPO (कार्यक्रम अधिकारी)</div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
                <div className="bg-slate-800 px-4 py-2 rounded-lg border border-slate-700">4. DPO / DEO (जिला शिक्षा अधिकारी)</div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: 1-CLERK MULTI-DESK WORKFLOW */}
        {activeTab === 'productivity' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white p-6 rounded-xl space-y-2">
              <h3 className="text-xl font-bold text-emerald-300">How 1 Clerk Handles 10 to 20 Clerks' Workload</h3>
              <p className="text-xs text-emerald-100 max-w-3xl leading-relaxed">
                By integrating specialized rule modules, automated policy searches, continuous learning feedback, voice/photo AI transcription, and dual Hindi-English drafting, this system eliminates manual typing, formatting errors, and rule lookups across all 10 office desks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-2">
                <div className="font-bold text-gray-900 text-sm text-blue-600">⚡ 1. Voice & Optical Document Digitization</div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Clerks can record audio in Hindi/English or upload photos of handwritten letters. The AI transcribes the input into official secretariat note-sheets or office orders within seconds.
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-2">
                <div className="font-bold text-gray-900 text-sm text-indigo-600">🏛️ 2. Real-time Policy & Gazette Citation</div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  The system automatically searches live government acts, RTE rules, pension codes, and departmental notifications, embedding authentic citations into every generated note-sheet.
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-2">
                <div className="font-bold text-gray-900 text-sm text-emerald-600">🧠 3. Continuous Learning Feedback Engine</div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  When a superintendent or DEO requests specific phrasing or format adjustments, the AI remembers this feedback globally and enforces it across all future documents.
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-2">
                <div className="font-bold text-gray-900 text-sm text-purple-600">📄 4. A4 Printable Document Preview & Export</div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Instant visual preview of official letterheads, seal blocks, letter numbers, dates, and copy-to (प्रतिलिपि) distribution before saving or printing.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
