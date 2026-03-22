import { FileText, Database, Code2, Scale, Search } from 'lucide-react';

interface SidebarProps {
    activeTab: string;
    onTabChange: (tab: string) => void;
    hasData: boolean;
}

const tabs = [
    { id: 'upload', icon: Scale, label: 'UYAP' },
    { id: 'preview', icon: FileText, label: 'DOC' },
    { id: 'metadata', icon: Database, label: 'META' },
    { id: 'xml', icon: Code2, label: 'XML' },
    { id: 'search', icon: Search, label: 'ARA' },
];

export default function Sidebar({ activeTab, onTabChange, hasData }: SidebarProps) {
    return (
        <aside
            className="w-[80px] flex-shrink-0 flex flex-col items-center z-50 transition-colors duration-300"
            style={{
                borderRight: '1px solid var(--border-subtle)',
                background: 'var(--bg-secondary)',
            }}
        >
            {/* Logo */}
            <div
                className="h-20 w-20 flex items-center justify-center"
                style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
                <div className="relative w-10 h-10">
                    <div className="absolute inset-0 bg-gradient-to-br from-uyap-purple to-uyap-pink rounded-lg opacity-80" />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <Scale size={20} className="text-white" strokeWidth={2.5} />
                    </div>
                </div>
            </div>

            {/* Nav Items */}
            <div className="flex-1 w-full flex flex-col items-center pt-4 gap-2">
                {tabs.map((tab) => {
                    const isActive = activeTab === tab.id;
                    const isDisabled = tab.id !== 'upload' && tab.id !== 'search' && !hasData;
                    const Icon = tab.icon;

                    return (
                        <button
                            key={tab.id}
                            onClick={() => !isDisabled && onTabChange(tab.id)}
                            disabled={isDisabled}
                            className={`
                                w-14 h-14 rounded-xl flex flex-col items-center justify-center gap-1
                                transition-all duration-200 cursor-pointer group relative
                                ${isActive
                                    ? 'bg-uyap-purple/15 text-uyap-purple border border-uyap-purple/30'
                                    : ''
                                }
                            `}
                            style={
                                !isActive
                                    ? {
                                        color: isDisabled ? 'var(--text-ghost)' : 'var(--text-muted)',
                                        cursor: isDisabled ? 'not-allowed' : 'pointer',
                                    }
                                    : undefined
                            }
                        >
                            <Icon size={18} strokeWidth={isActive ? 2.2 : 1.5} />
                            <span className="text-[9px] font-bold tracking-widest uppercase">
                                {tab.label}
                            </span>
                            {isActive && (
                                <div className="absolute -left-[1px] top-1/2 -translate-y-1/2 w-[3px] h-6 bg-uyap-purple rounded-r-full" />
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Version */}
            <div
                className="pb-4 text-[7px] font-bold tracking-widest uppercase [writing-mode:vertical-rl] rotate-180"
                style={{ color: 'var(--text-ghost)' }}
            >
                UYAP v2.0
            </div>
        </aside>
    );
}
