import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Meta descarga los medios de /ig/ con facebookexternalhit/Facebot; si robots.txt se lo impide, Instagram rechaza la publicación
// con "Restricted by robots.txt". El resto de los robots sí debe quedar fuera de /ig/.
const grupos = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')
  .split(/\n\s*\n/).map((b) => b.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')))
  .filter((l) => l.some((x) => /^user-agent:/i.test(x)));
const reglas = (agente) => grupos.find((g) => g.some((x) => x.toLowerCase() === `user-agent: ${agente.toLowerCase()}`)) || [];

test('robots.txt: los robots de Meta pueden descargar /ig/ y el resto no', () => {
  for (const a of ['facebookexternalhit', 'Facebot']) {
    const r = reglas(a);
    assert.ok(r.includes('Allow: /ig/'), `${a} debe poder leer /ig/`);
    assert.ok(!r.includes('Disallow: /ig/'), `${a} no debe tener /ig/ bloqueado`);
  }
  assert.ok(reglas('*').includes('Disallow: /ig/'));
});
