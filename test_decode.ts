import * as fs from 'fs';
import { JSDOM } from 'jsdom';
const dom = new JSDOM();
(global as any).DOMParser = dom.window.DOMParser;
(global as any).document = dom.window.document;
(global as any).TextDecoder = require('util').TextDecoder;

import { decodeUYAPFile } from './src/services/uyapDecoder';

async function test() {
    const buf = fs.readFileSync('/Users/met/uyap/incelenecek/meta_veri_gözükmüyor.udf');
    const result = await decodeUYAPFile(buf.buffer);
    console.log("HTML Rendered Length:", result.html_rendered.length);
    console.log("HTML Preview (first 1000 chars):\n", result.html_rendered.substring(0, 1000));
}
test().catch(console.error);
