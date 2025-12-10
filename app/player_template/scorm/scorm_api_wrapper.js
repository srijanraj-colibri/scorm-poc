// scorm_api_wrapper.js
(function () {
    function findAPI(win) {
      var nParents = 0;
      while (win && !win.API && win.parent && win.parent !== win && nParents < 7) {
        nParents++;
        win = win.parent;
      }
      return win.API || null;
    }
  
    var apiHandle = null;
  
    function getAPI() {
      if (apiHandle) return apiHandle;
      apiHandle = findAPI(window) || findAPI(window.top);
      return apiHandle;
    }
  
    window.ScormAPI = {
      LMSInitialize: function (arg) {
        var api = getAPI();
        return api ? api.LMSInitialize(arg || "") : "false";
      },
      LMSFinish: function (arg) {
        var api = getAPI();
        return api ? api.LMSFinish(arg || "") : "false";
      },
      LMSGetValue: function (name) {
        var api = getAPI();
        return api ? api.LMSGetValue(name) : "";
      },
      LMSSetValue: function (name, value) {
        var api = getAPI();
        return api ? api.LMSSetValue(name, value) : "false";
      },
      LMSCommit: function (arg) {
        var api = getAPI();
        return api ? api.LMSCommit(arg || "") : "false";
      }
    };
  })();
  