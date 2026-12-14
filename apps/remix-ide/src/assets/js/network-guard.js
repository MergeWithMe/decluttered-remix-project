/*
 * Second line of defence behind the Content-Security-Policy in index.html.
 * A CSP cannot stop page navigations, new tabs or WebRTC, so this script does.
 * It must stay the first script on the page.
 */
(function () {
  'use strict'

  var isInternal = function (url) {
    try {
      var target = new URL(url, document.baseURI)
      return target.origin === window.location.origin || ['blob:', 'data:', 'about:', 'javascript:'].indexOf(target.protocol) !== -1
    } catch (e) {
      return false
    }
  }

  var notify = function (url) {
    var id = 'network-guard-notice'
    var previous = document.getElementById(id)
    if (previous) previous.remove()
    var box = document.createElement('div')
    box.id = id
    box.setAttribute('role', 'alert')
    box.style.cssText = 'position:fixed;bottom:40px;left:50%;transform:translateX(-50%);z-index:100000;max-width:80vw;padding:10px 14px;border-radius:6px;background:#2a2c3f;color:#e6ecf8;border:1px solid #64c4ff;font:13px sans-serif;word-break:break-all'
    box.textContent = 'This build does not open external links: ' + url
    document.body.appendChild(box)
    setTimeout(function () { box.remove() }, 8000)
  }

  var block = function (url) {
    console.warn('[network-guard] blocked external navigation to', String(url))
    notify(String(url))
  }

  // WebRTC is not covered by connect-src and can reach arbitrary hosts.
  ;['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'WebTransport'].forEach(function (name) {
    try { Object.defineProperty(window, name, { value: undefined, writable: false, configurable: false }) } catch (e) { /* not supported by this browser */ }
  })

  var nativeOpen = window.open
  window.open = function (url) {
    if (url && !isInternal(url)) {
      block(url)
      return null
    }
    return nativeOpen.apply(window, arguments)
  }

  var onAnchorClick = function (event) {
    var path = event.composedPath ? event.composedPath() : [event.target]
    for (var i = 0; i < path.length; i++) {
      var node = path[i]
      if (node && node.tagName && node.tagName.toLowerCase() === 'a' && node.href) {
        var href = typeof node.href === 'string' ? node.href : node.href.baseVal
        if (!isInternal(href)) {
          event.preventDefault()
          event.stopImmediatePropagation()
          block(href)
        }
        return
      }
    }
  }
  window.addEventListener('click', onAnchorClick, true)
  window.addEventListener('auxclick', onAnchorClick, true)

  // location.href = '...' and friends, where the Navigation API exists
  if (window.navigation && window.navigation.addEventListener) {
    window.navigation.addEventListener('navigate', function (event) {
      if (event.cancelable && event.destination && !isInternal(event.destination.url)) {
        event.preventDefault()
        block(event.destination.url)
      }
    })
  }

  document.addEventListener('securitypolicyviolation', function (event) {
    if (event.effectiveDirective === 'connect-src') {
      console.warn('[network-guard] blocked connection to', event.blockedURI, '- only local nodes are allowed. LAN nodes must be listed in local-nodes.json.')
    }
  })
})()
