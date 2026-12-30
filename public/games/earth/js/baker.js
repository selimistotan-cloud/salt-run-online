/* Eat The Earth - baker worker
   Bakes blocks of cake (meshes) away from the main thread, so eating never makes the game stutter. */
importScripts('cake-core.js', 'cake-textures.js');
onmessage = e => {
  const m = e.data, K = CakeCore;
  switch (m.t) {
    case 'map': K.setMap(m.w, m.h, m.bytes); break;
    case 'bite': K.bites.push(m.b); break;
    case 'bites': K.bites = m.list; break;
    case 'tex': { const d = CakeTextures.make(m.size); postMessage({ tex: d, size: m.size }, [d.buffer]); break; }
    case 'mesh': {
      const r = K.meshBlock(m.x, m.y, m.z, m.s, m.ao);
      if (r) postMessage({ id: m.id, r }, [r.pos.buffer, r.nor.buffer, r.aux.buffer, r.idx.buffer]);
      else postMessage({ id: m.id, r: null });
    }
  }
};
