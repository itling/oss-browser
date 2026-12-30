'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');
const S3 = require('../node/s3');

const chunk = 8 * 1024 * 1024;
const data = Buffer.concat([1, 2, 3, 4, 5].map(i => Buffer.alloc(i === 5 ? 149 : chunk, i)));
const ranges = [];
let etag = '"original"';
let mode = '';
let peak = 0;
let active = 0;
const server = http.createServer((req, res) => {
  if (req.headers.host.endsWith('amazonaws.com')) {
    assert.strictEqual(req.headers.host, 'sample.s3.eu-west-1.amazonaws.com');
    assert.strictEqual(req.headers['x-amz-security-token'], 'temporary');
    assert.ok(req.headers.authorization.includes('/eu-west-1/s3/'));
  }
  res.setHeader('ETag', etag);
  if (req.method === 'HEAD') {
    res.setHeader('Content-Length', data.length);
    return res.end();
  }
  assert.strictEqual(req.headers['if-match'], etag);
  const [, start, end] = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range).map(Number);
  ranges.push(start / chunk);
  assert.strictEqual(end, Math.min(data.length, start + chunk) - 1);
  if (mode === 'changed') return res.writeHead(412).end();
  if (mode === 'ignored') return res.end('ignored');
  const first = mode === 'wrong' ? start + 1 : start;
  res.writeHead(206, { 'Content-Range': 'bytes ' + first + '-' + end + '/' + data.length,
    'Content-Length': end - start + 1 });
  active++;
  peak = Math.max(peak, active);
  const timer = setTimeout(() => {
    if (mode === 'short') { res.write(data.slice(start, start+13)); return res.destroy(); }
    res.end(data.slice(start,end+1));
  }, mode === 'pause' && start ? 400 : 15);
  res.on('close', () => { clearTimeout(timer); active--; });
});

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's3-ranges-'));
  const file = path.join(dir, 'result.bin');
  fs.writeFileSync(file, 'untouched');
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const config = { provider:'minio', id:'test', secret:'never-persist-me', endpoint:'http://127.0.0.1:'+server.address().port };
  const open = (account=config) => new S3(account).downloads(dir);
  try {
    const initial = open();
    mode = 'pause';
    await assert.rejects(initial.download('sample','large file',file, () => {
      if (initial.jobs[0].done >= chunk) initial.pause();
    }), {code:'Paused'});
    assert.strictEqual(initial.jobs[0].done, chunk);
    assert.strictEqual(peak, 3);
    assert.strictEqual(fs.readFileSync(file,'utf8'),'untouched');
    assert.ok(!fs.readFileSync(initial.filename,'utf8').includes(config.secret));
    assert.strictEqual(open({...config, id:'other'}).jobs.length,0);
    const queue = open();
    const job = queue.jobs[0];
    etag = '"another"';
    await assert.rejects(queue.run(job), {code:'RemoteChanged'});
    etag = '"original"';
    for (mode of ['ignored', 'wrong', 'changed', 'short']) {
      await assert.rejects(queue.run(job));
      assert.strictEqual(fs.readFileSync(file,'utf8'),'untouched');
      assert.strictEqual(job.done,chunk);
    }
    mode = '';
    ranges.length = 0;
    await queue.run(job);
    assert.deepStrictEqual(ranges.sort(),[1,2,3,4]);
    assert.ok(data.equals(fs.readFileSync(file)));
    assert.strictEqual(open().jobs.length,0);

    mode = 'pause';
    await assert.rejects(queue.download('sample','large file',file, () => {
      if (queue.jobs[0].done >= chunk) queue.pause();
    }), {code:'Paused'});
    const next = queue.jobs[0];
    const tmp = queue.partial(next);
    const fd = fs.openSync(tmp,'r+');
    fs.writeSync(fd,Buffer.from('x'),0,1,0);
    fs.closeSync(fd);
    ranges.length = 0;
    mode = '';
    await queue.run(next);
    assert.ok(ranges.includes(0));
    assert.ok(data.equals(fs.readFileSync(file)));

    mode = 'pause';
    await assert.rejects(queue.download('sample','large file',file, () => {
      if (queue.jobs[0].done >= chunk) queue.pause();
    }), {code:'Paused'});
    const last = queue.jobs[0];
    fs.writeFileSync(file,'new local file');
    await assert.rejects(queue.run(last),{code:'DestinationChanged'});
    await queue.discard(last);
    assert.ok(!fs.existsSync(queue.partial(last)));
    assert.strictEqual(fs.readFileSync(file,'utf8'),'new local file');
    assert.strictEqual(open().jobs.length,0);
    // Exercise AWS regional URLs without using a cloud account or DNS.
    const original = https.request;
    try {
      mode = '';
      ranges.length = 0;
      https.request = (opts, cb) => http.request({
        ...opts, protocol:'http:', hostname:'127.0.0.1', port:server.address().port
      }, cb);
      const aws = open({...config, provider:'aws', region:'eu-west-1', stoken:'temporary'});
      await aws.download('sample','large file',file);
      assert.deepStrictEqual(ranges.sort(),[0,1,2,3,4]);
      assert.ok(data.equals(fs.readFileSync(file)));
    } finally { https.request = original; }
    console.log('Range downloads: concurrency, restart, changed objects, broken responses, local verification and cancellation passed');
  } finally {
    server.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
