angular.module('web').factory('ossRegion', [
  '$timeout',
  'ossSvs2',
  function($timeout, ossSvs2) {
    // Public OSS bucket names are globally unique. Cache successful lookups
    // only in this renderer, without storing credentials or directory names.
    const cache = new Map();
    const ttl = 60 * 60 * 1000;

    function bucketName(value) {
      const match = /^oss:\/\/([a-z0-9][a-z0-9-]{1,61}[a-z0-9])(?:\/|$)/.exec(value || '');
      return match ? match[1] : '';
    }

    function bind(scope, formData) {
      let lastItem;
      let lastBucket;
      let timer;
      let generation = 0;
      const state = {
        status: '',
        manual: cancel,
        retry: () => update(true)
      };

      scope.regionLookup = state;

      function cancel() {
        generation++;
        if (timer) { $timeout.cancel(timer); timer = null; }
        state.status = '';
      }

      function includeRegion(id) {
        if (id && !scope.regions.some(region => region.id === id)) {
          // The SDK may return a region newer than the bundled translations.
          scope.regions.push({ id, raw: true });
        }
      }

      function select(item, region) {
        includeRegion(region);
        item.region = region;
        state.status = 'detected';
      }

      function update(force) {
        cancel();
        const item = scope.item;
        const bucket = bucketName(item.osspath);
        const changed = lastItem === item && lastBucket !== bucket;

        lastItem = item;
        lastBucket = bucket;
        if (item.provider !== 'oss') { return; }
        if (changed) { delete item.region; }
        includeRegion(item.region);
        if (scope.gtab !== 1 || item.eptplType !== 'default' || !bucket) { return; }
        // A restored profile or a manual choice wins over automatic detection.
        if (!force && item.region) { return; }
        const cached = cache.get(bucket);
        if (!force && cached && cached.until > Date.now()) {
          select(item, cached.region);
          return;
        }

        const context = formData();
        if (!context.id || !context.secret || (context.id.startsWith('STS.') && !context.stoken)) {
          state.status = 'waiting';
          return;
        }

        const token = generation;
        state.status = 'loading';
        function finish(err, result) {
          if (token !== generation) { return; }
          scope.$evalAsync(function() {
            if (token !== generation || item !== scope.item || bucket !== bucketName(item.osspath)) { return; }
            // The bundled SDK sometimes keeps the opening tag for single-line XML.
            const value = result && result.LocationConstraint;
            const region = typeof value === 'string' ?
              value.replace(/^<LocationConstraint(?:\s[^>]*)?>/, '').trim() : '';
            if (err || !/^oss-[a-z0-9]+(-[a-z0-9]+)*$/.test(region)) {
              state.status = 'failed';
              return;
            }
            if (cache.size >= 100) { cache.delete(cache.keys().next().value); }
            cache.set(bucket, { region, until: Date.now() + ttl });
            select(item, region);
          });
        }

        timer = $timeout(function() {
          timer = null;
          // Use the pending credentials and a fixed public HTTPS endpoint.
          // Never inherit the active account's endpoint, region or PrivateLink.
          try {
            ossSvs2.getClient({
              id: context.id,
              secret: context.secret,
              stoken: context.stoken,
              requestpaystatus: context.requestpaystatus,
              eptpl: 'https://oss-cn-hangzhou.aliyuncs.com',
              httpOptions: { timeout: 6000 }
            }, true).getBucketLocation({ Bucket: bucket }, finish);
          } catch (err) {
            finish(err);
          }
        }, force ? 0 : 500);
      }

      scope.$watchGroup([
        'item', 'item.provider', 'item.eptplType', 'item.id', 'item.secret', 'item.stoken',
        'gtab', 'flags.requestpaystatus', () => bucketName(scope.item.osspath)
      ], () => update(false));
      scope.$on('$destroy', cancel);
    }

    return { bind };
  }
]);
