import { useState } from 'react';
import { motion } from 'framer-motion';
import { Database, ChevronDown, Search, Copy, CheckCheck } from 'lucide-react';

interface MetadataPanelProps {
    globalMeta: Record<string, string>;
    tablesMeta: Record<string, Record<string, string>[]>;
}

export default function MetadataPanel({ globalMeta, tablesMeta }: MetadataPanelProps) {
    const tableNames = Object.keys(tablesMeta);
    const [selectedTable, setSelectedTable] = useState(tableNames[0] || '');
    const [searchTerm, setSearchTerm] = useState('');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const globalEntries = Object.entries(globalMeta).filter(([key, value]) =>
        key.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (value || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const selectedTableData = tablesMeta[selectedTable] || [];
    const tableHeaders = selectedTableData.length > 0 ? Object.keys(selectedTableData[0]) : [];

    const handleCopy = (key: string, value: string) => {
        navigator.clipboard.writeText(value);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
    };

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
                <Database size={13} className="text-uyap-mint/60" />
                <span className="text-[12px] font-medium uppercase tracking-widest font-bold" style={{ color: 'var(--text-muted)' }}>
                    Metadata & Veritabanı
                </span>
                <span className="text-[9px] font-mono text-uyap-mint/60 bg-uyap-mint/10 px-2 py-0.5 rounded-sm">
                    {Object.keys(globalMeta).length} ALAN
                </span>
                {tableNames.length > 0 && (
                    <span className="text-[9px] font-mono text-uyap-purple/60 bg-uyap-purple/10 px-2 py-0.5 rounded-sm">
                        {tableNames.length} TABLO
                    </span>
                )}
            </div>

            <div className="flex-1 overflow-auto custom-scrollbar p-5">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col gap-6"
                >
                    {/* GLOBAL META */}
                    <section className="u-panel-solid overflow-hidden">
                        <div
                            className="px-5 py-4 flex items-center justify-between"
                            style={{ borderBottom: '1px solid var(--border-primary)' }}
                        >
                            <h3 className="text-xs font-black uppercase tracking-[0.15em] text-uyap-mint flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-uyap-mint" />
                                Belge Temel Meta Verileri
                            </h3>
                            <div className="relative">
                                <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-ghost)' }} />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Ara..."
                                    className="u-input pl-8 py-1.5 text-xs w-48"
                                />
                            </div>
                        </div>
                        <div className="max-h-[400px] overflow-auto custom-scrollbar">
                            <table className="w-full">
                                <thead className="sticky top-0 z-10">
                                    <tr style={{ background: 'var(--bg-secondary)' }}>
                                        <th className="text-left px-5 py-2.5 text-[11px] font-semibold uppercase tracking-widest w-1/3" style={{ color: 'var(--text-dim)' }}>
                                            Etiket (Key)
                                        </th>
                                        <th className="text-left px-5 py-2.5 text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-dim)' }}>
                                            İçerik (Value)
                                        </th>
                                        <th className="w-10"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {globalEntries.map(([key, value]) => (
                                        <tr
                                            key={key}
                                            className="meta-row transition-colors"
                                            style={{ borderBottom: '1px solid var(--border-subtle)' }}
                                        >
                                            <td className="px-5 py-2.5 text-xs font-mono text-uyap-purple/80">
                                                {key}
                                            </td>
                                            <td className="px-5 py-2.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                                                {value || <span style={{ color: 'var(--text-ghost)' }} className="italic">boş</span>}
                                            </td>
                                            <td className="pr-3">
                                                <button
                                                    onClick={() => handleCopy(key, value)}
                                                    className="w-6 h-6 rounded flex items-center justify-center transition-all cursor-pointer"
                                                    style={{ color: 'var(--text-ghost)' }}
                                                >
                                                    {copiedKey === key ? (
                                                        <CheckCheck size={12} className="text-uyap-mint" />
                                                    ) : (
                                                        <Copy size={12} />
                                                    )}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {globalEntries.length === 0 && (
                                        <tr>
                                            <td colSpan={3} className="px-5 py-8 text-center text-xs" style={{ color: 'var(--text-ghost)' }}>
                                                {searchTerm ? 'Sonuç bulunamadı.' : 'Meta veri yok.'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    {/* TABLE DATA */}
                    {tableNames.length > 0 && (
                        <section className="u-panel-solid overflow-hidden">
                            <div
                                className="px-5 py-4 flex items-center justify-between"
                                style={{ borderBottom: '1px solid var(--border-primary)' }}
                            >
                                <h3 className="text-xs font-black uppercase tracking-[0.15em] text-uyap-purple flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-uyap-purple" />
                                    Çoğul Veri (Tablo)
                                </h3>
                                <div className="relative">
                                    <select
                                        value={selectedTable}
                                        onChange={(e) => setSelectedTable(e.target.value)}
                                        className="u-input pr-8 py-1.5 text-xs cursor-pointer appearance-none min-w-[180px]"
                                    >
                                        {tableNames.map((name) => (
                                            <option key={name} value={name}>{name}</option>
                                        ))}
                                    </select>
                                    <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-ghost)' }} />
                                </div>
                            </div>
                            <div className="overflow-auto custom-scrollbar max-h-[400px]">
                                <table className="w-full">
                                    <thead className="sticky top-0 z-10">
                                        <tr style={{ background: 'var(--bg-secondary)' }}>
                                            <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-widest w-10" style={{ color: 'var(--text-dim)' }}>
                                                #
                                            </th>
                                            {tableHeaders.map((h) => (
                                                <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-dim)' }}>
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selectedTableData.map((row, rowIdx) => (
                                            <tr
                                                key={rowIdx}
                                                className="meta-row transition-colors"
                                                style={{ borderBottom: '1px solid var(--border-subtle)' }}
                                            >
                                                <td className="px-4 py-2.5 text-[12px] font-medium font-mono" style={{ color: 'var(--text-ghost)' }}>
                                                    {rowIdx + 1}
                                                </td>
                                                {tableHeaders.map((h) => (
                                                    <td key={h} className="px-4 py-2.5 text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                                        {row[h] || <span style={{ color: 'var(--text-ghost)' }}>—</span>}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}
                </motion.div>
            </div>
        </div>
    );
}
