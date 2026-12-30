'use strict';

// Keep the transport in Node. Custom endpoints need neither CORS nor browser
// credentials, and a download must never be buffered in the renderer.
const http = require('http');
const https = require('https');
const fs = require('fs');
const { URL } = require('url');
const querystring = require('querystring');
const aws4 = require('aws4');
const xml = require('xml2js');
const crypto = require('crypto');
const Uploads = require('./uploads');
const Downloads = require('./downloads');

const regionPattern = /^[a-z0-9][a-z0-9-]{0,62}$/;
const bucketPattern = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;
const array = value => value == null ? [] : [].concat(value);
const encode = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

function fail(code) {
  return Object.assign(new Error(code), { code });
}

function parse(text) {
  return new Promise((resolve, reject) => {
    xml.parseString(text, { explicitArray: false }, (err, data) => {
      if (err || !data) reject(fail('InvalidS3Response'));
      else resolve(data);
    });
  });
}

class S3 {
  constructor(account) {
    this.profile = JSON.stringify([account.provider, account.endpoint, account.region,
      account.pathStyle, account.s3path, account.id]);
    // Keep the old checkpoint namespace for profiles saved before profile IDs.
    if (/^p-[a-f0-9]{32}$/.test(account.profileId)) this.profile += ':' + account.profileId;
    this.region = account.region || 'us-east-1';
    if (!regionPattern.test(this.region)) throw fail('InvalidRegion');
    this.regions = new Map();
    this.aws = account.provider === 'aws';
    if (!this.aws) {
      if (!['minio', 'rustfs', 's3'].includes(account.provider)) throw fail('InvalidProvider');
      const ep = new URL(account.endpoint);
      if (!['http:', 'https:'].includes(ep.protocol) || ep.username || ep.password ||
          ep.search || ep.hash || ep.pathname !== '/') throw fail('InvalidEndpoint');
      this.endpoint = ep;
      this.pathStyle = account.pathStyle !== false;
    }
    if (!account.id || !account.secret) throw fail('MissingCredentials');
    this.credentials = {
      accessKeyId: account.id, secretAccessKey: account.secret, sessionToken: account.stoken
    };
    const preset = account.s3path || '';
    if (preset && !/^s3:\/\/[^/]+(\/.*)?$/.test(preset)) throw fail('InvalidS3Path');
    const parts = preset.slice(5).split('/');
    this.bucket = parts.shift();
    this.prefix = parts.join('/');
    if (this.prefix && !this.prefix.endsWith('/')) this.prefix += '/';
  }

  options(method, bucket, key, query, headers, presign) {
    if (bucket && (!bucketPattern.test(bucket) || bucket.includes('..'))) throw fail('InvalidBucketName');
    const region = this.regions.get(bucket) || this.region;
    const suffix = region.startsWith('cn-') ? 'amazonaws.com.cn' : 'amazonaws.com';
    const ep = this.endpoint || new URL('https://s3.' + region + '.' + suffix);
    const usePath = this.pathStyle || (this.aws && bucket && bucket.includes('.'));
    const hostname = (bucket && !usePath ? bucket + '.' : '') + ep.hostname;
    const pathname = (bucket && usePath ? '/' + bucket : '') + '/' + (key || '').split('/').map(encode).join('/');
    const qs = querystring.stringify(query);
    return aws4.sign({
      service: 's3', region, method, headers, protocol: ep.protocol, port: ep.port,
      hostname, path: pathname + (qs ? '?' + qs : ''), signQuery: presign
    }, this.credentials);
  }

  link(bucket, key, seconds) {
    const opts = this.options('GET', bucket, key, { 'X-Amz-Expires': seconds }, {}, true);
    return opts.protocol + '//' + opts.headers.Host + opts.path;
  }

  async request(method, bucket, key, query, transfer, retry) {
    const headers = {};
    const upload = transfer && transfer.upload;
    const range = transfer && transfer.getRange;
    if (range) {
      headers.Range = 'bytes=' + range.start + '-' + range.end;
      headers['If-Match'] = range.etag;
    }
    const control = transfer && transfer.control;
    const payload = (transfer && transfer.xml) || '';
    if (control && control.paused) throw fail('Paused');
    if (method === 'POST') {
      headers['Content-Length'] = Buffer.byteLength(payload);
      headers['Content-Type'] = payload ? 'application/xml' : 'application/octet-stream';
      headers['X-Amz-Content-Sha256'] = crypto.createHash('sha256').update(payload).digest('hex');
    }
    if (method === 'PUT') {
      headers['Content-Length'] = upload ? transfer.size : 0;
      headers['Content-Type'] = 'application/octet-stream';
      headers['X-Amz-Content-Sha256'] = 'UNSIGNED-PAYLOAD';
    }
    const options = this.options(method, bucket, key, query, headers);
    const transport = options.protocol === 'https:' ? https : http;
    const response = await new Promise((resolve, reject) => {
      const req = transport.request(Object.assign({ rejectUnauthorized: true }, options), resolve);
      req.setTimeout(method === 'POST' && payload ? 600000 : transfer ? 120000 : 20000,
        () => req.destroy(fail('Timeout')));
      req.on('error', reject);
      if (range) {
        control.abort = () => {
          req.abort();
          reject(fail('Paused'));
        };
      }
      if (upload) {
        let loaded = 0;
        const stream = fs.createReadStream(upload, transfer.range);
        if (control) {
          control.abort = () => {
            stream.destroy();
            req.abort();
            reject(fail('Paused'));
          };
        }
        stream.on('error', err => req.destroy(err));
        stream.on('data', chunk => {
          loaded += chunk.length;
          if (transfer.progress) transfer.progress(loaded, transfer.size);
        });
        req.on('close', () => stream.destroy());
        stream.pipe(req);
      } else req.end(payload);
    });
    if (control) control.abort = null;
    const status = response.statusCode;
    const region = response.headers['x-amz-bucket-region'];
    // Retry only against a derived AWS host. Never forward credentials to
    // arbitrary Location headers returned by a storage server.
    if (this.aws && bucket && !retry && region && regionPattern.test(region) &&
        region !== options.region && [301, 307, 400].includes(status)) {
      response.resume();
      this.regions.set(bucket, region);
      return this.request(method, bucket, key, query, transfer, true);
    }
    const ok = status >= 200 && status < 300;
    if (method === 'HEAD') {
      response.resume();
      if (!ok) throw fail('HTTP ' + status);
      return response.headers;
    }
    if (range && status === 412) {
      response.resume();
      throw fail('RemoteChanged');
    }
    if (ok && range) return Downloads.readRange(response, range, control);
    if (ok && transfer && transfer.download) return saveResponse(response, transfer);

    const body = await new Promise((resolve, reject) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', chunk => {
        text += chunk;
        if (text.length > 16 * 1024 * 1024) response.destroy(fail('ResponseTooLarge'));
      });
      response.on('error', reject);
      response.on('aborted', () => { if (!response.complete) reject(fail('Interrupted')); });
      response.on('end', () => resolve(text));
    });
    if (!ok || method === 'POST') {
      // CompleteMultipartUpload may send HTTP 200 before reporting an XML error.
      const result = ok ? await parse(body.trim()) : null;
      if (ok && !result.Error) return result;
      let error;
      try { error = (result || await parse(body)).Error; } catch (e) { /* non-XML gateway response */ }
      throw fail(error && /^[a-zA-Z0-9_-]{1,80}$/.test(error.Code) ? error.Code : 'HTTP ' + status);
    }
    if (method === 'GET') return parse(body);
    if (method === 'PUT') return response.headers.etag;
  }

  async list(bucket, prefix, token) {
    const query = {};
    if (token) query['continuation-token'] = token;
    if (!bucket) {
      if (this.aws) query['max-buckets'] = 1000;
      const result = (await this.request('GET', '', '', query)).ListAllMyBucketsResult;
      if (!result || result.Buckets == null) throw fail('InvalidS3Response');
      const items = array(result.Buckets.Bucket).map(item => {
        if (this.aws && item.BucketRegion && regionPattern.test(item.BucketRegion)) {
          this.regions.set(item.Name, item.BucketRegion);
        }
        return { name: item.Name, bucket: item.Name, date: item.CreationDate };
      });
      return { items, next: result.ContinuationToken };
    }
    Object.assign(query, { 'list-type': 2, prefix: prefix || '', delimiter: '/', 'max-keys': 1000 });
    const result = (await this.request('GET', bucket, '', query)).ListBucketResult;
    if (!result) throw fail('InvalidS3Response');
    const offset = (prefix || '').length;
    const items = array(result.CommonPrefixes).map(item => ({
      name: item.Prefix.slice(offset), key: item.Prefix, folder: true
    }));
    array(result.Contents).forEach(item => {
      if (item.Key !== prefix) items.push({
        name: item.Key.slice(offset), key: item.Key, size: Number(item.Size), date: item.LastModified
      });
    });
    return { items, next: result.NextContinuationToken };
  }

  uploads(directory) {
    return new Uploads(this, directory, this.profile);
  }

  upload(bucket, key, file, progress) {
    const stat = fs.statSync(file);
    if (!stat.isFile()) throw fail('NotAFile');
    if (stat.size <= Uploads.threshold) {
      return this.request('PUT', bucket, key, {}, { upload: file, size: stat.size, progress });
    }
    const directory = require('path').join(require('os').homedir(), '.oss-browser-s3');
    const queue = this.uploads(directory);
    const job = queue.jobs.find(item => item.bucket === bucket && item.key === key && item.file === file);
    return queue.run(job || queue.enqueue(bucket, key, file), progress);
  }

  downloads(directory) {
    return new Downloads(this, directory, this.profile);
  }

  download(bucket, key, file, progress) {
    const directory = require('path').join(require('os').homedir(), '.oss-browser-s3');
    return this.downloads(directory).download(bucket, key, file, progress);
  }

  remove(bucket, key) {
    if (!bucket || !key || key.endsWith('/')) throw fail('InvalidObject');
    return this.request('DELETE', bucket, key);
  }
}

function saveResponse(response, transfer) {
  const file = transfer.download;
  const tmp = file + '.' + crypto.randomBytes(8).toString('hex') + '.part';
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(tmp, { flags: 'wx', mode: 0o600 });
    const total = Number(response.headers['content-length']);
    let loaded = 0;
    let error;
    function stop(err) {
      error = error || err;
      response.destroy();
      out.destroy();
    }
    response.on('error', stop);
    // Electron 1.8 can report a closed socket after the HTTP parser finished
    // but before the last buffered bytes have reached the file stream.
    response.on('aborted', () => { if (!response.complete) stop(fail('Interrupted')); });
    out.on('error', stop);
    response.on('data', chunk => {
      loaded += chunk.length;
      if (transfer.progress) transfer.progress(loaded, total);
    });
    out.on('close', () => {
      if (!error && (out.bytesWritten !== loaded || (Number.isFinite(total) && loaded !== total))) {
        error = fail('Interrupted');
      }
      if (!error) {
        try { fs.renameSync(tmp, file); resolve(); return; } catch (err) { error = err; }
      }
      fs.unlink(tmp, () => reject(error));
    });
    response.pipe(out);
  });
}

module.exports = S3;
