import { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon } from 'lucide-react';
import Sidebar from './components/Sidebar';
import FileUpload from './components/FileUpload';
import FileListPanel from './components/FileListPanel';
import DocumentPreview from './components/DocumentPreview';
import MetadataPanel from './components/MetadataPanel';
import XMLViewer from './components/XMLViewer';
import SearchResults from './components/SearchResults';
import type { DecodedData } from './services/uyapDecoder';
import type { UYAPFile } from './services/fileStore';
import { generateId, searchFiles } from './services/fileStore';

function App() {
  const [activeTab, setActiveTab] = useState('upload');
  const [files, setFiles] = useState<UYAPFile[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('uyap-theme') as 'dark' | 'light') || 'dark';
  });

  // Theme uygula
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('uyap-theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // DEV TEST
  useEffect(() => {
    async function test() {
        console.log("=== DEV TEST START ===");
        try {
            const res = await fetch('/file1.udf');
            const buf = await res.arrayBuffer();
            const { decodeUYAPFile } = await import('./services/uyapDecoder');
            const decoded = await decodeUYAPFile(buf);
            console.log("SUCCESS Decode file1.udf");
            console.log("Global Meta:", decoded.metadata_global);
        } catch(e) {
            console.error("FAIL Decode file1.udf", e);
        }
        try {
            const res = await fetch('/file2.udf');
            const buf = await res.arrayBuffer();
            const { decodeUYAPFile } = await import('./services/uyapDecoder');
            const decoded = await decodeUYAPFile(buf);
            console.log("SUCCESS Decode file2.udf");
            console.log("Global Meta:", decoded.metadata_global);
        } catch(e) {
            console.error("FAIL Decode file2.udf", e);
        }
    }
    test();
  }, []);

  // Seçili dosya
  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) || null,
    [files, selectedFileId]
  );

  // Arama sonuçları
  const searchResults = useMemo(
    () => searchFiles(files, searchQuery),
    [files, searchQuery]
  );



  // FileListPanel'den birden fazla dosya geldiğinde
  const handleAddFiles = useCallback((newFiles: UYAPFile[]) => {
    setFiles((prev) => [...prev, ...newFiles]);
    if (newFiles.length > 0) {
      setSelectedFileId(newFiles[0].id);
      if (files.length === 0) {
        setTimeout(() => setActiveTab('preview'), 400);
      }
    }
  }, [files.length]);

  // FileUpload'dan çoğul (veya tekli) dosya geldiğinde
  const handleFilesDecoded = useCallback((results: { data: DecodedData, fileName: string }[]) => {
    const newFiles: UYAPFile[] = results.map(r => ({
      id: generateId(),
      fileName: r.fileName,
      decodedData: r.data,
      loadedAt: new Date(),
    }));
    handleAddFiles(newFiles);
  }, [handleAddFiles]);

  // Dosya silme
  const handleRemoveFile = useCallback((id: string) => {
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (selectedFileId === id) {
        setSelectedFileId(next.length > 0 ? next[0].id : null);
        if (next.length === 0) setActiveTab('upload');
      }
      return next;
    });
  }, [selectedFileId]);

  // Dosya seçme
  const handleSelectFile = useCallback((id: string) => {
    setSelectedFileId(id);
    if (activeTab === 'search' || activeTab === 'upload') {
      setActiveTab('preview');
    }
  }, [activeTab]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
  };

  const hasData = files.length > 0 && selectedFile !== null;
  const isDark = theme === 'dark';

  return (
    <>
      {/* Ambient Light Effects (only in dark mode) */}
      {isDark && (
        <>
          <div
            className="fixed top-0 left-0 w-[40vw] h-[40vw] pointer-events-none z-0 opacity-50"
            style={{
              background: 'radial-gradient(circle at 40px 40px, rgba(147, 51, 234, 0.15) 0%, rgba(147, 51, 234, 0.03) 30%, transparent 70%)',
              filter: 'blur(40px)',
            }}
          />
          <div
            className="fixed top-[-9%] left-[-10%] w-[120%] h-[120%] pointer-events-none z-0 opacity-30 mix-blend-screen"
            style={{
              background: 'conic-gradient(from 120deg at 0% 0%, transparent 0deg, rgba(75, 29, 82, 0.8) 20deg, rgba(0, 0, 0, 1) 45deg, transparent 60deg)',
              transform: 'rotate(-15deg)',
              transformOrigin: '0% 0%',
            }}
          />
          <div
            className="fixed top-20 left-[80px] w-[1px] h-full pointer-events-none z-0 opacity-40"
            style={{
              background: 'linear-gradient(to bottom, transparent, rgba(147, 51, 234, 0.6), transparent)',
              boxShadow: '0 0 15px rgba(147, 51, 234, 0.3)',
            }}
          />
        </>
      )}

      {/* Main Layout */}
      <div
        className="h-screen flex overflow-hidden relative z-10 transition-colors duration-300"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse at 50% 0%, rgba(147,51,234,0.04) 0%, transparent 60%), #080808'
            : 'var(--bg-primary)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          hasData={hasData}
        />

        {/* File List Panel — her zaman görünür (dosya varsa) */}
        {files.length > 0 && activeTab !== 'upload' && (
          <FileListPanel
            files={files}
            selectedFileId={selectedFileId}
            onSelectFile={handleSelectFile}
            onAddFiles={handleAddFiles}
            onRemoveFile={handleRemoveFile}
            searchQuery={activeTab === 'search' ? searchQuery : ''}
            onSearchChange={setSearchQuery}
          />
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          {/* Header */}
          <header
            className="h-16 flex items-center px-8 justify-between backdrop-blur-sm sticky top-0 z-40 transition-colors duration-300"
            style={{ borderBottom: '1px solid var(--border-subtle)' }}
          >
            <div className="flex items-center gap-4">
              <h2 className="font-extrabold text-lg flex items-center gap-2 uppercase tracking-[0.1em]">
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: isDark
                      ? 'linear-gradient(to bottom, #ffffff, #a1a1aa, #71717a)'
                      : 'linear-gradient(to bottom, #18181b, #3f3f46, #71717a)',
                  }}
                >
                  UYAP DÖKÜMAN
                </span>
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: isDark
                      ? 'linear-gradient(to bottom, #e4e4e7, #a1a1aa, #52525b)'
                      : 'linear-gradient(to bottom, #27272a, #52525b, #71717a)',
                  }}
                >
                  ANALİZ
                </span>
              </h2>
              <div className="h-5 w-px" style={{ background: 'var(--border-primary)' }} />
              <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-dim)' }}>
                UYAP Arşiv
              </span>
            </div>

            <div className="flex items-center gap-4">
              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 hover:scale-105"
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-primary)',
                  color: 'var(--text-muted)',
                }}
                title={isDark ? 'Aydınlık tema' : 'Koyu tema'}
              >
                {isDark ? <Sun size={14} /> : <Moon size={14} />}
              </button>

              {selectedFile && (
                <div
                  className="flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-bold tracking-wider"
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-primary)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div className="w-2 h-2 rounded-full bg-uyap-mint animate-pulse shadow-[0_0_8px_#18E589]" />
                  {selectedFile.fileName}
                </div>
              )}
              {files.length > 0 && (
                <div
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider"
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-primary)',
                    color: 'var(--text-dim)',
                  }}
                >
                  📁 {files.length} dosya
                </div>
              )}
              {hasData && (
                <div className="hidden md:flex items-center gap-1">
                  {['preview', 'metadata', 'xml'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`u-tab text-[10px] font-medium px-3 py-2 ${activeTab === tab ? 'active' : ''}`}
                    >
                      {tab === 'preview' ? '📄 Döküman' : tab === 'metadata' ? '🔍 Metadata' : '🛠️ XML'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </header>

          {/* Status Bar (when file selected) */}
          {selectedFile && activeTab !== 'upload' && activeTab !== 'search' && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              className="overflow-hidden"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div
                className="p-3 px-8 flex items-center gap-6"
                style={{ background: isDark ? 'rgba(24, 229, 137, 0.03)' : 'rgba(24, 229, 137, 0.06)' }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-uyap-mint shadow-[0_0_10px_#18E589]" />
                  <span className="text-[11px] uppercase tracking-[0.15em] text-uyap-mint font-bold opacity-80">
                    Durum
                  </span>
                  <span className="text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    Çözümlendi ✓
                  </span>
                </div>
                <div className="h-3 w-px" style={{ background: 'var(--border-primary)' }} />
                <span className="text-[11px]" style={{ color: 'var(--text-dim)' }}>
                  {Object.keys(selectedFile.decodedData.metadata_global).length} değişken
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-dim)' }}>
                  {Object.keys(selectedFile.decodedData.metadata_tables).length} tablo
                </span>
                <div
                  className="h-2 flex-1 rounded-full overflow-hidden"
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: '100%' }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full bg-gradient-to-r from-uyap-mint/60 to-uyap-mint shadow-[0_0_15px_#18E589]"
                  />
                </div>
                <span className="text-xl font-black tabular-nums" style={{ color: 'var(--text-secondary)' }}>100%</span>
              </div>
            </motion.div>
          )}

          {/* Content Area */}
          <div className="flex-1 overflow-hidden">
            <AnimatePresence mode="wait">
              {activeTab === 'upload' && (
                <motion.div
                  key="upload"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="h-full"
                >
                  <FileUpload onFilesDecoded={handleFilesDecoded} />
                </motion.div>
              )}
              {activeTab === 'preview' && selectedFile && (
                <motion.div
                  key={`preview-${selectedFile.id}`}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="h-full flex flex-col overflow-hidden"
                >
                  <DocumentPreview htmlContent={selectedFile.decodedData.html_rendered} />
                </motion.div>
              )}
              {activeTab === 'metadata' && selectedFile && (
                <motion.div
                  key={`metadata-${selectedFile.id}`}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="h-full flex-1 overflow-hidden"
                >
                  <MetadataPanel
                    globalMeta={selectedFile.decodedData.metadata_global}
                    tablesMeta={selectedFile.decodedData.metadata_tables}
                  />
                </motion.div>
              )}
              {activeTab === 'xml' && selectedFile && (
                <motion.div
                  key={`xml-${selectedFile.id}`}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="h-full flex-1 overflow-hidden"
                >
                  <XMLViewer xmlContent={selectedFile.decodedData.raw_xml} />
                </motion.div>
              )}
              {activeTab === 'search' && (
                <motion.div
                  key="search"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="h-full"
                >
                  <SearchResults
                    results={searchResults}
                    query={searchQuery}
                    onSelectFile={handleSelectFile}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <footer
            className="h-12 flex items-center px-8 justify-between mt-auto z-50 transition-colors duration-300"
            style={{
              borderTop: '1px solid var(--border-subtle)',
              background: 'var(--bg-primary)',
            }}
          >
            <div className="flex items-center gap-4">
              <div className="font-extrabold text-md flex items-center gap-2 uppercase tracking-[0.1em]">
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: isDark
                      ? 'linear-gradient(to bottom, #ffffff, #a1a1aa, #71717a)'
                      : 'linear-gradient(to bottom, #18181b, #3f3f46, #71717a)',
                  }}
                >
                  UYAP DÖKÜMAN
                </span>
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: isDark
                      ? 'linear-gradient(to bottom, #e4e4e7, #a1a1aa, #52525b)'
                      : 'linear-gradient(to bottom, #27272a, #52525b, #71717a)',
                  }}
                >
                  EDİTÖR
                </span>
              </div>
              <div className="h-4 w-px" style={{ background: 'var(--border-primary)' }} />
              <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-ghost)' }}>
                UYAP Arşiv · Dava Dosyası Analiz & Render Motoru
              </div>
            </div>
            <div className="text-[11px] uppercase tracking-[0.2em] font-bold" style={{ color: 'var(--text-ghost)' }}>
              v2.0
            </div>
          </footer>
        </div>
      </div>
    </>
  );
}

export default App;
