import { useCallback, useState, useRef } from 'react';
import { Upload, FileArchive, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { decodeUYAPFile } from '../services/uyapDecoder';
import type { DecodedData } from '../services/uyapDecoder';

export interface DecodedResult {
    data: DecodedData;
    fileName: string;
}

interface FileUploadProps {
    onFilesDecoded: (files: DecodedResult[]) => void;
}

export default function FileUpload({ onFilesDecoded }: FileUploadProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [errorMsg, setErrorMsg] = useState('');
    const [fileName, setFileName] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const processFiles = useCallback(async (fileList: FileList | File[]) => {
        if (!fileList || fileList.length === 0) return;
        
        setIsProcessing(true);
        setStatus('idle');
        setErrorMsg('');
        
        const files = Array.from(fileList);
        const nameText = files.length > 1 ? `${files.length} dosya` : files[0].name;
        setFileName(nameText);

        try {
            const results: DecodedResult[] = [];
            for (const file of files) {
                const buffer = await file.arrayBuffer();
                const data = await decodeUYAPFile(buffer);
                results.push({ data, fileName: file.name });
            }
            setStatus('success');
            onFilesDecoded(results);
        } catch (err: any) {
            setStatus('error');
            setErrorMsg(err.message || 'Dosyalar çözümlenemedi.');
        } finally {
            setIsProcessing(false);
        }
    }, [onFilesDecoded]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length > 0) processFiles(e.dataTransfer.files);
    }, [processFiles]);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback(() => setIsDragging(false), []);

    const handleClick = () => fileInputRef.current?.click();

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            processFiles(e.target.files);
        }
        // Reset input value to allow selecting the same files again if needed
        e.target.value = '';
    };

    return (
        <div className="flex-1 flex items-center justify-center p-8">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-2xl"
            >
                {/* Header */}
                <div className="text-center mb-10">
                    <h1 className="text-3xl font-black tracking-tight mb-3">
                        <span
                            className="bg-clip-text text-transparent"
                            style={{ backgroundImage: 'var(--heading-gradient, linear-gradient(to bottom, #fff, #a1a1aa, #71717a))' }}
                        >
                            UYAP Döküman
                        </span>{' '}
                        <span
                            className="bg-clip-text text-transparent"
                            style={{ backgroundImage: 'var(--heading-gradient-alt, linear-gradient(to bottom, #e4e4e7, #a1a1aa, #52525b))' }}
                        >
                            Editör
                        </span>
                    </h1>
                    <p className="text-xs tracking-widest uppercase font-bold" style={{ color: 'var(--text-dim)' }}>
                        UDF dosyalarını sürükleyin veya tıklayarak seçin
                    </p>
                </div>

                {/* Drop Zone */}
                <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={handleClick}
                    className={`u-panel p-12 flex flex-col items-center justify-center gap-6 cursor-pointer
                        border-2 border-dashed transition-all duration-300 min-h-[280px]
                        ${isDragging ? 'dropzone-active border-uyap-purple/60' : ''}
                    `}
                    style={{
                        borderColor: isDragging ? undefined : 'var(--border-primary)',
                    }}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".udf,*"
                        multiple
                        onChange={handleFileSelect}
                        className="hidden"
                    />

                    <AnimatePresence mode="wait">
                        {isProcessing ? (
                            <motion.div
                                key="processing"
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.8, opacity: 0 }}
                                className="flex flex-col items-center gap-4"
                            >
                                <Loader2 size={48} className="text-uyap-purple animate-spin" />
                                <div className="text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>Dosya çözümleniyor...</div>
                                <div className="text-[10px] font-mono" style={{ color: 'var(--text-dim)' }}>{fileName}</div>
                            </motion.div>
                        ) : status === 'success' ? (
                            <motion.div
                                key="success"
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.8, opacity: 0 }}
                                className="flex flex-col items-center gap-4"
                            >
                                <CheckCircle2 size={48} className="text-uyap-mint" />
                                <div className="text-sm font-bold text-uyap-mint">Başarıyla Çözümlendi!</div>
                                <div className="text-[10px] font-mono" style={{ color: 'var(--text-dim)' }}>{fileName}</div>
                                <div className="text-[10px] mt-2" style={{ color: 'var(--text-ghost)' }}>
                                    Başka bir dosya yüklemek için tıklayın
                                </div>
                            </motion.div>
                        ) : status === 'error' ? (
                            <motion.div
                                key="error"
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.8, opacity: 0 }}
                                className="flex flex-col items-center gap-4"
                            >
                                <AlertCircle size={48} className="text-red-500" />
                                <div className="text-sm font-bold text-red-400">Hata Oluştu</div>
                                <div className="text-[10px] text-red-400/60 font-mono text-center max-w-md">{errorMsg}</div>
                                <div className="text-[10px] mt-2" style={{ color: 'var(--text-ghost)' }}>
                                    Tekrar denemek için tıklayın
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="idle"
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.8, opacity: 0 }}
                                className="flex flex-col items-center gap-4"
                            >
                                <div className="relative">
                                    <div className="w-20 h-20 rounded-2xl bg-uyap-purple/10 border border-uyap-purple/20 flex items-center justify-center">
                                        {isDragging ? (
                                            <FileArchive size={36} className="text-uyap-purple" />
                                        ) : (
                                            <Upload size={36} className="text-uyap-purple/60" />
                                        )}
                                    </div>
                                    <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-uyap-purple/20 border border-uyap-purple/30 flex items-center justify-center">
                                        <span className="text-[8px] font-black text-uyap-purple">UDF</span>
                                    </div>
                                </div>
                                <div className="text-center">
                                    <div className="text-sm font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                                        {isDragging ? 'Dosyayı bırakın!' : 'UDF dosyası sürükleyin'}
                                    </div>
                                    <div className="text-[10px]" style={{ color: 'var(--text-ghost)' }}>
                                        veya tıklayarak dosya seçin
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Feature Cards */}
                <div className="grid grid-cols-3 gap-3 mt-6">
                    {[
                        { icon: '📄', title: 'A4 Önizleme', desc: 'Orijinal döküman görünümü' },
                        { icon: '🔍', title: 'Metadata', desc: 'Veri analizi ve arama' },
                        { icon: '🛠️', title: 'XML Debug', desc: 'Ham XML içeriği' },
                    ].map((card, i) => (
                        <div key={i} className="u-panel p-4 text-center">
                            <div className="text-xl mb-2">{card.icon}</div>
                            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{card.title}</div>
                            <div className="text-[9px] mt-1" style={{ color: 'var(--text-ghost)' }}>{card.desc}</div>
                        </div>
                    ))}
                </div>
            </motion.div>
        </div>
    );
}
