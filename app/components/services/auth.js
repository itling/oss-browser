angular.module('web').factory('Auth', [
  '$q',
  '$rootScope',
  '$state',
  '$translate',
  'ossSvs2',
  'AuthInfo',
  'Const',
  'ossUploadManager',
  'ossDownloadManager',
  function($q, $rootScope, $state, $translate, ossSvs2, AuthInfo, Const,
      ossUploadManager, ossDownloadManager) {
    var T = $translate.instant;
    var switching = false;

    return {
      login: login,
      endpointType: endpointType,
      switchAccessKey: switchAccessKey,
      editAccessKey: editAccessKey,
      removeAccessKey: removeAccessKey,
      switchError: function(err) {
        if ($rootScope.s3Busy) { return T('s3.busy'); }
        if (err && err.code === 'TransfersActive') { return T('auth.transfersActive'); }
        return T('auth.switchFailed') + (err && err.code ? ' (' + err.code + ')' : '');
      },
      logout: logout
    };

    // Older sessions stored the endpoint but not the selected login mode.
    function endpointType(data) {
      if (data.eptplType) { return data.eptplType; }
      if (data.cname) { return 'cname'; }
      if (!data.eptpl && data.privateLink) { return 'privateLink'; }
      if (data.eptpl && !/^https?:\/\/\{region\}\.aliyuncs\.com$/.test(data.eptpl)) {
        return 'customize';
      }
      return 'default';
    }

    // Validate a copy. The active session and its endpoint stay intact until
    // both OSS and the transfer queue allow the switch.
    function validate(data, allowRestricted) {
      // Angular 1.5 does not reject a $q constructor if the SDK throws.
      try {
        return verifyCredentials(data, allowRestricted).then(normalizeProfile);
      } catch (err) {
        return $q.reject(err);
      }
    }

    function verifyCredentials(data, allowRestricted) {
      const candidate = angular.copy(data);

      return $q(function(resolve, reject) {
        if (AuthInfo.isS3(candidate)) {
          const S3 = require('./node/s3');
          const client = new S3(candidate);
          client.list(client.bucket, client.prefix).then(() => resolve(candidate), reject);
          return;
        }
        if (!candidate.osspath) {
          delete candidate.region;
          delete candidate.bucket;
        }
        if (candidate.id.indexOf('STS.') !== 0) { delete candidate.stoken; }
        candidate.eptplType = endpointType(candidate);
        candidate.httpOptions = { timeout: 15000 };

        function invalidEndpoint() {
          reject({ code: 'Error', message: T('login.endpoint.error') });
        }

        if (candidate.osspath) {
          const info = ossSvs2.parseOSSPath(candidate.osspath);

          candidate.bucket = info.bucket;
          ossSvs2.getClient2(candidate, true).listV2({
            prefix: info.key,
            'max-keys': 1,
            delimiter: '/'
          }).then(function(result) {
            // A valid, empty prefix also has a count of zero.
            if (result && result.keyCount != null) { resolve(candidate); } else { invalidEndpoint(); }
          }, reject);
        } else {
          ossSvs2.getClient(candidate, true).listBuckets(function(err, result) {
            // Preserve the original sign-in behavior for limited RAM accounts,
            // but never replace a working session after a denied request.
            if (err) {
              if (allowRestricted && err.code === 'AccessDeniedError') { resolve(candidate); }
              else { reject(err); }
            } else if (result && result.Buckets) {
              resolve(candidate);
            } else {
              invalidEndpoint();
            }
          });
        }
      });
    }

    function normalizeProfile(data) {
      delete data.httpOptions;
      const endpoint = data.eptpl || '';
      const custom = endpoint.match(/^https?:\/\/(\S*)\.aliyuncs\.com/);

      if (!data.region && custom && endpoint.indexOf('{region}') === -1) {
        data.region = custom[1].replace('-internal', '');
      }

      return data;
    }

    function activate(data, remember) {
      const endpoint = data.eptpl || '';

      if (remember) {
        AuthInfo.addToHistories(data);
        AuthInfo.remember(data);
        localStorage.setItem(Const.KEY_REMEMBER, 'YES');
      }
      AuthInfo.save(data);
      if (data.eptplType === 'privateLink' && data.privateLink) {
        localStorage.setItem(Const.PRIVATE_LINK, data.privateLink);
      } else {
        localStorage.removeItem(Const.PRIVATE_LINK);
      }
      $rootScope.internalSupported = endpoint.indexOf('-internal') !== -1;
      $rootScope.currentAuthInfo = data;
      $rootScope.bucketMap = {};
    }

    function login(data, remember) {
      return validate(data, true).then(function(candidate) {
        // A prefilled login form can be used to create another profile.
        // Preserve the selected ID only when its target and alias still match.
        const selected = candidate.profileId && AuthInfo.listHistories()
            .find(item => item.profileId === candidate.profileId);
        const fields = ['id', 'desc', 'osspath', 's3path', 'region', 'endpoint', 'eptpl',
          'privateLink', 'eptplcname', 'pathStyle'];
        if (!selected || fields.some(key => (selected[key] || '') !== (candidate[key] || ''))) {
          candidate.profileId = AuthInfo.newProfileId();
          delete candidate.address;
        }
        activate(candidate, remember);
      });
    }

    function transfersActive() {
      return $rootScope.s3Busy || ossUploadManager.isBusy() || ossDownloadManager.isBusy();
    }

    function editAccessKey(id, data) {
      const current = AuthInfo.identity(AuthInfo.get());
      // Editing replaces exactly one profile, even when the key, provider,
      // endpoint or prefix changes to match another saved connection.
      data = Object.assign({}, data, { profileId: id });
      if (id === current) { return switchAccessKey(data, false, id); }
      if (!AuthInfo.listHistories().some(item => AuthInfo.identity(item) === id)) {
        return $q.reject({ code: 'SessionChanged' });
      }

      return validate(data).then(function(candidate) {
        if (current !== AuthInfo.identity(AuthInfo.get())) { return $q.reject({ code: 'SessionChanged' }); }
        return withRollback(() => AuthInfo.replaceHistory(id, candidate));
      });
    }

    function removeAccessKey(id) {
      if (switching) { return $q.reject({ code: 'SwitchPending' }); }
      const active = id === AuthInfo.identity(AuthInfo.get());

      if (active && transfersActive()) { return $q.reject({ code: 'TransfersActive' }); }
      return withRollback(function() {
        AuthInfo.removeFromHistories(id);
        if (active) {
          logout();
          return $state.go('login');
        }
      });
    }

    function switchAccessKey(data, remember, editedId) {
      if (switching) { return $q.reject({ code: 'SwitchPending' }); }
      if (transfersActive()) { return $q.reject({ code: 'TransfersActive' }); }

      const currentId = AuthInfo.identity(AuthInfo.get());

      switching = true;
      return validate(data).then(function(candidate) {
        if (AuthInfo.identity(AuthInfo.get()) !== currentId) { return $q.reject({ code: 'SessionChanged' }); }
        if (transfersActive()) { return $q.reject({ code: 'TransfersActive' }); }

        return withRollback(function() {
          // The Add dialog always creates a new record, including when copied.
          if (remember) { candidate.profileId = AuthInfo.newProfileId(); }
          activate(candidate, remember);
          if (editedId) {
            AuthInfo.replaceHistory(editedId, candidate);
          } else if (!remember && localStorage.getItem(Const.KEY_REMEMBER) === 'YES') {
            AuthInfo.remember(candidate);
          }
          // Only reload the view. Unloading the window clears session-only logins.
          return $state.reload('files');
        });
      }).finally(function() {
        switching = false;
      });
    }

    function withRollback(change) {
      const previous = $rootScope.currentAuthInfo;
      const buckets = $rootScope.bucketMap;
      const internal = $rootScope.internalSupported;
      const keys = [Const.AUTH_INFO_KEY, Const.PRIVATE_LINK, Const.AUTH_KEEP,
        Const.AUTH_HIS, Const.KEY_REMEMBER, Const.KEY_AUTHTOKEN];
      const saved = keys.map(key => localStorage.getItem(key));

      // Keep the displayed account and saved records consistent on write or routing errors.
      return $q.resolve().then(change).catch(function(err) {
        $rootScope.currentAuthInfo = previous;
        $rootScope.bucketMap = buckets;
        $rootScope.internalSupported = internal;
        keys.forEach(function(key, i) {
          if (saved[i] === null) { localStorage.removeItem(key); }
          else { localStorage.setItem(key, saved[i]); }
        });
        return $q.reject(err);
      });
    }

    function logout() {
      $rootScope.currentAuthInfo = null;
      $rootScope.bucketMap = {};
      AuthInfo.remove();
      localStorage.removeItem(Const.PRIVATE_LINK);

      return $q.resolve();
    }
  }
]);
