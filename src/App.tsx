import { useState, useEffect, useRef } from 'react';
import { 
  BookOpen, 
  ChevronLeft, 
  ChevronRight, 
  RotateCw, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Minimize2, 
  CheckCircle, 
  Circle, 
  Search, 
  BookOpenCheck, 
  Award, 
  Info, 
  Sparkles,
  RefreshCw,
  Trophy,
  Activity,
  Compass,
  GraduationCap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { modules, Module, Flashcard } from './data/modulesData';

export default function App() {
  // Navigation state
  const [activeModuleId, setActiveModuleId] = useState<number>(7);
  const [currentCardIndex, setCurrentCardIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Flashcard Filters
  const [cardFilter, setCardFilter] = useState<'all' | 'learned' | 'pending'>('all');
  
  // Interactive View Modes
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [isHorizontalMode, setIsHorizontalMode] = useState<boolean>(false);
  
  // Learned & Viewed tracker persisted in LocalStorage
  const [learnedCardIds, setLearnedCardIds] = useState<Record<number, number[]>>(() => {
    try {
      const saved = localStorage.getItem('docente_learned_cards');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [viewedCardIds, setViewedCardIds] = useState<Record<number, number[]>>(() => {
    try {
      const saved = localStorage.getItem('docente_viewed_cards');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Audio / Speech Synthesis state
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [speechVolume, setSpeechVolume] = useState<number>(0.9);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Initialize Speech Synthesis
  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      synthRef.current = window.speechSynthesis;
    }
    return () => {
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, []);

  // Sync state changes with localStorage
  useEffect(() => {
    localStorage.setItem('docente_learned_cards', JSON.stringify(learnedCardIds));
  }, [learnedCardIds]);

  useEffect(() => {
    localStorage.setItem('docente_viewed_cards', JSON.stringify(viewedCardIds));
  }, [viewedCardIds]);

  // Reset card index when active module changes
  useEffect(() => {
    setCurrentCardIndex(0);
    setIsFlipped(false);
    setSearchQuery('');
    // Cancel voice when switching modules
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsSpeaking(false);
    }
  }, [activeModuleId]);

  // Handle auto-marking a card as "viewed"
  const currentModule = modules.find(m => m.id === activeModuleId) || modules[0];
  const filteredCards = currentModule.cards.filter(card => {
    // Apply search query
    const matchesSearch = 
      card.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.answer.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (!matchesSearch) return false;

    // Apply filters
    const moduleLearned = learnedCardIds[activeModuleId] || [];
    const isLearned = moduleLearned.includes(card.id);

    if (cardFilter === 'learned') return isLearned;
    if (cardFilter === 'pending') return !isLearned;
    return true;
  });

  // Keep index in safe range when filtered list changes
  useEffect(() => {
    if (currentCardIndex >= filteredCards.length && filteredCards.length > 0) {
      setCurrentCardIndex(filteredCards.length - 1);
    }
  }, [filteredCards.length, currentCardIndex]);

  const currentCard = filteredCards[currentCardIndex];

  // Track viewed state for the current active card
  useEffect(() => {
    if (currentCard) {
      const currentModuleViewed = viewedCardIds[activeModuleId] || [];
      if (!currentModuleViewed.includes(currentCard.id)) {
        setViewedCardIds(prev => ({
          ...prev,
          [activeModuleId]: [...currentModuleViewed, currentCard.id]
        }));
      }
    }
  }, [currentCardIndex, activeModuleId, currentCard]);

  // Text To Speech logic
  const speakText = (text: string) => {
    if (!synthRef.current) return;
    
    synthRef.current.cancel(); // Stop current speech
    
    if (isSpeaking) {
      setIsSpeaking(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'es-ES';
    utterance.volume = speechVolume;
    utteranceRef.current = utterance;

    utterance.onend = () => {
      setIsSpeaking(false);
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
    };

    setIsSpeaking(true);
    synthRef.current.speak(utterance);
  };

  const handleSpeakCurrent = () => {
    if (!currentCard) return;
    const textToSpeak = isFlipped 
      ? `Respuesta: ${currentCard.answer}` 
      : `Pregunta: ${currentCard.question}`;
    speakText(textToSpeak);
  };

  // Toggle Learned status
  const toggleLearned = (cardId: number) => {
    const currentModuleLearned = learnedCardIds[activeModuleId] || [];
    let updated: number[];
    if (currentModuleLearned.includes(cardId)) {
      updated = currentModuleLearned.filter(id => id !== cardId);
    } else {
      updated = [...currentModuleLearned, cardId];
    }
    setLearnedCardIds(prev => ({
      ...prev,
      [activeModuleId]: updated
    }));
  };

  // Reset Progress helper
  const resetModuleProgress = () => {
    if (window.confirm(`¿Estás seguro de que deseas reiniciar tu progreso del Módulo ${activeModuleId}?`)) {
      setLearnedCardIds(prev => ({ ...prev, [activeModuleId]: [] }));
      setViewedCardIds(prev => ({ ...prev, [activeModuleId]: [] }));
      setCurrentCardIndex(0);
      setIsFlipped(false);
    }
  };

  const resetAllProgress = () => {
    if (window.confirm('¿Estás seguro de que deseas reiniciar el progreso de TODOS los módulos? Esta acción es irreversible.')) {
      setLearnedCardIds({});
      setViewedCardIds({});
      setCurrentCardIndex(0);
      setIsFlipped(false);
    }
  };

  // Progress metrics calculation
  const getModuleProgress = (mId: number) => {
    const mod = modules.find(m => m.id === mId);
    if (!mod) return { percent: 0, learnedCount: 0, total: 0, viewedPercent: 0, viewedCount: 0 };
    const total = mod.cards.length;
    const learnedCount = (learnedCardIds[mId] || []).length;
    const viewedCount = (viewedCardIds[mId] || []).length;
    const percent = Math.round((learnedCount / total) * 100) || 0;
    const viewedPercent = Math.round((viewedCount / total) * 100) || 0;
    return { percent, learnedCount, total, viewedPercent, viewedCount };
  };

  // Global metrics
  const totalCardsCount = modules.reduce((sum, m) => sum + m.cards.length, 0);
  const totalLearnedCount = Object.keys(learnedCardIds).reduce((sum, key) => sum + (learnedCardIds[Number(key)] || []).length, 0);
  const totalViewedCount = Object.keys(viewedCardIds).reduce((sum, key) => sum + (viewedCardIds[Number(key)] || []).length, 0);
  const globalLearnedPercent = Math.round((totalLearnedCount / totalCardsCount) * 100) || 0;
  const globalViewedPercent = Math.round((totalViewedCount / totalCardsCount) * 100) || 0;

  // Active module stats
  const activeStats = getModuleProgress(activeModuleId);

  // Logo failure state
  const [logoError, setLogoError] = useState<boolean>(false);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-blue-600 selection:text-white flex flex-col">
      {/* HEADER with Elegant Deep Blue & Gold Gradations */}
      <header className="relative bg-gradient-to-r from-[#0a2540] via-[#0f345a] to-[#1976d2] border-b border-blue-900/40 shadow-xl overflow-hidden py-5 px-4 md:px-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-500/10 via-transparent to-transparent pointer-events-none" />
        
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
          
          {/* Logo & Slogan area */}
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 md:h-20 md:w-20 rounded-full flex items-center justify-center overflow-hidden shrink-0 shadow-lg shadow-black/40">
              {!logoError ? (
                <img 
                  src="/LOGO 1.png" 
                  alt="GUIA DOCENTE" 
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-contain rounded-full bg-white"
                />
              ) : (
                /* Fallback SVG identical to LOGO 1.png */
                <svg className="w-full h-full" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* White circular background */}
                  <circle cx="50" cy="50" r="48" fill="#ffffff" />
                  {/* Outer blue ring */}
                  <circle cx="50" cy="50" r="41" stroke="#2d5680" strokeWidth="6" />
                  {/* Central spine and arrow shaft */}
                  <line x1="50" y1="86" x2="50" y2="28" stroke="#2d5680" strokeWidth="6.5" strokeLinecap="round" />
                  {/* Left book page */}
                  <path d="M 50,86 Q 34,75 19,68 L 19,32 Q 34,39 50,50" stroke="#2d5680" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  {/* Right book page */}
                  <path d="M 50,86 Q 66,75 81,68 L 81,32 Q 66,39 50,50" stroke="#2d5680" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  {/* Arrow Head */}
                  <polygon points="50,10 69,38 50,28 31,38" fill="#2d5680" stroke="#2d5680" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-amber-500 text-slate-950 text-[10px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded shadow-sm">
                  Oficial 2026
                </span>
                <span className="text-xs text-blue-200/80 font-medium">Bolivia</span>
              </div>
              <h1 className="text-xl md:text-3xl font-display font-bold text-white tracking-tight mt-1.5 leading-tight">
                GUIA DOCENTE
              </h1>
              <p className="text-xs md:text-sm text-blue-100/80 font-medium tracking-wide mt-1">
                banco de preguntas textos pedagógicos 2026
              </p>
            </div>
          </div>

          {/* Quick study metrics badge */}
          <div className="bg-slate-900/60 backdrop-blur border border-blue-500/20 rounded-xl p-4 md:p-5 min-w-[240px] shadow-2xl relative">
            <div className="absolute top-2 right-2 text-amber-400">
              <Trophy className="w-4 h-4 animate-bounce" />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-mono">
              <span>Avance General de Estudio</span>
              <span className="font-bold text-amber-400">{globalLearnedPercent}%</span>
            </div>
            
            {/* Elegant glowing progress bar with amber and gold flash */}
            <div className="w-full bg-slate-950 h-3 rounded-full overflow-hidden border border-slate-800 p-0.5 relative">
              <div 
                className="bg-gradient-to-r from-amber-500 to-amber-300 h-full rounded-full transition-all duration-500 relative"
                style={{ width: `${globalLearnedPercent}%` }}
              >
                <div className="absolute inset-0 bg-white/25 animate-pulse" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-3 text-center border-t border-slate-800/60 pt-2.5">
              <div>
                <span className="block text-[10px] text-slate-400 uppercase tracking-wider">Aprendidas</span>
                <span className="text-sm font-bold text-white font-mono">{totalLearnedCount} <span className="text-xs text-slate-500">/ {totalCardsCount}</span></span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase tracking-wider">Revisadas</span>
                <span className="text-sm font-bold text-white font-mono">{totalViewedCount} <span className="text-xs text-slate-500">/ {totalCardsCount}</span></span>
              </div>
            </div>
          </div>

        </div>
      </header>

      {/* HORIZONTAL MODULE NAVIGATION TABS */}
      <section className="bg-slate-900 border-b border-slate-800 sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-3 overflow-x-auto scrollbar-none flex gap-2 md:gap-3">
          {modules.map((m) => {
            const progress = getModuleProgress(m.id);
            const isActive = activeModuleId === m.id;
            
            return (
              <button
                key={m.id}
                onClick={() => {
                  setActiveModuleId(m.id);
                  setCardFilter('all');
                }}
                className={`px-4 py-2.5 rounded-xl text-left shrink-0 transition-all duration-200 border relative overflow-hidden flex flex-col justify-between group min-w-[210px] ${
                  isActive
                    ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5 w-full">
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                    isActive ? 'bg-blue-500 text-white' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {m.title}
                  </span>
                  <span className={`text-xs font-mono font-bold ${
                    isActive ? 'text-amber-300' : 'text-blue-400'
                  }`}>
                    {progress.percent}%
                  </span>
                </div>
                
                <h3 className="text-xs font-bold leading-tight line-clamp-1 group-hover:text-white transition-colors">
                  {m.subtitle}
                </h3>

                {/* Micro progress line inside tab */}
                <div className="w-full bg-slate-950/60 h-1.5 rounded-full overflow-hidden mt-2 border border-slate-900/40">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      isActive ? 'bg-amber-400' : 'bg-blue-500'
                    }`}
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* CORE WORKSPACE / CONTENT CONTAINER */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: Main flashcard interface (8/12 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          
          {/* Active Module Header Panel */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/80 rounded-2xl p-5 shadow-xl relative overflow-hidden">
            <div className="absolute -right-16 -bottom-16 w-48 h-48 bg-blue-600/5 blur-3xl rounded-full" />
            
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block mb-1">
                  Módulo de Aprendizaje Activo {activeModuleId}
                </span>
                <h2 className="text-xl md:text-2xl font-display font-bold text-white tracking-tight">
                  {currentModule.subtitle}
                </h2>
                <p className="text-xs md:text-sm text-slate-400 mt-1 max-w-2xl">
                  {currentModule.description}
                </p>
              </div>

              {/* Progress state */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block uppercase font-bold">Progreso Módulo</span>
                  <span className="text-lg font-bold text-white font-mono">
                    {activeStats.learnedCount}
                    <span className="text-xs text-slate-500 font-normal"> / {activeStats.total}</span>
                  </span>
                </div>
                <div className="relative h-12 w-12 flex items-center justify-center bg-slate-900/80 rounded-lg border border-blue-500/10">
                  <span className="text-xs font-bold text-amber-400 font-mono">{activeStats.percent}%</span>
                </div>
              </div>
            </div>

            {/* Quick Filters & Search Toolbar */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-800/60">
              <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
                <button
                  onClick={() => setCardFilter('all')}
                  className={`flex-1 text-center py-1.5 px-3 rounded-lg text-xs font-medium transition-all ${
                    cardFilter === 'all' 
                      ? 'bg-blue-600 text-white font-bold' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Todas ({filteredCards.length})
                </button>
                <button
                  onClick={() => setCardFilter('learned')}
                  className={`flex-1 text-center py-1.5 px-3 rounded-lg text-xs font-medium transition-all ${
                    cardFilter === 'learned' 
                      ? 'bg-emerald-600/80 text-white font-bold' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Aprendidas
                </button>
                <button
                  onClick={() => setCardFilter('pending')}
                  className={`flex-1 text-center py-1.5 px-3 rounded-lg text-xs font-medium transition-all ${
                    cardFilter === 'pending' 
                      ? 'bg-amber-600/80 text-white font-bold' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Por Estudiar
                </button>
              </div>

              {/* Dynamic Live Search input */}
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Buscar en preguntas..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentCardIndex(0);
                  }}
                  className="w-full bg-slate-950 hover:bg-slate-900/60 focus:bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
                />
                {searchQuery && (
                  <button 
                    onClick={() => { setSearchQuery(''); setCurrentCardIndex(0); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-300"
                  >
                    Borrar
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ACTIVE WORKSPACE CONTROLS */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap gap-2 items-center justify-between shadow-lg">
            
            {/* Audio Synthesis & TTS Info */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleSpeakCurrent}
                disabled={!currentCard}
                className={`p-2.5 rounded-xl transition-all ${
                  isSpeaking 
                    ? 'bg-red-600 text-white animate-pulse' 
                    : 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-md shadow-amber-500/10'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                title="Lectura por Voz (Sintetizador)"
              >
                {isSpeaking ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase leading-none">LECTURA POR VOZ</span>
                <span className="text-xs text-slate-300">
                  {isSpeaking ? "Reproduciendo audio..." : "Haz clic para escuchar la tarjeta"}
                </span>
              </div>
            </div>

            {/* Accessibility: Full Screen / Horizontal Mode */}
            <div className="flex gap-2">
              <button
                onClick={() => setIsHorizontalMode(!isHorizontalMode)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                  isHorizontalMode 
                    ? 'bg-blue-600/20 border-blue-500 text-blue-300' 
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
                title="Alternar vista horizontal para celulares"
              >
                <Compass className="w-4 h-4" />
                <span className="hidden sm:inline">Modo Horizontal</span>
              </button>

              <button
                onClick={() => setIsFullScreen(!isFullScreen)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                  isFullScreen 
                    ? 'bg-blue-600 text-white border-blue-500' 
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                <span>{isFullScreen ? "Pantalla Normal" : "Pantalla Completa"}</span>
              </button>
            </div>
          </div>

          {/* MAIN FLASHCARD WORKSPACE */}
          <div className={`relative ${isFullScreen ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col justify-center p-6' : ''}`}>
            
            {isFullScreen && (
              <div className="absolute top-4 right-4 flex items-center gap-3">
                <span className="text-xs text-slate-400 font-bold bg-slate-900 border border-slate-800 px-3 py-1 rounded-full">
                  Módulo {activeModuleId} • Tarjeta {currentCardIndex + 1} de {filteredCards.length}
                </span>
                <button
                  onClick={() => setIsFullScreen(false)}
                  className="bg-red-600 hover:bg-red-500 text-white p-2 rounded-full shadow"
                >
                  <Minimize2 className="w-5 h-5" />
                </button>
              </div>
            )}

            {filteredCards.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center shadow-lg min-h-[300px] flex flex-col items-center justify-center">
                <div className="bg-slate-950 border border-slate-800 p-4 rounded-full text-slate-500 mb-4">
                  <Search className="w-10 h-10" />
                </div>
                <h3 className="text-lg font-bold text-white">No se encontraron tarjetas</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Prueba cambiando tus filtros o buscando con otros términos para repasar esta lección.
                </p>
                <button
                  onClick={() => { setSearchQuery(''); setCardFilter('all'); }}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2 rounded-xl mt-5 transition-all"
                >
                  Restaurar Filtros
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                
                {/* 3D Rotatable Flashcard Container */}
                <div 
                  className={`perspective-1000 cursor-pointer w-full select-none transition-all duration-300 ${
                    isHorizontalMode ? 'aspect-[21/9] min-h-[200px]' : 'aspect-[16/10] min-h-[280px] md:min-h-[340px]'
                  }`}
                  onClick={() => setIsFlipped(!isFlipped)}
                >
                  <div className={`relative w-full h-full duration-500 transform-style-3d transition-transform ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}>
                    
                    {/* FRONT SIDE (Question Card) */}
                    <div className="absolute inset-0 w-full h-full rounded-3xl bg-gradient-to-br from-[#0c223c] to-[#030c16] border-2 border-blue-500/40 p-6 md:p-8 flex flex-col justify-between shadow-2xl backface-hidden">
                      
                      <div className="flex items-center justify-between border-b border-blue-900/30 pb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
                          <span className="text-[10px] md:text-xs font-mono uppercase tracking-widest text-blue-400 font-bold">
                            PREGUNTA PEDAGÓGICA
                          </span>
                        </div>
                        <span className="text-xs md:text-sm font-mono text-slate-500 font-bold">
                          {currentCardIndex + 1} de {filteredCards.length}
                        </span>
                      </div>

                      <div className="flex-grow flex items-center justify-center py-4">
                        <p className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-display font-bold text-center text-white leading-relaxed max-w-3xl">
                          {currentCard?.question}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-blue-900/30 pt-3 text-slate-500 text-[10px] md:text-xs">
                        <span className="flex items-center gap-1 text-slate-400">
                          <RotateCw className="w-3.5 h-3.5 animate-spin" /> Haz clic para revelar respuesta
                        </span>
                        
                        {/* Learned switch */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleLearned(currentCard.id);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950/60 rounded-xl border border-slate-800 text-slate-300 hover:text-white hover:border-slate-600 transition-all"
                        >
                          {(learnedCardIds[activeModuleId] || []).includes(currentCard.id) ? (
                            <>
                              <CheckCircle className="w-4 h-4 text-emerald-400" />
                              <span className="text-emerald-400 font-bold">Aprendida</span>
                            </>
                          ) : (
                            <>
                              <Circle className="w-4 h-4" />
                              <span>Marcar como aprendida</span>
                            </>
                          )}
                        </button>
                      </div>

                    </div>

                    {/* BACK SIDE (Answer Card) */}
                    <div className="absolute inset-0 w-full h-full rounded-3xl bg-gradient-to-br from-[#0c1825] to-[#04080e] border-2 border-amber-500/40 p-6 md:p-8 flex flex-col justify-between shadow-2xl backface-hidden rotate-y-180">
                      
                      <div className="flex items-center justify-between border-b border-amber-950/40 pb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                          <span className="text-[10px] md:text-xs font-mono uppercase tracking-widest text-amber-400 font-bold">
                            RESPUESTA Y FUNDAMENTO
                          </span>
                        </div>
                        <span className="text-xs md:text-sm font-mono text-slate-500 font-bold">
                          {currentCardIndex + 1} de {filteredCards.length}
                        </span>
                      </div>

                      <div className="flex-grow flex items-center justify-center py-4 overflow-y-auto scrollbar-thin">
                        <p className="text-xs md:text-sm lg:text-base font-sans text-slate-200 text-justify leading-relaxed max-w-3xl border-l-4 border-amber-500/50 pl-4">
                          {currentCard?.answer}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-amber-950/40 pt-3 text-slate-500 text-[10px] md:text-xs">
                        <span className="flex items-center gap-1 text-slate-400">
                          <RotateCw className="w-3.5 h-3.5" /> Haz clic para volver a la pregunta
                        </span>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleLearned(currentCard.id);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950/60 rounded-xl border border-slate-800 text-slate-300 hover:text-white hover:border-slate-600 transition-all"
                        >
                          {(learnedCardIds[activeModuleId] || []).includes(currentCard.id) ? (
                            <>
                              <CheckCircle className="w-4 h-4 text-emerald-400" />
                              <span className="text-emerald-400 font-bold">Aprendida</span>
                            </>
                          ) : (
                            <>
                              <Circle className="w-4 h-4" />
                              <span>Marcar como aprendida</span>
                            </>
                          )}
                        </button>
                      </div>

                    </div>

                  </div>
                </div>

                {/* CARD NAVIGATION & PROGRESS DOTS */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4 shadow">
                  
                  <button
                    onClick={() => {
                      setIsFlipped(false);
                      setCurrentCardIndex(prev => (prev > 0 ? prev - 1 : filteredCards.length - 1));
                    }}
                    className="p-3 bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white rounded-xl transition-all"
                    title="Anterior"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <div className="text-center font-mono text-xs text-slate-400">
                    Pregunta <span className="text-white font-bold">{currentCardIndex + 1}</span> de <span className="text-slate-200">{filteredCards.length}</span>
                  </div>

                  <button
                    onClick={() => {
                      setIsFlipped(false);
                      setCurrentCardIndex(prev => (prev < filteredCards.length - 1 ? prev + 1 : 0));
                    }}
                    className="p-3 bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white rounded-xl transition-all"
                    title="Siguiente"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>

                </div>

              </div>
            )}

          </div>

          {/* Quick study tips / info */}
          <div className="bg-blue-950/20 border border-blue-900/30 rounded-2xl p-4 flex gap-3 text-slate-300">
            <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <span className="font-bold text-blue-300 block mb-0.5">Consejo de Capacitación Docente:</span>
              El uso de flashcards aprovecha la recordación activa y la repetición espaciada. Intenta responder de memoria antes de rotar la tarjeta para consolidar el conocimiento y prepararte de la mejor forma para las evaluaciones del 2026.
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Bento-styled Statistics & Study Overview (4/12 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          
          {/* GENERAL PROGRESS SUMMARY CARD */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800/80 rounded-2xl p-5 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3 text-slate-800/40">
              <Award className="w-16 h-16" />
            </div>

            <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Resumen General de Avance
            </h3>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-slate-950 border border-slate-800/60 rounded-xl p-3 text-center">
                <span className="text-[10px] text-slate-400 block uppercase">Estudio Completo</span>
                <span className="text-xl font-bold text-white font-mono">{globalLearnedPercent}%</span>
              </div>
              <div className="bg-slate-950 border border-slate-800/60 rounded-xl p-3 text-center">
                <span className="text-[10px] text-slate-400 block uppercase">Porcentaje Visto</span>
                <span className="text-xl font-bold text-white font-mono">{globalViewedPercent}%</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Tarjetas Memorizadas</span>
                  <span className="font-bold text-white font-mono">{totalLearnedCount} <span className="text-slate-500">/ {totalCardsCount}</span></span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-emerald-500 h-full rounded-full"
                    style={{ width: `${globalLearnedPercent}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Tarjetas Visualizadas</span>
                  <span className="font-bold text-white font-mono">{totalViewedCount} <span className="text-slate-500">/ {totalCardsCount}</span></span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-blue-500 h-full rounded-full"
                    style={{ width: `${globalViewedPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-5 pt-4 border-t border-slate-800/60">
              <button
                onClick={resetAllProgress}
                className="flex-grow py-2 bg-red-950/20 hover:bg-red-950/40 border border-red-900/30 text-red-400 hover:text-red-300 font-bold text-xs rounded-xl transition-all"
              >
                Reiniciar Avance Global
              </button>
            </div>
          </div>

          {/* PER-MODULE ADVANCEMENT PROGRESS BAR LOG */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Activity className="w-4.5 h-4.5 text-blue-400" /> Resumen de Avance por Módulo
            </h3>

            <div className="space-y-4">
              {modules.map((m) => {
                const stats = getModuleProgress(m.id);
                const isActive = m.id === activeModuleId;
                
                return (
                  <div 
                    key={m.id}
                    onClick={() => setActiveModuleId(m.id)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      isActive 
                        ? 'bg-blue-950/30 border-blue-500/40 shadow-inner' 
                        : 'bg-slate-950/40 border-slate-800/40 hover:border-slate-700 hover:bg-slate-950/80'
                    }`}
                  >
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className="font-bold text-slate-200 line-clamp-1">
                        {m.title}. {m.subtitle}
                      </span>
                      <span className="font-bold text-amber-400 font-mono shrink-0 ml-2">{stats.percent}%</span>
                    </div>

                    <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800/50">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          isActive ? 'bg-amber-400' : 'bg-blue-600'
                        }`}
                        style={{ width: `${stats.percent}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[10px] text-slate-400 mt-2 font-mono">
                      <span>{stats.learnedCount} de {stats.total} aprendidas</span>
                      <span>{stats.viewedCount} vistas</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-800/60 flex gap-2">
              <button
                onClick={resetModuleProgress}
                className="w-full py-2 bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-400 hover:text-white text-xs font-semibold rounded-xl transition-all"
              >
                Reiniciar Módulo Activo
              </button>
            </div>
          </div>

          {/* ACADEMIC MEMORY ACCREDITATION CARD */}
          <div className="bg-gradient-to-r from-amber-500/10 to-yellow-500/10 border border-amber-500/30 rounded-2xl p-5 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3 text-amber-500/10">
              <GraduationCap className="w-16 h-16" />
            </div>

            <h3 className="text-sm font-bold text-amber-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Trophy className="w-4.5 h-4.5" /> Logros Académicos
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              Cada módulo completado representa un paso más hacia tu preparación docente oficial. Domina todos los textos para desbloquear tu maestría pedagógica.
            </p>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs">
                <CheckCircle className={`w-4.5 h-4.5 ${totalLearnedCount >= 50 ? 'text-amber-400' : 'text-slate-600'}`} />
                <span className={totalLearnedCount >= 50 ? 'text-amber-200 font-semibold' : 'text-slate-400'}>
                  Iniciado (50+ tarjetas memorizadas)
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <CheckCircle className={`w-4.5 h-4.5 ${totalLearnedCount >= 150 ? 'text-amber-400' : 'text-slate-600'}`} />
                <span className={totalLearnedCount >= 150 ? 'text-amber-200 font-semibold' : 'text-slate-400'}>
                  Constancia (150+ tarjetas memorizadas)
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <CheckCircle className={`w-4.5 h-4.5 ${totalLearnedCount >= 350 ? 'text-amber-400' : 'text-slate-600'}`} />
                <span className={totalLearnedCount >= 350 ? 'text-amber-200 font-semibold' : 'text-slate-400'}>
                  Experto (350+ tarjetas memorizadas)
                </span>
              </div>
            </div>
          </div>

        </div>

      </main>

      {/* FOOTER */}
      <footer className="bg-slate-950 border-t border-slate-900 py-6 px-4 text-center text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 Banco d preguntas textos pedagógicos 2026. Todos los derechos reservados.</p>
          <div className="flex gap-4">
            <span className="text-slate-400">Capacitación Docente Continua</span>
            <span>•</span>
            <span className="text-slate-400">Oficial</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
