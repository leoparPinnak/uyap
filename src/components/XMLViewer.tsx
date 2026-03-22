import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Code2, Copy, CheckCheck } from 'lucide-react';

interface XMLViewerProps {
    xmlContent: string;
}

export default function XMLViewer({ xmlContent }: XMLViewerProps) {
    const [copied, setCopied] = useState(false);

    const lines = useMemo(() => {
        // Pretty print XML
        try {
            let formatted = '';
            let indent = 0;
            const parts = xmlContent.replace(/>\s*</g, '><').split(/(<[^>]+>)/);
            for (const part of parts) {
                if (!part.trim()) continue;
                if (part.startsWith('</')) {
                    indent = Math.max(0, indent - 1);
                    formatted += '  '.repeat(indent) + part + '\n';
                } else if (part.startsWith('<') && !part.startsWith('<?') && !part.endsWith('/>')) {
                    formatted += '  '.repeat(indent) + part + '\n';
                    if (!part.includes('</')) indent++;
                } else {
                    formatted += '  '.repeat(indent) + part + '\n';
                    if (part.endsWith('/>')) { /* no indent change */ }
                }
            }
            return formatted.split('\n').filter(l => l.trim());
        } catch {
            return xmlContent.split('\n');
        }
    }, [xmlContent]);

    const handleCopy = () => {
        navigator.clipboard.writeText(xmlContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    function colorize(line: string): React.JSX.Element {
        const parts: React.JSX.Element[] = [];
        let remaining = line;
        let key = 0;

        remaining = remaining.replace(/(<\/?)([\w:.-]+)/g, (_, bracket, tagName) => {
            return `%%BRACKET%%${bracket}%%TAGNAME%%${tagName}%%END%%`;
        });

        remaining = remaining.replace(/([\w:.-]+)(=)(".*?")/g, (_, attr, eq, val) => {
            return `%%ATTR%%${attr}%%EQ%%${eq}%%VAL%%${val}%%END%%`;
        });

        const tokens = remaining.split(/%%/);

        for (let i = 0; i < tokens.length; i++) {
            const t = tokens[i];
            if (t === 'BRACKET') {
                parts.push(<span key={key++} style={{ color: 'var(--text-dim)' }}>{tokens[++i]}</span>);
            } else if (t === 'TAGNAME') {
                parts.push(<span key={key++} className="text-uyap-purple">{tokens[++i]}</span>);
            } else if (t === 'ATTR') {
                parts.push(<span key={key++} className="text-uyap-mint/70">{tokens[++i]}</span>);
            } else if (t === 'EQ') {
                parts.push(<span key={key++} style={{ color: 'var(--text-dim)' }}>{tokens[++i]}</span>);
            } else if (t === 'VAL') {
                parts.push(<span key={key++} className="text-amber-600 dark:text-amber-400/70">{tokens[++i]}</span>);
            } else if (t === 'END') {
                continue;
            } else if (t) {
                const colored = t.replace(/[<>/?]/g, (m) => `\x01${m}\x02`);
                const subParts = colored.split(/[\x01\x02]/).filter(Boolean);
                for (const sp of subParts) {
                    if (['<', '>', '/', '?'].includes(sp)) {
                        parts.push(<span key={key++} style={{ color: 'var(--text-dim)' }}>{sp}</span>);
                    } else {
                        parts.push(<span key={key++} style={{ color: 'var(--text-muted)' }}>{sp}</span>);
                    }
                }
            }
        }

        return <>{parts}</>;
    }

    return (
        <div className="flex-1 h-full flex flex-col overflow-hidden">
            {/* Toolbar */}
            <div
                className="h-10 flex-shrink-0 flex items-center px-5 gap-3"
                style={{
                    borderBottom: '1px solid var(--border-subtle)',
                    background: 'var(--bg-panel)',
                }}
            >
                <Code2 size={13} className="text-amber-500/60" />
                <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                    XML Debug
                </span>
                <span className="text-[9px] font-mono text-amber-500/60 bg-amber-500/10 px-2 py-0.5 rounded-sm">
                    {lines.length} SATIR
                </span>
                <button
                    onClick={handleCopy}
                    className="ml-auto flex items-center gap-1.5 px-3 py-1 rounded text-[10px] uppercase tracking-wider transition-all cursor-pointer"
                    style={{
                        border: '1px solid var(--border-primary)',
                        color: 'var(--text-muted)',
                    }}
                >
                    {copied ? (
                        <><CheckCheck size={11} className="text-uyap-mint" /> Kopyalandı</>
                    ) : (
                        <><Copy size={11} /> Kopyala</>
                    )}
                </button>
            </div>

            {/* XML Content */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 overflow-y-auto overflow-x-auto custom-scrollbar"
                style={{ background: 'var(--bg-secondary)' }}
            >
                <table className="w-full border-collapse font-mono text-[12px] leading-[22px]">
                    <tbody style={{ counterReset: 'line' }}>
                        {lines.map((line, i) => (
                            <tr
                                key={i}
                                className="hover:opacity-80"
                                style={{ borderBottom: '1px solid var(--border-subtle)' }}
                            >
                                <td
                                    className="w-12 text-right pr-4 pl-3 text-[10px] select-none"
                                    style={{
                                        color: 'var(--xml-line-number)',
                                        borderRight: '1px solid var(--border-subtle)',
                                    }}
                                >
                                    {i + 1}
                                </td>
                                <td className="pl-4 pr-4 whitespace-pre" style={{ color: 'var(--text-secondary)' }}>
                                    {colorize(line)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </motion.div>
        </div>
    );
}
