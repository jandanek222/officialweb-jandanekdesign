/* Příprava 3D scén po malých kouscích, aby se stránka nezasekla – společné pro hero (hero-scene.entry.js) a vodu ve službách
   (fall-scene.entry.js). */

// Další snímek (záložka na pozadí snímky brzdí nebo vůbec nedává – příprava tam běží dál po 100 ms).
export const nextFrame = () => new Promise(resolve => { const id = setTimeout(resolve, 100); requestAnimationFrame(() => { clearTimeout(id); resolve(); }); });

// Práce pro grafiku po kouscích: další kus se zadá, až jsou hotové všechny kromě posledních queue. Bez čekání se nahromadí vteřiny práce
// a prohlížeč na ně při kreslení stránky čeká (stránka stojí). lost: kontext vypadl, nečeká se.
export function gpuTurns(gl, lost = () => false) {
  const fences = [];
  return async (queue = 1) => {
    fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush();
    let tries = 0;
    do {
      await nextFrame();
      while (fences.length && (!fences[0] || gl.getSyncParameter(fences[0], gl.SYNC_STATUS) !== gl.UNSIGNALED)) gl.deleteSync(fences.shift());
    } while (fences.length > queue && !lost() && ++tries < 300);
  };
}
