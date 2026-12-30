angular.module('web').factory('AuthInfo', [
  '$q',
  'Const',
  'Cipher',
  function($q, Const, Cipher) {
    var AUTH_INFO = Const.AUTH_INFO_KEY;
    var AUTH_HIS = Const.AUTH_HIS;
    var AUTH_KEEP = Const.AUTH_KEEP;

    // Existing OSS records have no provider. A self-hosted service may reuse
    // the same key ID on several independent installations.
    function identity(item) {
      if (!item.provider || item.provider === 'oss') { return item.id; }
      return JSON.stringify([item.provider, item.endpoint, item.region, item.s3path, item.id]);
    }

    return {
      identity: identity,
      isS3: item => !!item.provider && item.provider !== 'oss',
      providerName: item => ({
        oss: 'OSS', aws: 'AWS S3', minio: 'MinIO', rustfs: 'RustFS', s3: 'S3'
      })[item.provider || 'oss'],
      get: function() {
        return get(AUTH_INFO);
      },
      save: function(obj) {
        save(AUTH_INFO, obj);
      },
      remove: function() {
        remove(AUTH_INFO);
      },
      saveToAuthInfo: saveToAuthInfo,

      remember: function(obj) {
        save(AUTH_KEEP, obj);
      },
      unremember: function() {
        remove(AUTH_KEEP);
      },
      getRemember: function() {
        return get(AUTH_KEEP);
      },

      listHistories: function() {
        const history = get(AUTH_HIS, []);
        return Array.isArray(history) ? history : [];
      },
      setAlias: setAlias,
      cleanHistories: function() {
        remove(AUTH_HIS);
      },
      replaceHistory: replaceHistory,
      removeFromHistories: id => replaceHistory(id, null),
      addToHistories: addToHistories
    };

    // Keep the existing description field compatible with saved AKs. Editing an
    // alias must never copy a session-only secret into the login history.
    function setAlias(id, desc) {
      [AUTH_INFO, AUTH_KEEP, AUTH_HIS].forEach(function(key) {
        var value = get(key);
        var entry = Array.isArray(value) ? value.find(item => identity(item) === id) : value;

        if (entry && identity(entry) === id) {
          entry.desc = desc.trim().slice(0, 30);
          save(key, value);
        }
      });
    }

    function addToHistories(obj) {
      var arr = get(AUTH_HIS, []);

      for (var i = 0; i < arr.length; i++) {
        if (identity(arr[i]) === identity(obj)) {
          arr.splice(i, 1);
          i--;
        }
      }

      arr.unshift(obj);
      save(AUTH_HIS, arr, []);
    }

    // Replace the original entry in place, even if its identity changed.
    // Never promote a session-only credential into saved history.
    function replaceHistory(id, replacement) {
      const history = get(AUTH_HIS, []);
      const index = history.findIndex(item => identity(item) === id);

      if (index !== -1) {
        if (replacement) { history[index] = replacement; }
        else { history.splice(index, 1); }
        save(AUTH_HIS, history);
      }
      // A login code may also contain the replaced or removed credentials.
      const token = localStorage.getItem(Const.KEY_AUTHTOKEN);
      if (token) {
        let info;
        try { info = JSON.parse(Buffer.from(token, 'base64').toString()); }
        catch (err) { /* An unrelated, incomplete login code can be left alone. */ }
        if (info && identity(info) === id) { remove(Const.KEY_AUTHTOKEN); }
      }
      if (identity(get(AUTH_KEEP)) === id) {
        if (replacement) { save(AUTH_KEEP, replacement); }
        else {
          remove(AUTH_KEEP);
          localStorage.setItem(Const.KEY_REMEMBER, 'NO');
        }
      }
    }

    function saveToAuthInfo(opt) {
      var obj = get(AUTH_INFO);

      for (var k in opt) { obj[k] = opt[k]; }

      save(AUTH_INFO, obj);
    }

    // /////////////////////////////
    function remove(key) {
      localStorage.removeItem(key);
    }
    function get(key, defv) {
      var str = localStorage.getItem(key);

      if (str) {
        try {
          str = Cipher.decipher(str);

          return JSON.parse(str);
        } catch (e) {
          console.warn('Unable to read stored login information.');
        }
      }

      return defv || {};
    }
    function save(key, obj, defv) {
      delete obj.httpOptions;

      // If encryption fails, leave the existing record untouched.
      localStorage.setItem(key, Cipher.cipher(JSON.stringify(obj || defv || {})));
    }
  }
]);
