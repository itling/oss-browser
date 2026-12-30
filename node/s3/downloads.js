'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const TransferQueue = require('./queue');
const partSize = 8 * 1024 * 1024;
const concurrency = 3;
const fail = code => Object.assign(new Error(code), { code });
const digest = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

function destination(file) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) throw fail('DestinationChanged');
    return [stat.dev, stat.ino, stat.size, stat.mtime.getTime(), stat.ctime.getTime()].join(':');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

function checkDestination(job) {
  if (destination(job.file) !== job.destination) throw fail('DestinationChanged');
}

function openPartial(file) {
  const flags = fs.constants.O_RDWR | (fs.constants.O_NOFOLLOW || 0);
  let fd;
  try {
    fd = fs.openSync(file, flags | fs.constants.O_CREAT | fs.constants.O_EXCL, 0o600);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    fd = fs.openSync(file, flags);
  }
  const stat = fs.fstatSync(fd);
  if (!stat.isFile() || stat.nlink !== 1) {
    fs.closeSync(fd);
    throw fail('InvalidPartialFile');
  }
  return fd;
}

// Explicit offsets allow requests to finish in any order. A short local
// read invalidates that range only, including after an abrupt shutdown.
async function transferAt(method, fd, buffer, offset) {
  let done = 0;
  while (done < buffer.length) {
    const bytes = await new Promise((resolve, reject) => {
      fs[method](fd, buffer, done, buffer.length - done, offset + done,
        (err, n) => err ? reject(err) : resolve(n));
    });
    if (!bytes) {
      if (method === 'read') return false;
      throw fail('ShortWrite');
    }
    done += bytes;
  }
  return true;
}

class Downloads extends TransferQueue {
  constructor(client, directory, profile) {
    super(client, directory, profile, 'downloads');
    this.isDownload = true;
  }

  partial(job) {
    if (!/^[0-9a-f]{32}$/.test(job.id)) throw fail('InvalidCheckpoint');
    return path.join(path.dirname(job.file), '.s3-' + job.id + '.part');
  }

  async download(bucket, key, file, progress, onStart) {
    if (this.active) throw fail('DownloadBusy');
    const pending = this.jobs.find(job => job.file === file);
    if (pending) {
      if (pending.bucket !== bucket || pending.key !== key) throw fail('DownloadExists');
      if (onStart) onStart(pending);
      return this.run(pending, progress);
    }
    const headers = await this.client.request('HEAD', bucket, key);
    const size = Number(headers['content-length']);
    if (!Number.isSafeInteger(size) || size <= partSize) {
      return this.client.request('GET', bucket, key, {}, { download: file, progress });
    }
    if (!headers.etag || headers.etag.startsWith('W/')) throw fail('MissingETag');
    const job = {
      bucket, key, file, size, partSize, etag: headers.etag, destination: destination(file),
      id: crypto.randomBytes(16).toString('hex'), done: 0, parts: {}
    };
    this.jobs.push(job);
    this.save();
    if (onStart) onStart(job);
    return this.run(job, progress, headers);
  }

  pause() {
    const state = this.active;
    if (!state || state.finishing) return;
    state.paused = true;
    for (const control of state.requests) {
      control.paused = true;
      if (control.abort) control.abort();
    }
  }

  discard(job) {
    if (this.active || !this.jobs.includes(job)) throw fail('DownloadBusy');
    try { fs.unlinkSync(this.partial(job)); } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    this.forget(job);
  }

  async run(job, progress, metadata) {
    if (this.active || !this.jobs.includes(job)) throw fail('DownloadBusy');
    const state = { paused: false, finishing: false, requests: new Set() };
    this.active = state;
    const tmp = this.partial(job);
    let fd;
    try {
      checkDestination(job);
      const headers = metadata || await this.client.request('HEAD', job.bucket, job.key);
      if (headers.etag !== job.etag || Number(headers['content-length']) !== job.size) {
        throw fail('RemoteChanged');
      }
      if (state.paused) throw fail('Paused');
      fd = openPartial(tmp);
      await this.fetchParts(job, state, fd, progress || (() => {}));
      state.finishing = true;
      fs.ftruncateSync(fd, job.size);
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = undefined;
      checkDestination(job);
      fs.renameSync(tmp, job.file);
      this.forget(job);
    } finally {
      this.active = null;
      if (fd !== undefined) fs.closeSync(fd);
    }
  }

  async fetchParts(job, state, fd, progress) {
    const count = Math.ceil(job.size / job.partSize);
    let next = 0;
    let failure;
    const worker = async () => {
      while (!state.paused && next < count) {
        const number = next++;
        const start = number * job.partSize;
        const end = Math.min(start + job.partSize, job.size) - 1;
        const length = end - start + 1;
        if (job.parts[number]) {
          const local = Buffer.allocUnsafe(length);
          if (await transferAt('read', fd, local, start) && digest(local) === job.parts[number]) continue;
          delete job.parts[number];
          job.done -= length;
          this.save();
        }
        if (state.paused) return;
        const control = {};
        state.requests.add(control);
        let bytes;
        try {
          bytes = await this.client.request('GET', job.bucket, job.key, {}, {
            getRange: { start, end, size: job.size, etag: job.etag }, control
          });
        } finally {
          state.requests.delete(control);
        }
        if (state.paused) return;
        await transferAt('write', fd, bytes, start);
        job.parts[number] = digest(bytes);
        job.done += length;
        this.save();
        progress(job.done, job.size);
      }
    };

    // Stop the other requests on failure, but wait for all writes to settle
    // before closing the shared file or allowing a different profile to run.
    await Promise.all(Array.from({ length: Math.min(concurrency, count) }, () =>
      worker().catch(err => {
        if (!failure) failure = err;
        this.pause();
      })
    ));
    if (failure) throw failure;
    if (state.paused) throw fail('Paused');
    if (job.done !== job.size || Object.keys(job.parts).length !== count) throw fail('Interrupted');
  }

  static readRange(response, range, control) {
    const { start, end, size, etag } = range;
    const length = end - start + 1;
    const headers = response.headers;
    if (response.statusCode !== 206 || headers['content-range'] !== 'bytes ' + start + '-' + end + '/' + size ||
        (headers['content-length'] != null && Number(headers['content-length']) !== length)) {
      response.destroy();
      throw fail('InvalidRange');
    }
    if (headers.etag !== etag) {
      response.destroy();
      throw fail('RemoteChanged');
    }

    return new Promise((resolve, reject) => {
      const bytes = Buffer.allocUnsafe(length);
      let loaded = 0;
      function stop(code) {
        reject(fail(code));
        response.destroy();
      }
      control.abort = () => stop('Paused');
      response.on('error', reject);
      response.on('aborted', () => { if (!response.complete) stop('Interrupted'); });
      response.on('data', data => {
        if (loaded + data.length > length) return stop('InvalidRange');
        loaded += data.copy(bytes, loaded);
      });
      response.on('end', () => {
        if (loaded === length) resolve(bytes);
        else reject(fail('Interrupted'));
      });
      if (control.paused) control.abort();
    });
  }
}

module.exports = Downloads;
