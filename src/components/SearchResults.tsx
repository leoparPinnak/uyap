import React from 'react';
import { motion } from 'framer-motion';
import { Search, FileText, ArrowRight } from 'lucide-react';
import type { SearchMatch } from '../services/fileStore';

interface SearchResultsProps {
    results: SearchMatch[];
    query: string;
    onSelectFile: (fileId: string) => void;
}

function highlightText(text: string, query: string): React.JSX.Element {
    if (!query || query.length < 2) return <>{text}</>;
    const q = query.toLowerCase();
    const idx = text.toLowerCase().indexOf(q);
    if (idx === -1) return <>{text}</>;

    return (
        <>
            {text.substring(0, idx)}
            <span className="bg-uyap-purple/30 font-bold px-0.5 rounded" style={{ color: 'var(--text-primary)' }}>
                {text.substring(idx, idx + query.length)}
            </span>
            {text.substring(idx + query.length)}
        </>
    );
}

export default function SearchResults({ results, query, onSelectFile }: SearchResultsProps) {
    if (!query || query.trim().length < 2) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-center px-8 gap-4">
                <div className="relative">
                    <Search size={48} style={{ color: 'var(--text-ghost)' }} strokeWidth={1} />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <Search size={24} className="text-uyap-purple/30" strokeWidth={2} />
                    </div>
                </div>
                <div>
                    <p className="text-[15px] font-bold" style={{ color: 'var(--text-dim)' }}>Gelişmiş Arama</p>
                    <p className="text-[12px] font-medium mt-1" style={{ color: 'var(--text-ghost)' }}>
                        Tüm dosyaların metadata ve içerikleri üzerinde ara
                    </p>
                </div>
            </div>
        );
    }

    if (results.length === 0) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-center px-8 gap-3">
                <Search size={32} style={{ color: 'var(--text-ghost)' }} />
                <p className="text-[15px] font-bold" style={{ color: 'var(--text-dim)' }}>Sonuç bulunamadı</p>
                <p className="text-[12px] font-medium" style={{ color: 'var(--text-ghost)' }}>
                    "{query}" için eşleşme yok
                </p>
            </div>
        );
    }

    const totalMatches = results.reduce((sum, r) => sum + r.matches.length, 0);

    return (
        <div className="h-full flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <div className="flex items-center gap-3">
                    <Search size={14} className="text-uyap-purple" />
                    <span className="text-[15px] font-bold" style={{ color: 'var(--text-primary)' }}>
                        "{query}" araması
                    </span>
                    <span className="text-[11px] font-semibold bg-uyap-mint/10 text-uyap-mint px-2 py-0.5 rounded-full border border-uyap-mint/20">
                        {totalMatches} eşleşme · {results.length} dosya
                    </span>
                </div>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto u-scrollbar p-4 space-y-3">
                {results.map((result, i) => (
                    <motion.div
                        key={result.fileId}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="u-panel hover:border-uyap-purple/20 transition-all cursor-pointer group"
                        onClick={() => onSelectFile(result.fileId)}
                    >
                        <div className="p-4">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <FileText size={12} className="text-uyap-purple" />
                                    <span className="text-[13px] font-bold" style={{ color: 'var(--text-primary)' }}>
                                        {result.fileName}
                                    </span>
                                    <span
                                        className="text-[10px] font-medium px-1.5 py-0.5 rounded"
                                        style={{
                                            background: 'var(--bg-input)',
                                            color: 'var(--text-dim)',
                                        }}
                                    >
                                        {result.matches.length} eşleşme
                                    </span>
                                </div>
                                <ArrowRight
                                    size={12}
                                    className="group-hover:text-uyap-purple group-hover:translate-x-1 transition-all"
                                    style={{ color: 'var(--text-ghost)' }}
                                />
                            </div>

                            <div className="space-y-1.5">
                                {result.matches.slice(0, 5).map((match, j) => (
                                    <div key={j} className="flex items-start gap-2 text-[12px] font-medium">
                                        <span
                                            className={`flex-shrink-0 px-1 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${match.type === 'meta'
                                                ? 'bg-uyap-purple/15 text-uyap-purple'
                                                : match.type === 'table'
                                                    ? 'bg-amber-500/15 text-amber-600'
                                                    : 'bg-uyap-mint/15 text-uyap-mint'
                                                }`}
                                        >
                                            {match.type === 'meta' ? 'META' : match.type === 'table' ? 'TABLO' : 'İÇERİK'}
                                        </span>
                                        <span className="font-medium flex-shrink-0" style={{ color: 'var(--text-dim)' }}>
                                            {match.field}:
                                        </span>
                                        <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                                            {highlightText(match.value, query)}
                                        </span>
                                    </div>
                                ))}
                                {result.matches.length > 5 && (
                                    <p className="text-[10px] pl-4" style={{ color: 'var(--text-ghost)' }}>
                                        +{result.matches.length - 5} daha...
                                    </p>
                                )}
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}
