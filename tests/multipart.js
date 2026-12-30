'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const http = require('http');
const S3 = require('../node/s3');
const Uploads = require('../node/s3/uploads');

const MiB = 1024 * 1024;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oss-multipart-'));
const file = path.join(dir, 'sample.bin');
const parts = new Map();
const sent = [];
let completed, aborted = false, rejectCompletion = false;
const server = http.createServer((req, res) => {
  const params = new URL(req.url, 'http://localhost').searchParams;
  assert.ok(req.headers.authorization.startsWith('AWS4-HMAC-SHA256 '));
  if (params.has('uploads')) {
    return res.end('<InitiateMultipartUploadResult><UploadId>id+/=</UploadId></InitiateMultipartUploadResult>');
  }
  assert.strictEqual(params.get('uploadId'), 'id+/=');
  if (req.method === 'GET') {
    const marker = Number(params.get('part-number-marker'));
    const left = [...parts.keys()].sort().filter(n => n > marker);
    const n = left[0];
    const item = n ? '<Part><PartNumber>'+n+'</PartNumber><ETag>"tag'+n+'"</ETag><Size>'+parts.get(n).length+'</Size></Part>' : '';
    res.end('<ListPartsResult>'+item+'<IsTruncated>'+(left.length > 1)+'</IsTruncated><NextPartNumberMarker>'+n+'</NextPartNumberMarker></ListPartsResult>');
  } else if (req.method === 'PUT') {
    const n = Number(params.get('partNumber'));
    sent.push(n);
    const buffers = [];
    req.on('data', d => buffers.push(d));
    req.on('end', () => {
      parts.set(n, Buffer.concat(buffers));
      res.setHeader('ETag','"tag'+n+'"');
      res.end();
    });
  } else if (req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      if (rejectCompletion) return res.end('  <Error><Code>InvalidPart</Code></Error>');
      completed = body;
      res.end('<CompleteMultipartUploadResult><ETag>done</ETag></CompleteMultipartUploadResult>');
    });
  } else {
    assert.strictEqual(req.method,'DELETE');
    aborted = true;
    res.writeHead(204).end();
  }
});

async function run() {
  await new Promise(r => server.listen(0, '127.0.0.1',r));
  const account = { provider:'minio', endpoint:'http://127.0.0.1:'+server.address().port, id:'test-key', secret:'never-save-this' };
  const open = (profile = 'A') => new Uploads(new S3(account), dir, profile);
  const source = Buffer.concat([Buffer.alloc(8*MiB,1),Buffer.alloc(8*MiB,2),Buffer.alloc(15,3)]);
  fs.writeFileSync(file, source);
  let queue = open();
  const [job] = queue.add('example', 'dir/', [file]);
  assert.strictEqual(job.partSize,8*MiB);
  assert.throws(() => queue.add('example', 'dir/', [file]), {code:'UploadExists'});
  assert.strictEqual(open('B').jobs.length,0);
  await assert.rejects(queue.run(job, () => {
    if (job.done === 8*MiB) queue.pause();
  }), {code:'Paused'});
  assert.strictEqual(parts.size,1);
  assert.ok(!completed);
  assert.ok(!fs.readFileSync(queue.filename,'utf8').includes(account.secret));
  queue = open();
  const resumed = queue.jobs[0];
  assert.strictEqual(resumed.uploadId,'id+/=');
  sent.length = 0;
  const missing = [1,2,3].filter(n => !parts.has(n));
  rejectCompletion = true;
  await assert.rejects(queue.run(resumed), {code:'InvalidPart'});
  assert.deepStrictEqual(sent, missing);
  assert.strictEqual(open().jobs.length,1);
  rejectCompletion = false;
  parts.delete(2);
  sent.length = 0;
  await queue.run(resumed);
  assert.deepStrictEqual(sent,[2]);
  assert.ok(completed.includes('<PartNumber>1</PartNumber>'));
  assert.ok(completed.indexOf('tag2') < completed.indexOf('tag3'));
  assert.ok(Buffer.concat([parts.get(1),parts.get(2),parts.get(3)]).equals(source));
  assert.strictEqual(open().jobs.length,0);
  // Simulate a file over the previous 5 GiB limit without allocating it.
  const realStat = fs.statSync;
  try {
    fs.statSync = f => f === file ? Object.assign(realStat(f), { size: 100000 * MiB }) : realStat(f);
    const [huge] = queue.add('example', 'huge/', [file]);
    assert.strictEqual(huge.partSize, 10 * MiB);
    assert.ok(Math.ceil(huge.size / huge.partSize) <= 10000);
    await queue.discard(huge);
  } finally { fs.statSync = realStat; }
  const [changed] = queue.add('example','',[file]);
  await assert.rejects(queue.run(changed, () => queue.pause()), {code:'Paused'});
  fs.appendFileSync(file,'x');
  const reopened = open();
  await assert.rejects(reopened.run(reopened.jobs[0]), {code:'SourceChanged'});
  await queue.discard(changed);
  assert.ok(aborted);
  assert.strictEqual(open().jobs.length,0);
  console.log('Multipart restart, reconciliation, pagination, 200 error, source guard and abort passed');
}
run().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>{
  server.close();
  fs.rmSync(dir,{recursive:true,force:true});
});
