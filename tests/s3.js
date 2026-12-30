'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const S3 = require('../node/s3');

const config = { provider: 'aws', id: 'example', secret: 'test-only', region: 'eu-west-1', stoken: 'session' };
async function run() {
  const client = new S3(config);
  const url = new URL(client.link('my-test-bucket', '目录/a +#%.txt', 900));
  assert.strictEqual(url.host, 'my-test-bucket.s3.eu-west-1.amazonaws.com');
  assert.strictEqual(decodeURIComponent(url.pathname), '/目录/a +#%.txt');
  assert.strictEqual(url.searchParams.get('X-Amz-Security-Token'), 'session');
  assert.strictEqual(url.searchParams.get('X-Amz-Expires'), '900');
  assert.strictEqual(url.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
  assert.ok(!url.href.includes('test-only'));
  assert.throws(() => new S3({...config, provider: 'rustfs', endpoint: 'http://user:pass@host/'}));
  assert.throws(() => new S3({...config, provider: 'minio', endpoint: 'file:///tmp'}));
  assert.throws(() => new S3({...config, region: 'evil.example'}));
  const virtual = new S3({...config, provider: 'minio', pathStyle: false, endpoint: 'https://objects.example.org:9443'});
  assert.strictEqual(new URL(virtual.link('photos', 'a', 3600)).host, 'photos.objects.example.org:9443');
  const china = new S3({...config, region: 'cn-north-1'});
  assert.strictEqual(new URL(china.link('photos', 'a', 3600)).host, 'photos.s3.cn-north-1.amazonaws.com.cn');
  assert.strictEqual(new URL(client.link('with.dot', 'a', 3600)).pathname, '/with.dot/a');
  const requests = [];
  const server = http.createServer((req,res) => {
    requests.push(req.url);
    assert.ok(req.headers.authorization.startsWith('AWS4-HMAC-SHA256 '));
    if (req.headers.host === 's3.eu-west-1.amazonaws.com') {
      assert.strictEqual(req.url,'/?max-buckets=1000');
      return res.end('<ListAllMyBucketsResult><Buckets><Bucket><Name>example</Name><BucketRegion>eu-west-2</BucketRegion></Bucket></Buckets></ListAllMyBucketsResult>');
    }
    if (req.headers.host === 'example.s3.eu-west-2.amazonaws.com') {
      res.statusCode = 301;
      res.setHeader('x-amz-bucket-region','eu-central-1');
      res.setHeader('location','https://unexpected.invalid/');
      return res.end();
    }
    if (req.headers.host === 'example.s3.eu-central-1.amazonaws.com') {
      assert.ok(req.headers.authorization.includes('/eu-central-1/s3/'));
      return res.end('<ListBucketResult><Contents><Key>demo</Key><Size>5</Size></Contents></ListBucketResult>');
    }
    if (req.url.endsWith('/truncated')) {
      res.writeHead(200, {'Content-Length': '100', 'Connection': 'close'});
      return res.end('short');
    }
    if (req.url === '/') return res.end('<ListAllMyBucketsResult><Buckets><Bucket><Name>example</Name></Bucket></Buckets></ListAllMyBucketsResult>');
    if (req.url.includes('prefix=bad')) {res.statusCode=403;return res.end('<Error><Code>AccessDenied</Code></Error>');}
    if (req.url.includes('list-type=2')) return res.end('<ListBucketResult><CommonPrefixes><Prefix>dir/a/</Prefix></CommonPrefixes><Contents><Key>dir/file.txt</Key><Size>5</Size></Contents><NextContinuationToken>a+b=</NextContinuationToken></ListBucketResult>');
    if(req.method==='PUT') {let body='';req.on('data',d=>body+=d);req.on('end',()=>{assert.strictEqual(body,'hello');res.end();});return;}
    res.end('hello');
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oss-s3-test-'));
  try {
    // Keep AWS-shaped requests entirely local and verify regional retries.
    const original = https.request;
    try {
      https.request = (opts, cb) => http.request({...opts,protocol:'http:',hostname:'127.0.0.1',port:server.address().port},cb);
      assert.strictEqual((await client.list()).items[0].name,'example');
      assert.strictEqual((await client.list('example','')).items[0].name,'demo');
      assert.strictEqual(new URL(client.link('example','demo',900)).host,'example.s3.eu-central-1.amazonaws.com');
    } finally { https.request = original; }
    for(const provider of ['minio','rustfs','s3']) {
      const s = new S3({...config, provider, endpoint:'http://127.0.0.1:'+server.address().port, s3path:'s3://example/dir/'});
      assert.strictEqual((await s.list()).items[0].name,'example');
      const page=await s.list('example','dir/');
      assert.deepStrictEqual(page.items.map(i=>i.name),['a/','file.txt']);
      await s.list('example','dir/',page.next);
      assert.ok(requests.pop().includes('continuation-token=a%2Bb%3D'));
      await assert.rejects(s.list('example','bad'), {code:'AccessDenied'});
      const file = path.join(dir,provider);
      await s.download('example','dir/file.txt',file);
      assert.strictEqual(fs.readFileSync(file,'utf8'),'hello');
      await assert.rejects(s.download('example','truncated',file));
      assert.strictEqual(fs.readFileSync(file, 'utf8'), 'hello');
      await s.upload('example','dir/file.txt',file);
      await s.remove('example','dir/file.txt');
      assert.strictEqual(requests.pop(),'/example/dir/file.txt');
      fs.unlinkSync(file);
    }
  } finally { server.close();fs.rmdirSync(dir); }
  console.log('S3 endpoint, session token, signing, listing, pagination, transfers and errors passed');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
