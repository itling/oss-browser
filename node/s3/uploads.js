'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Builder } = require('xml2js');

const MiB = 1024 * 1024;
const threshold = 8 * MiB;
const fail = code => Object.assign(new Error(code), { code });

function describe(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile()) throw fail('NotAFile');
  return { size: stat.size, modified: stat.mtime.getTime(), inode: stat.ino };
}

function ensureUnchanged(job) {
  const stat = describe(job.file);
  if (stat.size !== job.size || stat.modified !== job.modified || stat.inode !== job.inode) {
    throw fail('SourceChanged');
  }
}

function partSize(size) {
  const bytes = Math.max(threshold, Math.ceil(size / 10000 / MiB) * MiB);
  if (bytes > 5120 * MiB) throw fail('EntityTooLarge');
  return bytes;
}

function partLength(job, number) {
  return Math.min(job.partSize, job.size - (number - 1) * job.partSize);
}

function completedBytes(job) {
  return Object.keys(job.parts).reduce((sum, n) => sum + partLength(job, Number(n)), 0);
}

// Persist only the transfer descriptor and confirmed parts. The client and
// credentials are always supplied by the currently authenticated profile.
class Uploads {
  constructor(client, directory, profile) {
    this.client = client;
    this.active = null;
    const id = crypto.createHash('sha256').update(profile).digest('hex');
    this.filename = path.join(directory, 's3-uploads-' + id + '.json');
    this.jobs = [];
    if (fs.existsSync(this.filename)) {
      this.jobs = JSON.parse(fs.readFileSync(this.filename, 'utf8'));
      if (!Array.isArray(this.jobs)) throw fail('InvalidCheckpoint');
    }
  }

  save() {
    const dir = path.dirname(this.filename);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, 0o700);
    const tmp = this.filename + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.jobs), { mode: 0o600 });
    fs.renameSync(tmp, this.filename);
  }

  add(bucket, prefix, files) {
    const start = this.jobs.length;
    try {
      const jobs = files.map(file => this.enqueue(bucket, prefix + path.basename(file), file, true));
      this.save();
      return jobs;
    } catch (err) {
      this.jobs.splice(start);
      throw err;
    }
  }

  enqueue(bucket, key, file, batch) {
    if (this.jobs.some(j => j.bucket === bucket && j.key === key)) throw fail('UploadExists');
    const source = describe(file);
    const job = Object.assign({ bucket, key, file, partSize: partSize(source.size), parts: {}, done: 0 }, source);
    this.jobs.push(job);
    if (!batch) this.save();
    return job;
  }

  forget(job) {
    const idx = this.jobs.indexOf(job);
    if (idx === -1) throw fail('UnknownUpload');
    this.jobs.splice(idx, 1);
    this.save();
  }

  async discard(job) {
    if (this.active || !this.jobs.includes(job)) throw fail('UploadBusy');
    if (job.uploadId) {
      try {
        await this.client.request('DELETE', job.bucket, job.key, { uploadId: job.uploadId });
      } catch (err) {
        if (err.code !== 'NoSuchUpload') throw err;
      }
    }
    this.forget(job);
  }

  pause() {
    if (!this.active || this.active.finishing) return;
    this.active.paused = true;
    if (this.active.abort) this.active.abort();
  }

  async reconcile(job) {
    const parts = {};
    const query = { uploadId: job.uploadId };
    let marker = 0;
    while (true) {
      const result = (await this.client.request('GET', job.bucket, job.key, query)).ListPartsResult;
      if (!result) throw fail('InvalidListParts');
      for (const part of [].concat(result.Part || [])) {
        const n = Number(part.PartNumber);
        if (Number.isInteger(n) && n > 0 && n <= Math.ceil(job.size / job.partSize) &&
            Number(part.Size) === partLength(job, n) && part.ETag &&
            (!job.parts[n] || job.parts[n] === part.ETag)) {
          parts[n] = part.ETag;
        }
      }
      if (result.IsTruncated !== 'true') break;
      const next = Number(result.NextPartNumberMarker);
      if (!Number.isInteger(next) || next <= marker || next > 10000) throw fail('InvalidPartMarker');
      marker = next;
      query['part-number-marker'] = next;
    }
    job.parts = parts;
    job.done = completedBytes(job);
    this.save();
  }

  async run(job, progress) {
    if (this.active || !this.jobs.includes(job)) throw fail('UploadBusy');
    ensureUnchanged(job);
    const control = { paused: false, finishing: false };
    this.active = control;
    try {
      if (job.size <= threshold) {
        await this.client.request('PUT', job.bucket, job.key, {}, { upload: job.file, size: job.size, progress });
      } else {
        await this.multipart(job, control, progress || (() => {}));
      }
      this.forget(job);
    } finally {
      this.active = null;
    }
  }

  async multipart(job, control, progress) {
    const { bucket, key, size } = job;
    if (job.uploadId) {
      await this.reconcile(job);
    } else {
      const response = await this.client.request('POST', bucket, key, { uploads: '' });
      const result = response.InitiateMultipartUploadResult;
      if (!result || !result.UploadId) throw fail('InvalidUploadId');
      job.uploadId = result.UploadId;
      this.save();
    }

    const count = Math.ceil(size / job.partSize);
    progress(job.done, size);
    for (let number = 1; number <= count; number++) {
      if (control.paused) throw fail('Paused');
      if (job.parts[number]) continue;
      ensureUnchanged(job);
      const start = (number - 1) * job.partSize;
      const length = partLength(job, number);
      const tag = await this.client.request('PUT', bucket, key, {
        uploadId: job.uploadId, partNumber: number
      }, {
        upload: job.file, size: length, range: { start, end: start + length - 1 }, control,
        progress: loaded => progress(job.done + loaded, size)
      });
      if (!tag) throw fail('MissingETag');
      job.parts[number] = tag;
      job.done += length;
      this.save();
      progress(job.done, size);
    }
    if (control.paused) throw fail('Paused');
    ensureUnchanged(job);
    control.finishing = true;
    const Part = Array.from({ length: count }, (_, i) => ({ PartNumber: i + 1, ETag: job.parts[i + 1] }));
    const xml = new Builder({ headless: true, renderOpts: { pretty: false } })
        .buildObject({ CompleteMultipartUpload: { Part } });
    const result = await this.client.request('POST', bucket, key, { uploadId: job.uploadId }, { xml });
    if (!result.CompleteMultipartUploadResult) throw fail('InvalidCompletion');
  }
}

Uploads.threshold = threshold;
module.exports = Uploads;
