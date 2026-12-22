import http from 'node:http';
import assert from 'node:assert/strict';
import {brotliDecompressSync,gunzipSync} from 'node:zlib';
const origin=process.env.SITE_URL||'http://127.0.0.1:4176';
async function request(path,headers={},method='GET'){
  return new Promise((resolve,reject)=>{
    const req=http.request(new URL(path,origin),{headers,method},async res=>{
      const chunks=[];for await(const chunk of res)chunks.push(chunk);
      resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)});
    });req.on('error',reject);req.end();
  });
}
const plain=await request('/');assert.equal(plain.status,200);assert.equal(plain.headers['cache-control'],'no-cache');
for(const [encoding,decode] of [['br',brotliDecompressSync],['gzip',gunzipSync]]){
  const response=await request('/',{'Accept-Encoding':encoding});
  assert.equal(response.headers['content-encoding'],encoding);assert.equal(response.headers.vary,'Accept-Encoding');
  assert.deepEqual(decode(response.body),plain.body);assert(response.body.length<plain.body.length/2);
  const head=await request('/',{'Accept-Encoding':encoding},'HEAD');
  assert.equal(head.body.length,0);assert.equal(head.headers['content-length'],response.headers['content-length']);
}
const disabled=await request('/',{'Accept-Encoding':'br;q=0,gzip;q=0'});assert.equal(disabled.headers['content-encoding'],undefined);
const cached=await request('/',{'If-None-Match':plain.headers.etag});assert.equal(cached.status,304);assert.equal(cached.body.length,0);
const generated=plain.body.toString().match(/\/assets\/perf-[\w.-]+\.webp/)?.[0];assert(generated);
const image=await request(generated);assert.equal(image.headers['content-type'],'image/webp');assert.match(image.headers['cache-control'],/max-age=31536000, immutable/);
const script=await request('/local.js');assert.equal(script.headers['cache-control'],'public, max-age=3600');
assert.equal((await request('/reference/image-variants.json')).status,404);
assert.equal((await request('/.data/requests.jsonl')).status,404);
console.log('Passed: Brotli/gzip equivalence, HEAD lengths, q=0, ETag 304, immutable generated images, revalidatable scripts and private files.');
