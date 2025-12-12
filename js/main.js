/* global CSInterface */

(function() {
  // 1. Check if CSInterface library is loaded
  if (typeof CSInterface === "undefined") {
      console.warn("CSInterface.js is missing or not loaded. Creating a mock for testing.");
      // Create a Mock to prevent crashing in browser/missing lib scenarios
      window.CSInterface = function() {
          this.evalScript = function(script, cb) {
              console.log("MOCK evalScript: " + script);
              if (cb) setTimeout(function() { cb("MOCK_SUCCESS"); }, 50);
          };
      };
  }

  // 2. Initialize the global csInterface instance explicitly on window
  if (typeof window.csInterface === "undefined") {
      try {
          window.csInterface = new window.CSInterface();
      } catch (e) {
          console.error("Failed to instantiate CSInterface:", e);
      }
  }

  // 3. Node.js modules - Attach to window for Uijs.js
  if (typeof window.require !== 'undefined') {
      window.fs = require('fs');
      window.path = require('path');
  } else {
      console.warn("Node.js integration not available. Check manifest.xml <Parameter>--allow-file-access-from-files</Parameter>");
      // Polyfill to prevent immediate crashes
      window.fs = { existsSync: function() { return false; }, readdirSync: function() { return []; } };
      window.path = { join: function() { return Array.prototype.join.call(arguments, "/"); } };
  }

  // 4. Environment Check
  window.isCEP = function() {
      return (typeof window.cep !== 'undefined');
  };

  console.log("Main.js initialized. csInterface defined:", !!window.csInterface);
})();