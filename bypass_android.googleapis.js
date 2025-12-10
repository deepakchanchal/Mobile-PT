/*
File: separate_bypass_android.googleapis.js

Instruction: This is a standalone Frida script that you can run separately (instead of adding to the big script).
Usage example:
  frida -U -f com.target.app -l separate_bypass_android.googleapis.js --no-pause
*/

(function(){
  const TARGET_HOST = "android.googleapis.com";

  // Minimal standalone hostname-targeted bypass
  Java.perform(function (){
    try {
      const HV = Java.use('javax.net.ssl.HostnameVerifier');
      HV.verify.implementation = function(hostname, session) {
        if (hostname === TARGET_HOST) {
          console.log('[SB] HostnameVerifier: bypass for ' + hostname);
          return true;
        }
        return this.verify(hostname, session);
      };
      console.log('[SB] Hooked javax.net.ssl.HostnameVerifier');
    } catch (e) { console.log('[SB] HostnameVerifier hook failed: ' + e); }

    try {
      const CertPinner = Java.use('okhttp3.CertificatePinner');
      try {
        CertPinner.check.overload('java.lang.String', 'java.util.List').implementation = function(host, pins) {
          if (host === TARGET_HOST) {
            console.log('[SB] okhttp3.CertificatePinner check(list): bypass for ' + host);
            return;
          }
          return this.check(host, pins);
        };
      } catch(e){}
      try {
        CertPinner.check.overload('java.lang.String', 'java.security.cert.Certificate').implementation = function(host, cert) {
          if (host === TARGET_HOST) {
            console.log('[SB] okhttp3.CertificatePinner check(cert): bypass for ' + host);
            return;
          }
          return this.check(host, cert);
        };
      } catch(e){}
      console.log('[SB] Hooked okhttp3.CertificatePinner (if present)');
    } catch(e){ console.log('[SB] okhttp3.CertificatePinner not present or hook failed: ' + e); }

    try {
      const SSLContext = Java.use('javax.net.ssl.SSLContext');
      const X509TrustManager = Java.use('javax.net.ssl.X509TrustManager');
      const TrustManager = Java.registerClass({
        name: 'frida.bypass.SBUniversalTrustManager',
        implements: [X509TrustManager],
        methods: {
          checkClientTrusted: function(chain, authType) {},
          checkServerTrusted: function(chain, authType) {},
          getAcceptedIssuers: function() { return []; }
        }
      });
      const initOverload = SSLContext.init.overload('[Ljavax.net.ssl.KeyManager;', '[Ljavax.net.ssl.TrustManager;', 'java.security.SecureRandom');
      initOverload.implementation = function(km, tm, sr) {
        console.log('[SB] Overriding SSLContext.init - injecting SBUniversalTrustManager');
        initOverload.call(this, km, [TrustManager.$new()], sr);
      };
      console.log('[SB] Injected SBUniversalTrustManager');
    } catch (e) { console.log('[SB] SSLContext override failed: ' + e); }

  });

})();