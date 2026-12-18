/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  importScripts("/sw-reminders.js");
  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "sw-reminders.js",
    "revision": "e829c7fa49e5a0aafc9a02c5c2e44b69"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "539b72ba53a464ac956361ae77bd31e9"
  }, {
    "url": "pwa-512x512.png",
    "revision": "7f4369354b2dc190232c032947d45168"
  }, {
    "url": "pwa-192x192.png",
    "revision": "dc8cf2aea39cd0246d6abbdb7124ca3b"
  }, {
    "url": "privacy-policy.html",
    "revision": "5ca5c979f93b463318d928f763e1fc3c"
  }, {
    "url": "index.html",
    "revision": "8ba23949d6b3a438fbc7b2f605a09f3c"
  }, {
    "url": "icon.svg",
    "revision": "39cd3a48632b5296df2315be898bccec"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a588b718c2d5fdcab1683ff4ec0b1151"
  }, {
    "url": "account-deletion.html",
    "revision": "bd8f276c1402f013f61504ef0c7b69f8"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/index-s-l3J_CI.js",
    "revision": null
  }, {
    "url": "assets/index-CYxiDkuZ.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a588b718c2d5fdcab1683ff4ec0b1151"
  }, {
    "url": "icon.svg",
    "revision": "39cd3a48632b5296df2315be898bccec"
  }, {
    "url": "pwa-192x192.png",
    "revision": "dc8cf2aea39cd0246d6abbdb7124ca3b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "7f4369354b2dc190232c032947d45168"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "539b72ba53a464ac956361ae77bd31e9"
  }, {
    "url": "sw-reminders.js",
    "revision": "e829c7fa49e5a0aafc9a02c5c2e44b69"
  }, {
    "url": "manifest.webmanifest",
    "revision": "65acd596b03bc052531ceb8234f9c00c"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/\.zip$/i]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
