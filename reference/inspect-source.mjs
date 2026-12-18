import {writeFile} from 'node:fs/promises';
const html = await fetch('https://voyage-albanie.al/').then(r=>r.text());
await writeFile(new URL('home.html',import.meta.url),html);
console.log('Scripts', [...html.matchAll(/<script[^>]*src=["']([^"']+)/g)].map(m=>m[1]));
console.log('Links', [...new Set([...html.matchAll(/<a[^>]*href=["']([^"']+)/g)].map(m=>m[1]))]);
console.log('Forms', [...html.matchAll(/<form[\s\S]*?<\/form>/g)].map(m=>m[0].slice(0,1800)));
