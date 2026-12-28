
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [coins, setCoins] = useState(300);
  const [wave, setWave] = useState(1);
  const [towers, setTowers] = useState(0);
  const [message, setMessage] = useState('Your kingdom is waiting!');

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101a2b');

    const camera = new THREE.PerspectiveCamera(
      55,
      mount.clientWidth / mount.clientHeight,
      0.1,
      100
    );

    camera.position.set(12, 15, 18);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x334422, 2));

    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(5, 12, 8);
    scene.add(light);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: '#31583b' })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const path = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.12, 23),
      new THREE.MeshStandardMaterial({ color: '#a68a60' })
    );
    path.position.set(0, 0.08, 0);
    scene.add(path);

    const castle = new THREE.Group();

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(7, 3, 5),
      new THREE.MeshStandardMaterial({ color: '#8794a6' })
    );
    wall.position.y = 1.5;
    castle.add(wall);

    for (const x of [-3.2, 3.2]) {
      for (const z of [-2.1, 2.1]) {
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(0.8, 1, 5, 8),
          new THREE.MeshStandardMaterial({ color: '#c2cbd4' })
        );
        tower.position.set(x, 2.5, z);
        castle.add(tower);
      }
    }

    castle.position.set(0, 0, -11);
    scene.add(castle);

    const trees = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const x = i % 2 === 0 ? -7 : 7;
      const z = -9 + Math.floor(i / 2) * 2;

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.3, 1.5),
        new THREE.MeshStandardMaterial({ color: '#69452b' })
      );
      trunk.position.set(x, 0.75, z);
      trees.add(trunk);

      const leaves = new THREE.Mesh(
        new THREE.ConeGeometry(1, 2.5, 7),
        new THREE.MeshStandardMaterial({ color: '#174b31' })
      );
      leaves.position.set(x, 2.4, z);
      trees.add(leaves);
    }
    scene.add(trees);

    let animationId = 0;

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };

    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) {
            material.forEach((m) => m.dispose());
          } else {
            material.dispose();
          }
        }
      });
    };
  }, []);

  const buildTower = (type: string, cost: number) => {
    if (coins < cost) {
      setMessage('Not enough coins!');
      return;
    }
    setCoins(coins - cost);
    setTowers(towers + 1);
    setMessage(type + ' tower selected!');
  };

  return (
    <main className="game">
      <header className="topbar">
        <div>
          <h1>KINGDOM DEFENDER</h1>
          <p>Defend your kingdom!</p>
        </div>
        <div className="stats">
          <span>🪙 {coins}</span>
          <span>🌊 {wave}</span>
        </div>
      </header>

      <section className="game-world" ref={mountRef}>
        <div className="world-label">MEDIEVAL KINGDOM</div>
      </section>

      <section className="controls">
        <h2>Build Your Defence</h2>
        <div className="tower-grid">
          <button onClick={() => buildTower('Archer', 100)}>
            🏹<br />Archer<br />100 coins
          </button>
          <button onClick={() => buildTower('Cannon', 150)}>
            💣<br />Cannon<br />150 coins
          </button>
          <button onClick={() => buildTower('Magic', 200)}>
            🔮<br />Magic<br />200 coins
          </button>
          <button onClick={() => buildTower('Ice', 120)}>
            ❄️<br />Ice<br />120 coins
          </button>
        </div>

        <p className="message">{message}</p>
        <p>Towers selected: {towers}</p>

        <button
          className="wave-button"
          onClick={() => {
            setWave(wave + 1);
            setCoins(coins + 100);
            setMessage('Wave ' + (wave + 1) + ' started!');
          }}
        >
          ⚔️ START NEXT WAVE
        </button>
      </section>
    </main>
  );
}
