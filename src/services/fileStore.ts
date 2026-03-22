import type { DecodedData } from './uyapDecoder';

export interface UYAPFile {
    id: string;
    fileName: string;
    decodedData: DecodedData;
    loadedAt: Date;
}

export type SortField = 'name' | 'date' | 'loadedAt';
export type SortOrder = 'asc' | 'desc';

/**
 * Metadata'dan tarih, mahkeme adı gibi bilgileri çıkarır.
 * UYAP dosyaları farklı key isimleri kullanabileceğinden birden fazla olası key dener.
 */
export function extractInfo(file: UYAPFile): {
    dateStr: string;
    courtName: string;
    caseNo: string;
    summary: string;
} {
    const meta = file.decodedData.metadata_global;
    // HTML'den düz metin (text) çıkar
    const plainText = file.decodedData.html_rendered.replace(/<[^>]+>/g, ' ');

    // Tarih için olası key'ler
    const dateKeys = ['Tarih', 'tarih', 'belge_tarihi', 'belgeTarihi', 'Belge_Tarihi', 'TARIH', 'evrakTarihi'];
    let dateStr = '';
    for (const k of dateKeys) {
        if (meta[k]) { dateStr = meta[k]; break; }
    }
    // Meta'dan bulunamadıysa Regex ile Dene
    if (!dateStr) {
        const dateMatch = plainText.match(/(?:Duruşma Tar|Tarih)[\s:]*([\d]{2}[\/.-][\d]{2}[\/.-][\d]{4})/i);
        if (dateMatch) dateStr = dateMatch[1];
    }

    // Mahkeme adı
    const courtKeys = ['Mahkeme', 'mahkeme', 'mahkemeAdi', 'MahkemeAdi', 'MAHKEME', 'birimAdi'];
    let courtName = '';
    for (const k of courtKeys) {
        if (meta[k]) { courtName = meta[k]; break; }
    }
    // Meta'dan bulunamadıysa Regex ile Dene
    if (!courtName) {
        const courtMatch = plainText.match(/T\.C\.[\s\r\n]+([A-Za-zÇÖĞÜŞİçöğüşı0-9\s.\-]+?MAHKEMESİ)/i);
        if (courtMatch) courtName = courtMatch[1].replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
    }

    // Dosya numarası
    const caseKeys = ['DosyaNo', 'dosyaNo', 'dosya_no', 'Esas', 'esasNo', 'DOSYANO', 'dosyaNumarasi'];
    let caseNo = '';
    for (const k of caseKeys) {
        if (meta[k]) { caseNo = meta[k]; break; }
    }
    // Meta'dan bulunamadıysa Regex ile Dene
    if (!caseNo) {
        const caseMatch = plainText.match(/(?:Dosya No|Talimat No|Esas No|Esas)[\s:]*([\d]{4}\/[\d]+)/i);
        if (caseMatch) caseNo = caseMatch[1];
    }

    // Hakım Adı (Genelde meta'da olmaz ama fallbackte bulabiliriz)
    let summaryExtra = '';
    const judgeMatch = plainText.match(/(?:HAKİM|Hakim)[\s:]*([A-Za-zÇÖĞÜŞİçöğüşı\s]+?)(?:[\d]|$)/);
    if (judgeMatch) {
         summaryExtra = `Hakim: ${judgeMatch[1].trim()}`;
    }

    // İlk birkaç meta bilgisinden özet
    const vals = Object.values(meta).filter(v => v && v.length > 0);
    let summary = vals.slice(0, 3).join(' · ');
    
    // Eğer summary yoksa fallback'ten üret
    if (!summary && (courtName || caseNo || summaryExtra)) {
        summary = [courtName, caseNo, summaryExtra].filter(Boolean).join(' · ');
    }

    return { dateStr, courtName, caseNo, summary };
}

/**
 * Dosyaları sıralar
 */
export function sortFiles(files: UYAPFile[], sortBy: SortField, sortOrder: SortOrder): UYAPFile[] {
    const sorted = [...files].sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'name') {
            cmp = a.fileName.localeCompare(b.fileName, 'tr');
        } else if (sortBy === 'date') {
            const aInfo = extractInfo(a);
            const bInfo = extractInfo(b);
            cmp = aInfo.dateStr.localeCompare(bInfo.dateStr);
        } else if (sortBy === 'loadedAt') {
            cmp = a.loadedAt.getTime() - b.loadedAt.getTime();
        }
        return sortOrder === 'asc' ? cmp : -cmp;
    });
    return sorted;
}

/**
 * Tüm dosyalarda metadata + içerik üzerinde arama yapar.
 * Her dosya için eşleşme bilgisi döner.
 */
export interface SearchMatch {
    fileId: string;
    fileName: string;
    matches: { field: string; value: string; type: 'meta' | 'content' | 'table' }[];
}

export function searchFiles(files: UYAPFile[], query: string): SearchMatch[] {
    if (!query || query.trim().length < 2) return [];
    const q = query.toLowerCase().trim();
    const results: SearchMatch[] = [];

    for (const file of files) {
        const matches: SearchMatch['matches'] = [];

        // 1. Global metadata'da ara
        for (const [key, val] of Object.entries(file.decodedData.metadata_global)) {
            if (
                key.toLowerCase().includes(q) ||
                (val && val.toLowerCase().includes(q))
            ) {
                matches.push({ field: key, value: val || '', type: 'meta' });
            }
        }

        // 2. Tablo verilerinde ara
        for (const [tableName, rows] of Object.entries(file.decodedData.metadata_tables)) {
            for (const row of rows) {
                for (const [col, val] of Object.entries(row)) {
                    if (val && val.toLowerCase().includes(q)) {
                        matches.push({ field: `${tableName}.${col}`, value: val, type: 'table' });
                    }
                }
            }
        }

        // 3. Render edilmiş HTML içeriğinde (düz metin olarak) ara
        const plainText = file.decodedData.html_rendered.replace(/<[^>]+>/g, ' ').toLowerCase();
        if (plainText.includes(q)) {
            // İlk eşleşme pozisyonunun etrafından bir snippet çıkar
            const pos = plainText.indexOf(q);
            const start = Math.max(0, pos - 40);
            const end = Math.min(plainText.length, pos + q.length + 40);
            const snippet = '...' + plainText.substring(start, end).trim() + '...';
            matches.push({ field: 'İçerik', value: snippet, type: 'content' });
        }

        if (matches.length > 0) {
            results.push({ fileId: file.id, fileName: file.fileName, matches });
        }
    }

    return results;
}

/** Benzersiz ID üretir */
export function generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}
