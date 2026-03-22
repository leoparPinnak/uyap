import pako from 'pako';
import JSZip from 'jszip';

export interface DecodedData {
    html_rendered: string;
    raw_xml: string;
    metadata_global: Record<string, string>;
    metadata_tables: Record<string, Record<string, string>[]>;
}

const MAGIC_BYTES: number[][] = [
    [0x78, 0x9c],
    [0x78, 0xda],
    [0x78, 0x01],
];

// ============================================================
// YARDIMCI FONKSİYONLAR
// ============================================================

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function unescapeHtml(text: string): string {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return doc.documentElement.textContent || '';
}

/**
 * Java ARGB integer → CSS rgb() string
 * Ör: -4194304 → 0xFFC00000 → rgb(192,0,0)
 *     -196608  → 0xFFFD0000 → rgb(253,0,0)
 *     -16777216 → 0xFF000000 → rgb(0,0,0)
 */
function javaColorToCSS(val: number): string {
    // Java uses signed 32-bit int for Color.getRGB()
    // Convert to unsigned, then extract RGB
    const unsigned = (val >>> 0) & 0xFFFFFF;
    const r = (unsigned >> 16) & 0xFF;
    const g = (unsigned >> 8) & 0xFF;
    const b = unsigned & 0xFF;
    return `rgb(${r},${g},${b})`;
}

// ============================================================
// STİL SİSTEMİ
// ============================================================

interface StyleProps {
    size?: string;
    family?: string;
    bold?: string;
    italic?: string;
    underline?: string;
    foreground?: string;
    Alignment?: string;
    SpaceAbove?: string;
    SpaceBelow?: string;
    LineSpacing?: string;
    LeftIndent?: string;
    RightIndent?: string;
    FirstLineIndent?: string;
    Hanging?: string;
    resolver?: string;
    [key: string]: string | undefined;
}

function parseStyles(root: Element): Map<string, StyleProps> {
    const stylesMap = new Map<string, StyleProps>();
    const stylesNode = root.querySelector('styles');
    if (!stylesNode) return stylesMap;

    for (const style of Array.from(stylesNode.querySelectorAll('style'))) {
        const name = style.getAttribute('name') || '';
        if (!name) continue;
        const props: StyleProps = {};
        for (const attr of Array.from(style.attributes)) {
            if (attr.name !== 'name' && attr.name !== 'description' && attr.name !== 'FONT_ATTRIBUTE_KEY') {
                props[attr.name] = attr.value;
            }
        }
        stylesMap.set(name, props);
    }
    return stylesMap;
}

/**
 * Cascade style resolution:
 *   element attrs > resolver style > hvl-default > hardcoded defaults
 */
function resolveAttr(
    attrName: string,
    element: Element,
    stylesMap: Map<string, StyleProps>,
    defaultVal: string
): string {
    // 1. Element'in kendi attribute'u
    const elVal = element.getAttribute(attrName);
    if (elVal !== null && elVal !== '') return elVal;

    // 2. Element'in resolver'ı üzerinden style
    const resolverName = element.getAttribute('resolver');
    if (resolverName && stylesMap.has(resolverName)) {
        const style = stylesMap.get(resolverName)!;
        if (style[attrName] !== undefined && style[attrName] !== '') return style[attrName]!;
        // 2b. Style'ın kendi resolver'ı (chain)
        if (style.resolver && stylesMap.has(style.resolver)) {
            const parentStyle = stylesMap.get(style.resolver)!;
            if (parentStyle[attrName] !== undefined && parentStyle[attrName] !== '') return parentStyle[attrName]!;
        }
    }

    // 3. hvl-default fallback
    if (stylesMap.has('hvl-default')) {
        const hvl = stylesMap.get('hvl-default')!;
        if (hvl[attrName] !== undefined && hvl[attrName] !== '') return hvl[attrName]!;
    }

    // 4. Hardcoded default
    return defaultVal;
}

// ============================================================
// ANA DECODE FONKSİYONU
// ============================================================

export async function decodeUYAPFile(fileBuffer: ArrayBuffer): Promise<DecodedData> {
    const data = new Uint8Array(fileBuffer);
    let xmlData: Uint8Array | null = null;

    // 1. ZIP kontrolü — PK\x03\x04 imzasını ara
    const pkSignature = [0x50, 0x4b, 0x03, 0x04];
    let pkOffset = -1;
    for (let i = 0; i < data.length - 4; i++) {
        if (data[i] === pkSignature[0] && data[i + 1] === pkSignature[1] &&
            data[i + 2] === pkSignature[2] && data[i + 3] === pkSignature[3]) {
            pkOffset = i;
            break;
        }
    }

    if (pkOffset !== -1) {
        try {
            const zipSlice = data.slice(pkOffset);
            const zip = await JSZip.loadAsync(zipSlice);
            const contentXml = zip.file('content.xml');
            if (contentXml) {
                xmlData = new Uint8Array(await contentXml.async('arraybuffer'));
            }
        } catch {
            // ZIP açılamadı, zlib dene
        }
    }

    // 2. Zlib kontrolü
    if (!xmlData) {
        for (let i = 0; i < data.length - 1; i++) {
            const matchesMagic = MAGIC_BYTES.some(
                (mb) => data[i] === mb[0] && data[i + 1] === mb[1]
            );
            if (matchesMagic) {
                try {
                    const decompressed = pako.inflate(data.slice(i));
                    const tempStr = new TextDecoder('utf-8').decode(decompressed).toLowerCase();
                    if (tempStr.includes('<template') || tempStr.includes('<uyap') || tempStr.includes('<icerik')) {
                        xmlData = decompressed;
                        break;
                    }
                } catch {
                    continue;
                }
            }
        }
    }

    if (!xmlData) {
        throw new Error('Dosya okunamadı. Geçerli bir UYAP formatı bulunamadı.');
    }

    const xmlStr = new TextDecoder('utf-8').decode(xmlData);

    // 3. XML Parse
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlStr, 'text/xml');

    const parseError = doc.querySelector('parsererror');
    if (parseError) {
        throw new Error('XML dosya yapısı bozuk.');
    }

    const root = doc.documentElement;

    // ============================================================
    // RAWTEXT ÇIKARTIMI (CDATA)
    // ============================================================
    // DOMParser \r\n → \n normalize eder, bu UYAP'ın startOffset/length hesaplarını bozar.
    // Bu yüzden rawText'i doğrudan XML string'inden regex ile çıkarıyoruz.
    const cdataMatch = xmlStr.match(/<content><!\[CDATA\[([\s\S]*?)\]\]><\/content>/);
    let rawText = '';
    if (cdataMatch) {
        rawText = cdataMatch[1];
    } else {
        // Fallback: <content>...</content> (CDATA olmadan)
        const contentMatch = xmlStr.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
        if (contentMatch) {
            rawText = contentMatch[1]
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&amp;/g, '&');
        } else {
            const rawTextNode = root.querySelector('content');
            rawText = rawTextNode?.textContent || '';
        }
    }

    // ============================================================
    // STİL HARİTASI
    // ============================================================
    const stylesMap = parseStyles(root);

    // ============================================================
    // METADATA AYRIŞTIRMASI
    // ============================================================
    const dataDict: Record<string, string> = {};
    const tablesData: Record<string, Record<string, string>[]> = {};
    const dataNode = root.querySelector('data');

    if (dataNode) {
        for (const child of Array.from(dataNode.children)) {
            if (child.children.length > 0) {
                // Tablo verisi
                const tName = child.tagName;
                const tRows: Record<string, string>[] = [];
                for (const rowNode of Array.from(child.querySelectorAll('rowXc'))) {
                    const rowDict: Record<string, string> = {};
                    for (const col of Array.from(rowNode.children)) {
                        rowDict[col.tagName] = col.textContent || '';
                    }
                    tRows.push(rowDict);
                }
                tablesData[tName] = tRows;
            } else if (child.tagName !== 'webID') {
                dataDict[child.tagName] = child.textContent || '';
            }
        }
    }

    // Fallback metadata extraction via Regex (data bloğu yoksa)
    if (Object.keys(dataDict).length === 0 && rawText) {
        const dateMatch = rawText.match(/(?:Duruşma Tar|Tarih|DURUŞMA TARİHİ)[\s:]*(\d{2}[\/.-]\d{2}[\/.-]\d{4})/i);
        if (dateMatch) {
            dataDict['durusmaTarihi'] = dateMatch[1];
            dataDict['yaziTarihi'] = dateMatch[1];
        }
        const courtMatch = rawText.match(/T\.C\.[\s\r\n]+([A-Za-zÇÖĞÜŞİçöğüşı0-9\s.\-]+?MAHKEMESİ)/i);
        if (courtMatch) {
            const cName = courtMatch[1].replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
            dataDict['mahkemeAdi'] = cName;
        }
        const caseMatch = rawText.match(/(?:Dosya No|Talimat No|Esas No|TALİMAT NO)[\s:]*(\d{4}\/\d+)/i);
        if (caseMatch) {
            dataDict['talimatNo'] = caseMatch[1];
            dataDict['dosyaNo'] = caseMatch[1];
        }
        const judgeMatch = rawText.match(/(?:HAKİM|Hakim)[\s:]+([A-Za-zÇÖĞÜŞİçöğüşı\s]+?)(?:\d|$)/i);
        if (judgeMatch) dataDict['hakimAdiSoyadi'] = judgeMatch[1].trim();
        const clerkMatch = rawText.match(/(?:KATİP|Katip)[\s:]+([A-Za-zÇÖĞÜŞİçöğüşı\s]+?)(?:\d|$)/i);
        if (clerkMatch) dataDict['katipAdiSoyadi'] = clerkMatch[1].trim();
    }

    // ============================================================
    // RENDER MOTORU
    // ============================================================
    const elementsNode = root.querySelector('elements');

    // Sayfa kenar boşlukları
    const pageFormat = root.querySelector('pageFormat');
    const pageLeftMargin = parseFloat(pageFormat?.getAttribute('leftMargin') || '42');
    const pageRightMargin = parseFloat(pageFormat?.getAttribute('rightMargin') || '42');
    const pageTopMargin = parseFloat(pageFormat?.getAttribute('topMargin') || '42');

    let htmlOutput = `<div style="
        line-height: 1.5;
        color: black;
        font-family: 'Times New Roman', serif;
        font-size: 12pt;
        padding: ${pageTopMargin * 0.75}px ${pageRightMargin * 0.75}px 20px ${pageLeftMargin * 0.75}px;
        max-width: 210mm;
        margin: 0 auto;
        background: white;
    ">`;

    // --- INLINE ELEMENT RENDER ---
    function buildInlineStyle(el: Element): string {
        const size = resolveAttr('size', el, stylesMap, '12');
        const family = resolveAttr('family', el, stylesMap, 'Times New Roman');
        const bold = resolveAttr('bold', el, stylesMap, 'false');
        const italic = resolveAttr('italic', el, stylesMap, 'false');
        const underline = resolveAttr('underline', el, stylesMap, 'false');
        const foreground = el.getAttribute('foreground');

        let style = `font-size: ${size}pt; font-family: '${family}', serif;`;
        if (bold === 'true') style += ' font-weight: bold;';
        if (italic === 'true') style += ' font-style: italic;';
        if (underline === 'true') style += ' text-decoration: underline;';
        if (foreground && foreground !== '-16777216' && foreground !== '-13421773') {
            // -16777216 = siyah (varsayılan), atla
            style += ` color: ${javaColorToCSS(parseInt(foreground, 10))};`;
        }
        return style;
    }

    // --- PARAGRAF RENDER ---
    function renderParagraph(pNode: Element, currentData: Record<string, string>): string {
        const alignments: Record<string, string> = {
            '0': 'left', '1': 'center', '2': 'right', '3': 'justify'
        };

        const align = resolveAttr('Alignment', pNode, stylesMap, '0');
        const spaceAbove = parseFloat(resolveAttr('SpaceAbove', pNode, stylesMap, '0'));
        const spaceBelow = parseFloat(resolveAttr('SpaceBelow', pNode, stylesMap, '0'));
        const leftIndent = parseFloat(resolveAttr('LeftIndent', pNode, stylesMap, '0'));
        const rightIndent = parseFloat(resolveAttr('RightIndent', pNode, stylesMap, '0'));
        const firstLineIndent = parseFloat(resolveAttr('FirstLineIndent', pNode, stylesMap, '0'));
        const hanging = parseFloat(resolveAttr('Hanging', pNode, stylesMap, '0'));
        const lineSpacing = parseFloat(resolveAttr('LineSpacing', pNode, stylesMap, '0'));

        let pStyle = `text-align: ${alignments[align] || 'left'};`;
        pStyle += ` white-space: pre-wrap;`;
        pStyle += ` min-height: 1.2em;`;
        pStyle += ` margin: 0;`;

        if (spaceAbove > 0) pStyle += ` padding-top: ${spaceAbove}pt;`;
        if (spaceBelow > 0) pStyle += ` padding-bottom: ${spaceBelow}pt;`;
        if (leftIndent > 0) pStyle += ` margin-left: ${leftIndent}pt;`;
        if (rightIndent > 0) pStyle += ` margin-right: ${rightIndent}pt;`;
        if (firstLineIndent > 0) pStyle += ` text-indent: ${firstLineIndent}pt;`;
        if (hanging > 0) {
            pStyle += ` padding-left: ${hanging}pt; text-indent: -${hanging}pt;`;
        }
        if (lineSpacing > 0) {
            pStyle += ` line-height: ${1.0 + lineSpacing * 0.1};`;
        }

        let pHtml = `<div style="${pStyle}">`;
        let lastOffset = -1;
        let hasContent = false;

        for (const el of Array.from(pNode.children)) {
            const tagName = el.tagName;

            if (tagName === 'image') {
                // Base64 PNG image
                const imageData = el.getAttribute('imageData');
                if (imageData) {
                    const cleanData = imageData.replace(/\s/g, '');
                    pHtml += `<img src="data:image/png;base64,${cleanData}" style="vertical-align: middle; max-height: 40px;" />`;
                    hasContent = true;
                }
                // Update offset tracking
                const start = parseInt(el.getAttribute('startOffset') || '-1', 10);
                const length = parseInt(el.getAttribute('length') || '0', 10);
                if (start !== -1 && length > 0) lastOffset = Math.max(lastOffset, start + length);
                continue;
            }

            if (!['content', 'field', 'space', 'tab'].includes(tagName)) continue;

            const start = parseInt(el.getAttribute('startOffset') || '-1', 10);
            const length = parseInt(el.getAttribute('length') || '0', 10);

            let text = '';
            let shouldRender = true;

            if (start !== -1 && length > 0) {
                // Offset tabanlı metin çıkartımı
                if (start < lastOffset) {
                    shouldRender = false;
                } else {
                    // FIELD ise: önce <data> bloğundan gerçek değeri al
                    if (tagName === 'field') {
                        const fName = el.getAttribute('fieldName') || '';
                        const dataValue = currentData[fName];
                        if (dataValue !== undefined && dataValue !== '') {
                            text = dataValue;

                            // Embedded HTML table in field value
                            if (text.includes('<table>') || text.includes('&lt;table')) {
                                const tempDiv = document.createElement('div');
                                tempDiv.innerHTML = text.includes('&lt;') ? unescapeHtml(text) : text;
                                pHtml += tempDiv.innerHTML;
                                hasContent = true;
                                lastOffset = start + length;
                                continue;
                            }
                        } else {
                            // data'da yoksa rawText'ten oku (placeholder)
                            text = rawText.substring(start, start + length);
                        }
                    } else {
                        text = rawText.substring(start, start + length);
                    }
                    lastOffset = start + length;
                }
            } else if (tagName === 'field') {
                const fName = el.getAttribute('fieldName') || '';
                text = currentData[fName] || '';

                // Embedded HTML table in field value
                if (text && (text.includes('<table>') || text.includes('&lt;table'))) {
                    const tempDiv = document.createElement('div');
                    tempDiv.innerHTML = text.includes('&lt;') ? unescapeHtml(text) : text;
                    pHtml += tempDiv.innerHTML;
                    hasContent = true;
                    continue;
                }
            } else if (tagName === 'space') {
                const l = parseInt(el.getAttribute('length') || '1', 10);
                text = ' '.repeat(l);
            } else if (tagName === 'tab') {
                text = '\t';
            }

            if (shouldRender && text) {
                const inlineStyle = buildInlineStyle(el);
                // \n karakterlerini düzgün <br> ile değiştir (pre-wrap zaten boşlukları korur)
                const displayText = escapeHtml(text);
                pHtml += `<span style="${inlineStyle}">${displayText}</span>`;
                hasContent = true;
            }
        }

        // Boş paragraf ise en az bir boş satır bırak
        if (!hasContent) {
            pHtml += '<br>';
        }

        pHtml += '</div>';
        return pHtml;
    }

    // --- TABLO RENDER ---
    function renderRow(rowNode: Element, currentData: Record<string, string>, colWidths: string[], hasBorder: boolean): string {
        let rHtml = '<tr>';
        const cells = Array.from(rowNode.querySelectorAll(':scope > cell'));
        for (let i = 0; i < cells.length; i++) {
            const cellNode = cells[i];
            const width = colWidths[i] ? `width: ${colWidths[i]}px;` : '';
            const border = hasBorder ? 'border: 1px solid #666;' : 'border: none;';
            rHtml += `<td style="${border} padding: 4px 6px; vertical-align: top; ${width}">`;
            for (const pNode of Array.from(cellNode.querySelectorAll(':scope > paragraph'))) {
                rHtml += renderParagraph(pNode, currentData);
            }
            rHtml += '</td>';
        }
        rHtml += '</tr>';
        return rHtml;
    }

    function renderTable(tableNode: Element): string {
        const tName = tableNode.getAttribute('tableName') || '';
        const tData = tablesData[tName] || [];
        const colSpans = (tableNode.getAttribute('columnSpans') || '').split(',').filter(Boolean);
        const borderType = tableNode.getAttribute('border') || 'borderNone';
        const hasBorder = borderType === 'borderCell';

        const borderStyle = hasBorder ? 'border: 1px solid #666;' : 'border: none;';
        let tHtml = `<table style="width: 100%; border-collapse: collapse; margin: 8px 0; table-layout: ${colSpans.length > 0 ? 'fixed' : 'auto'}; ${borderStyle}">`;

        for (const rowNode of Array.from(tableNode.querySelectorAll(':scope > row'))) {
            let isDynamic = false;
            if (tData.length > 0) {
                for (const fieldNode of Array.from(rowNode.querySelectorAll('field'))) {
                    const fn = fieldNode.getAttribute('fieldName') || '';
                    if (fn in tData[0]) {
                        isDynamic = true;
                        break;
                    }
                }
            }

            if (isDynamic && tData.length > 0) {
                for (const rowDict of tData) {
                    const mergedData = { ...dataDict, ...rowDict };
                    tHtml += renderRow(rowNode, mergedData, colSpans, hasBorder);
                }
            } else {
                tHtml += renderRow(rowNode, dataDict, colSpans, hasBorder);
            }
        }

        tHtml += '</table>';
        return tHtml;
    }

    // --- HEADER RENDER ---
    function renderHeader(): string {
        const headerNode = elementsNode?.querySelector(':scope > header');
        if (!headerNode) return '';

        const bg = headerNode.getAttribute('background');
        const fg = headerNode.getAttribute('foreground');

        let hStyle = 'padding: 4px 0; margin-bottom: 8px; border-bottom: 1px solid #ccc;';
        if (fg) {
            hStyle += ` color: ${javaColorToCSS(parseInt(fg, 10))};`;
        }
        if (bg && bg !== '-1') {
            hStyle += ` background: ${javaColorToCSS(parseInt(bg, 10))};`;
        }

        let hHtml = `<div style="${hStyle}">`;
        for (const pNode of Array.from(headerNode.querySelectorAll(':scope > paragraph'))) {
            hHtml += renderParagraph(pNode, dataDict);
        }
        hHtml += '</div>';
        return hHtml;
    }

    // --- FOOTER RENDER ---
    function renderFooter(): string {
        const footerNode = elementsNode?.querySelector(':scope > footer');
        if (!footerNode) return '';

        const fg = footerNode.getAttribute('foreground');
        let fStyle = 'padding: 4px 0; margin-top: 16px; border-top: 1px solid #ccc; font-size: 10pt;';
        if (fg) {
            fStyle += ` color: ${javaColorToCSS(parseInt(fg, 10))};`;
        }

        // Page number info
        const pageNumSpec = footerNode.getAttribute('pageNumber-spec');
        const pageNumSize = footerNode.getAttribute('pageNumber-fontSize') || '11';
        const pageNumFace = footerNode.getAttribute('pageNumber-fontFace') || 'Arial';
        const pageNumSep = footerNode.getAttribute('pageNumber-seperator') || '/';

        let fHtml = `<div style="${fStyle}">`;
        // Paragraflar
        for (const pNode of Array.from(footerNode.querySelectorAll(':scope > paragraph'))) {
            fHtml += renderParagraph(pNode, dataDict);
        }
        // Sayfa numarası (simüle)
        if (pageNumSpec) {
            fHtml += `<div style="text-align: center; font-family: '${pageNumFace}', sans-serif; font-size: ${pageNumSize}pt; color: #999; margin-top: 4px;">1${pageNumSep}1</div>`;
        }
        fHtml += '</div>';
        return fHtml;
    }

    // ============================================================
    // ANA RENDER AKIŞI
    // ============================================================

    // Header (varsa)
    htmlOutput += renderHeader();

    if (elementsNode) {
        for (const element of Array.from(elementsNode.children)) {
            if (element.tagName === 'paragraph') {
                htmlOutput += renderParagraph(element, dataDict);
            } else if (element.tagName === 'table') {
                htmlOutput += renderTable(element);
            }
            // header ve footer zaten ayrı render ediliyor, skip
        }
    }

    // Footer (varsa)
    htmlOutput += renderFooter();

    htmlOutput += '</div>';

    return {
        html_rendered: htmlOutput,
        raw_xml: xmlStr,
        metadata_global: dataDict,
        metadata_tables: tablesData,
    };
}
