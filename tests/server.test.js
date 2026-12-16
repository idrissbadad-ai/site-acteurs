import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, resolveFile } from '../server.js';

let server, base;
beforeAll(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => new Promise((r) => server.close(r)));

describe('Serveur web (ce que Render exécute)', () => {
  it('S01 la page d\'accueil du jeu répond', async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(await res.text()).toContain('Touche touche 3D');
  });
  it('S02 le contrôle de santé /healthz répond « ok »', async () => {
    const res = await fetch(`${base}/healthz`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('ok');
  });
  it('S03 la logique du jeu et Three.js sont servis', async () => {
    for (const p of ['/main.js', '/src/logic.js', '/vendor/three/three.module.js', '/vendor/three/three.core.js']) {
      const res = await fetch(base + p);
      expect(res.status, p).toBe(200);
      expect(res.headers.get('content-type')).toContain('javascript');
    }
  });
  it('S06 les modèles 3D et les modules Three.js complémentaires sont servis', async () => {
    for (const p of ['/models/soldat.glb', '/models/mannequin.glb']) {
      const res = await fetch(base + p);
      expect(res.status, p).toBe(200);
      expect(res.headers.get('content-type')).toBe('model/gltf-binary');
    }
    for (const p of ['/vendor/three-addons/loaders/GLTFLoader.js', '/vendor/three-addons/utils/SkeletonUtils.js', '/src/skins.js']) {
      const res = await fetch(base + p);
      expect(res.status, p).toBe(200);
    }
  });
  it('S04 une page inconnue renvoie 404', async () => {
    expect((await fetch(`${base}/nexiste-pas.js`)).status).toBe(404);
  });
  it('S05 impossible de lire des fichiers hors des dossiers publics', () => {
    expect(resolveFile('/src/../server.js')).toBeNull();
    expect(resolveFile('/%2e%2e/package.json')).toBeNull();
  });
});
