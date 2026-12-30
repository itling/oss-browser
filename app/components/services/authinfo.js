angular.module('web').factory('AuthInfo', [
  '$q',
  'Const',
  'Cipher',
  function($q, Const, Cipher) {
    var AUTH_INFO = Const.AUTH_INFO_KEY;
    var AUTH_HIS = Const.AUTH_HIS;
    var AUTH_KEEP = Const.AUTH_KEEP;

    return {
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
      removeFromHistories: removeFromHistories,
      addToHistories: addToHistories
    };

    // Keep the existing description field compatible with saved AKs. Editing an
    // alias must never copy a session-only secret into the login history.
    function setAlias(id, desc) {
      [AUTH_INFO, AUTH_KEEP, AUTH_HIS].forEach(function(key) {
        var value = get(key);
        var entry = Array.isArray(value) ? value.find(item => item.id === id) : value;

        if (entry && entry.id === id) {
          entry.desc = desc.trim().slice(0, 30);
          save(key, value);
        }
      });
    }

    function addToHistories(obj) {
      var arr = get(AUTH_HIS, []);

      for (var i = 0; i < arr.length; i++) {
        if (arr[i].id == obj.id) {
          arr.splice(i, 1);
          i--;
        }
      }

      arr.unshift(obj);
      save(AUTH_HIS, arr, []);
    }
    function removeFromHistories(id) {
      var arr = get(AUTH_HIS, []);

      for (var i = 0; i < arr.length; i++) {
        if (arr[i].id == id) {
          arr.splice(i, 1);
          i--;
        }
      }

      save(AUTH_HIS, arr, []);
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
