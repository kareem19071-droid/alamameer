import type {Plugin} from 'vite';

// PWA: emits manifest, icons and service worker into dist, all under the Vite base path.
const ICON_192 = 'iVBORw0KGgoAAAANSUhEUgAAAMAAAADAAgMAAAAvsoSUAAAADFBMVEXoqihcKBYwFg4UCwhz1sn0AAACN0lEQVR42u2ZQW7bMBBF/yji2l5El+gpuOmeBaTASx/F9/ElmhtopeYC3SeA4E0hqwvbMYcciiISFC063tgC583/wxnSMUIzyl4VFFBAAQUUUEABBRRQ4J8FnolqeYXEv4wJADCvVni+vNVrFd621w+b11UK0/adtILEHL2+3xcf4lXBEvnpVlh68x+2K4om7jirMPFHmwVG/thnLVG4ixmFKcxoM8AYAn0G6DM1RTVQPAqLClM8O3ZxloTx3PCIKlNCVETxmQ6KJukALChMUk67UPSrBGyWii69l3opZPzMXSIxZv68u3WSY+yHFJBtQ9CIj9XQyzHjn/3KYo2T+4b6V6HCt0MZYPCSABKNdjjvSxQMgFMJ4ABgvx4wAJPgwDYh4En4wGi+WlnAk6h4tseEALATgJ8AOVkAOB8i4HQAYKwsgFv3POBS16Ms8C5xB4brADpZ4CZRMUPgpgyzd5GouCFuKtiBwQcG71Q4UeCatOKbxky5EDjdgR1baGQBYH8DBqm/LgZOV4AZupky0uzuL5fAU7xyRCdO+5dKMAQAzsjH44VmnHeF99JT4c03FN58064MePihP2n+BqAu7HNbBhhXZsk4wRKl/+XRWKEGanFMxHfSLpkWibNJnbStxt1TxZlioHG+eJwpBBrL7caZPGth1DEuN1TokIihTpol6sRN9MtlALWJbffte4BpU41qxJ9lxqVa21mpgY0tO0BF8agTo5NW6PReUkABBRRQQAEF/ivgN3bi3+ldn3VyAAAAAElFTkSuQmCC';
const ICON_512 = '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';

export function pwaPlugin(base: string): Plugin {
  const manifest = {
    name: 'غروب الحافة - تكتيك وتسلل',
    short_name: 'الأمامير',
    description: 'لعبة تكتيك وتسلل في الغرب المتوحش',
    lang: 'ar',
    dir: 'rtl',
    start_url: base,
    scope: base,
    id: base,
    display: 'fullscreen',
    display_override: ['fullscreen', 'standalone'],
    orientation: 'landscape',
    background_color: '#140B08',
    theme_color: '#140B08',
    icons: [
      {src: base + 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable'},
      {src: base + 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable'},
    ],
  };
  const sw = `const C='alamameer-v1';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['${base}','${base}icon-192.png'])).catch(()=>{}));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||!r.url.startsWith(self.location.origin))return;
  e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res;}).catch(()=>caches.match(r).then(m=>m||caches.match('${base}'))));
});
`;
  return {
    name: 'alamameer-pwa',
    apply: 'build',
    generateBundle() {
      this.emitFile({type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest)});
      this.emitFile({type: 'asset', fileName: 'sw.js', source: sw});
      this.emitFile({type: 'asset', fileName: 'icon-192.png', source: Buffer.from(ICON_192, 'base64')});
      this.emitFile({type: 'asset', fileName: 'icon-512.png', source: Buffer.from(ICON_512, 'base64')});
    },
    transformIndexHtml() {
      return [
        {tag: 'link', attrs: {rel: 'manifest', href: base + 'manifest.webmanifest'}, injectTo: 'head'},
        {tag: 'link', attrs: {rel: 'icon', type: 'image/png', href: base + 'icon-192.png'}, injectTo: 'head'},
        {tag: 'link', attrs: {rel: 'apple-touch-icon', href: base + 'icon-192.png'}, injectTo: 'head'},
        {tag: 'meta', attrs: {name: 'theme-color', content: '#140B08'}, injectTo: 'head'},
        {tag: 'meta', attrs: {name: 'mobile-web-app-capable', content: 'yes'}, injectTo: 'head'},
        {tag: 'meta', attrs: {name: 'apple-mobile-web-app-capable', content: 'yes'}, injectTo: 'head'},
        {tag: 'meta', attrs: {name: 'apple-mobile-web-app-title', content: 'الأمامير'}, injectTo: 'head'},
        {tag: 'script', children: "if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('" + base + "sw.js',{scope:'" + base + "'});});}", injectTo: 'body'},
      ];
    },
  };
}
