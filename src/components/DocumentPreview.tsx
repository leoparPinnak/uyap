import { motion } from 'framer-motion';
import { FileText, ZoomIn, ZoomOut } from 'lucide-react';
import { useState } from 'react';

interface DocumentPreviewProps {
    htmlContent: string;
}

export default function DocumentPreview({ htmlContent }: DocumentPreviewProps) {
    const [zoom, setZoom] = useState(100);

    return (
        <div className="flex-1 flex flex-col overflow-hidden">
            {/* Toolbar */}
            <div
                className="h-10 flex-shrink-0 flex items-center px-5 gap-3"
                style={{
                    borderBottom: '1px solid var(--border-subtle)',
                    background: 'var(--bg-panel)',
                }}
            >
                <FileText size={13} className="text-uyap-purple/60" />
                <span className="text-[12px] uppercase tracking-widest font-bold" style={{ color: 'var(--text-muted)' }}>
                    Döküman Görüntüsü
                </span>
                <span className="text-[10px] font-mono font-medium text-uyap-mint/60 bg-uyap-mint/10 px-2 py-0.5 rounded-sm">
                    A4 ÖNİZLEME
                </span>

                <div className="ml-auto flex items-center gap-3">
                    <button
                        onClick={() => setZoom((z) => Math.max(50, z - 10))}
                        className="w-6 h-6 rounded flex items-center justify-center transition-all cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                    >
                        <ZoomOut size={14} />
                    </button>
                    <span className="text-[11px] font-mono font-medium min-w-[3ch] text-center" style={{ color: 'var(--text-dim)' }}>
                        {zoom}%
                    </span>
                    <button
                        onClick={() => setZoom((z) => Math.min(150, z + 10))}
                        className="w-6 h-6 rounded flex items-center justify-center transition-all cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                    >
                        <ZoomIn size={14} />
                    </button>
                </div>
            </div>

            {/* A4 Paper Area */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar a4-scroll-area">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="flex justify-center"
                    style={{ padding: '20px 0 40px' }}
                >
                    <div
                        style={{
                            transform: `scale(${zoom / 100})`,
                            transformOrigin: 'top center',
                            width: 'fit-content',
                        }}
                    >
                        <div className="u-a4-paper">
                            <div dangerouslySetInnerHTML={{ __html: htmlContent }} />
                        </div>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
