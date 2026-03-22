import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, ArrowUpDown, Search, FileText, ChevronDown } from 'lucide-react';
import type { UYAPFile, SortField, SortOrder } from '../services/fileStore';
import { extractInfo, sortFiles } from '../services/fileStore';
import { decodeUYAPFile } from '../services/uyapDecoder';
import { generateId } from '../services/fileStore';

interface FileListPanelProps {
    files: UYAPFile[];
    selectedFileId: string | null;
    onSelectFile: (id: string) => void;
    onAddFiles: (newFiles: UYAPFile[]) => void;
    onRemoveFile: (id: string) => void;
    searchQuery: string;
    onSearchChange: (q: string) => void;
}

export default function FileListPanel({
    files,
    selectedFileId,
    onSelectFile,
    onAddFiles,
    onRemoveFile,
    searchQuery,
    onSearchChange,
}: FileListPanelProps) {
    const [sortBy, setSortBy] = useState<SortField>('loadedAt');
    const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
    const [showSortMenu, setShowSortMenu] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const filteredFiles = sortFiles(
        searchQuery.trim().length > 0
            ? files.filter((f) => {
                const q = searchQuery.toLowerCase();
                const info = extractInfo(f);
                return (
                    f.fileName.toLowerCase().includes(q) ||
                    info.courtName.toLowerCase().includes(q) ||
                    info.caseNo.toLowerCase().includes(q) ||
                    info.dateStr.includes(q)
                );
            })
            : files,
        sortBy,
        sortOrder
    );

    const handleAddClick = () => fileInputRef.current?.click();

    const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = e.target.files;
        if (!selectedFiles || selectedFiles.length === 0) return;
        setIsProcessing(true);

        const newFiles: UYAPFile[] = [];
        for (const file of Array.from(selectedFiles)) {
            try {
                const buffer = await file.arrayBuffer();
                const decoded = await decodeUYAPFile(buffer);
                newFiles.push({
                    id: generateId(),
                    fileName: file.name,
                    decodedData: decoded,
                    loadedAt: new Date(),
                });
            } catch (err) {
                console.error(`Dosya okunamadı: ${file.name}`, err);
            }
        }

        if (newFiles.length > 0) onAddFiles(newFiles);
        setIsProcessing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const sortLabels: Record<SortField, string> = {
        name: 'Dosya Adı',
        date: 'Tarih',
        loadedAt: 'Yükleme Sırası',
    };

    return (
        <div
            className="w-[280px] flex-shrink-0 h-full flex flex-col backdrop-blur-sm transition-colors duration-300"
            style={{
                borderRight: '1px solid var(--border-subtle)',
                background: 'var(--bg-panel)',
            }}
        >
            {/* Header */}
            <div className="p-3 space-y-2" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.15em]" style={{ color: 'var(--text-muted)' }}>
                        Dosyalar
                    </span>
                    <span className="text-[10px] font-bold bg-uyap-purple/20 text-uyap-purple px-2 py-0.5 rounded-full border border-uyap-purple/30">
                        {filteredFiles.length}/{files.length}
                    </span>
                </div>

                {/* Arama */}
                <div className="relative">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-ghost)' }} />
                    <input
                        type="text"
                        placeholder="Dosyalarda ara..."
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="w-full pl-7 pr-3 py-1.5 rounded-lg text-xs focus:outline-none focus:border-uyap-purple/40 transition-colors"
                        style={{
                            background: 'var(--bg-input)',
                            border: '1px solid var(--border-primary)',
                            color: 'var(--text-primary)',
                        }}
                    />
                </div>

                {/* Sıralama */}
                <div className="relative">
                    <button
                        onClick={() => setShowSortMenu(!showSortMenu)}
                        className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider transition-colors"
                        style={{ color: 'var(--text-dim)' }}
                    >
                        <ArrowUpDown size={10} />
                        {sortLabels[sortBy]}
                        <ChevronDown size={8} className={`transition-transform ${showSortMenu ? 'rotate-180' : ''}`} />
                    </button>
                    <AnimatePresence>
                        {showSortMenu && (
                            <motion.div
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                className="absolute left-0 top-6 z-50 rounded-lg shadow-2xl overflow-hidden min-w-[160px]"
                                style={{
                                    background: 'var(--bg-panel-solid)',
                                    border: '1px solid var(--border-primary)',
                                }}
                            >
                                {(Object.keys(sortLabels) as SortField[]).map((key) => (
                                    <button
                                        key={key}
                                        onClick={() => {
                                            if (sortBy === key) {
                                                setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                                            } else {
                                                setSortBy(key);
                                                setSortOrder('asc');
                                            }
                                            setShowSortMenu(false);
                                        }}
                                        className="w-full text-left px-3 py-2 text-[11px] font-medium transition-colors flex items-center justify-between"
                                        style={{ color: sortBy === key ? undefined : 'var(--text-muted)' }}
                                    >
                                        <span className={sortBy === key ? 'text-uyap-purple' : ''}>{sortLabels[key]}</span>
                                        {sortBy === key && (
                                            <span className="text-uyap-purple/60">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                                        )}
                                    </button>
                                ))}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Dosya Listesi */}
            <div className="flex-1 overflow-y-auto u-scrollbar p-2 space-y-2">
                <AnimatePresence>
                    {filteredFiles.map((file) => {
                        const info = extractInfo(file);
                        const isSelected = file.id === selectedFileId;

                        return (
                            <motion.div
                                key={file.id}
                                layout
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                onClick={() => onSelectFile(file.id)}
                                className={`group relative cursor-pointer rounded-xl overflow-hidden transition-all duration-200 ${isSelected ? 'ring-2 ring-uyap-purple shadow-[0_0_20px_rgba(147,51,234,0.2)]' : ''
                                    }`}
                                style={
                                    !isSelected
                                        ? { boxShadow: 'inset 0 0 0 1px var(--border-primary)' }
                                        : undefined
                                }
                            >
                                {/* Mini A4 Thumbnail */}
                                <div className="relative bg-white mx-2 mt-2 rounded-sm overflow-hidden" style={{ aspectRatio: '210/297' }}>
                                    <div
                                        className="absolute top-0 left-0 origin-top-left"
                                        style={{
                                            width: '794px',
                                            transform: 'scale(0.32)',
                                            transformOrigin: 'top left',
                                        }}
                                    >
                                        <div
                                            className="p-[40px] text-black"
                                            style={{ fontFamily: "'Times New Roman', serif", fontSize: '12pt', lineHeight: '1.6' }}
                                            dangerouslySetInnerHTML={{ __html: file.decodedData.html_rendered }}
                                        />
                                    </div>
                                    <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-white to-transparent" />
                                </div>

                                {/* File Info */}
                                <div className="p-2 pt-1.5" style={{ background: 'var(--bg-secondary)' }}>
                                    <div className="flex items-start justify-between gap-1">
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[12px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                                {file.fileName.replace(/\.udf$/i, '')}
                                            </p>
                                            {info.dateStr && (
                                                <p className="text-[9px] mt-0.5" style={{ color: 'var(--text-dim)' }}>{info.dateStr}</p>
                                            )}
                                            {info.courtName && (
                                                <p className="text-[9px] text-uyap-purple/60 truncate">{info.courtName}</p>
                                            )}
                                        </div>

                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onRemoveFile(file.id);
                                            }}
                                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-red-500/20 hover:text-red-400 flex-shrink-0"
                                            style={{ color: 'var(--text-ghost)' }}
                                        >
                                            <X size={10} />
                                        </button>
                                    </div>
                                </div>

                                {isSelected && (
                                    <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-uyap-purple shadow-[0_0_6px_rgba(147,51,234,0.8)]" />
                                )}
                            </motion.div>
                        );
                    })}
                </AnimatePresence>

                {files.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full text-center px-4 gap-3">
                        <FileText size={28} style={{ color: 'var(--text-ghost)' }} />
                        <p className="text-[11px]" style={{ color: 'var(--text-ghost)' }}>
                            Henüz dosya yüklenmedi
                        </p>
                        <button
                            onClick={handleAddClick}
                            className="text-[10px] font-bold uppercase tracking-wider text-uyap-purple hover:text-uyap-pink transition-colors"
                        >
                            + Dosya Ekle
                        </button>
                    </div>
                )}
            </div>

            {/* Alt buton */}
            <div className="p-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <button
                    onClick={handleAddClick}
                    disabled={isProcessing}
                    className="w-full py-2.5 rounded-xl hover:border-uyap-purple/30 hover:text-uyap-purple transition-all flex items-center justify-center gap-2 text-[12px] font-semibold uppercase tracking-wider disabled:opacity-30"
                    style={{
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-primary)',
                        color: 'var(--text-muted)',
                    }}
                >
                    {isProcessing ? (
                        <>
                            <div className="w-3 h-3 border-2 border-uyap-purple/30 border-t-uyap-purple rounded-full animate-spin" />
                            İşleniyor...
                        </>
                    ) : (
                        <>
                            <Plus size={12} />
                            Dosya Ekle
                        </>
                    )}
                </button>
            </div>

            <input
                ref={fileInputRef}
                type="file"
                accept=".udf"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
            />
        </div>
    );
}
