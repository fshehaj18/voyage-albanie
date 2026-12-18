import {readFile} from 'node:fs/promises';
const report=JSON.parse(await readFile(new URL('header/comparison.json',import.meta.url),'utf8'));
for(const name of ['original','local'])console.log(name,report[name][390].menu);
