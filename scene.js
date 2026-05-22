import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let scene, camera, renderer, controls;
let heroGroups = [];
let battleParticles;
let spotlightMesh;
let animationTime = 0;

function initScene() {
    const container = document.getElementById('scene-container');
    const canvas = document.getElementById('three-canvas');

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x0a0a0f);
    renderer.shadowMap.enabled = true;

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0a0a0f, 8, 35);

    camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.5, 50);
    camera.position.set(0, 6, 13);
    camera.lookAt(0, 1.0, 0);

    import('three/addons/controls/OrbitControls.js').then(({ OrbitControls }) => {
        controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 1.2, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minDistance = 5;
        controls.maxDistance = 22;
        controls.maxPolarAngle = Math.PI / 2 + 0.3;
        controls.update();
    });

    scene.add(new THREE.AmbientLight(0x404060, 2));

    const sunLight = new THREE.DirectionalLight(0xffffff, 6);
    sunLight.position.set(5, 10, 5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    scene.add(sunLight);

    const pointLight = new THREE.PointLight(0x8888ff, 4, 15);
    pointLight.position.set(-3, 4, 3);
    scene.add(pointLight);

    spotlightMesh = new THREE.SpotLight(0xffd700, 0, 20, Math.PI / 6, 0.3, 0.5);
    spotlightMesh.position.set(0, 8, 0);
    spotlightMesh.target.position.set(0, 0, 0);
    scene.add(spotlightMesh);
    scene.add(spotlightMesh.target);

    createPlatform();

    const gridHelper = new THREE.PolarGridHelper(7, 32, 24, 64, 0x2a2a3a, 0x1a1a2a);
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);

    createSpawnPoints();

    const particlesGeo = new THREE.BufferGeometry();
    const particlesCount = 300;
    const posArray = new Float32Array(particlesCount * 3);
    for (let i = 0; i < particlesCount * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 12;
    }
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    battleParticles = new THREE.Points(particlesGeo, new THREE.PointsMaterial({
        size: 0.04, color: 0xffd700, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    battleParticles.name = 'battleParticles';
    scene.add(battleParticles);

    window.addEventListener('resize', () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });

    animate();
}

function createPlatform() {
    const geo = new THREE.CylinderGeometry(4, 4.3, 0.4, 64);
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a1a28, roughness: 0.7, metalness: 0.3 });
    const platform = new THREE.Mesh(geo, mat);
    platform.position.y = -0.2;
    platform.receiveShadow = true;
    platform.castShadow = true;
    scene.add(platform);

    const topGeo = new THREE.CylinderGeometry(3.9, 3.9, 0.05, 64);
    const topMat = new THREE.MeshStandardMaterial({ color: 0x252535, roughness: 0.4, metalness: 0.5 });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = 0.02;
    topMesh.receiveShadow = true;
    scene.add(topMesh);

    const ringGeo = new THREE.TorusGeometry(3.95, 0.06, 16, 80);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x4a4a5a, roughness: 0.3, metalness: 0.7, emissive: 0x1a1a2a, emissiveIntensity: 0.5 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.05;
    ring.receiveShadow = true;
    scene.add(ring);
}

function createSpawnPoints() {
    const positions = [
        { x: -2.5, z: 0 },
        { x: 1.25, z: -2.2 },
        { x: 1.25, z: 2.2 },
    ];
    positions.forEach(pos => {
        const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.45, 0.55, 48),
            new THREE.MeshBasicMaterial({ color: 0x3a3a4a, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, 0.04, pos.z);
        scene.add(ring);
    });
}

function getSpawnPosition(heroData) {
    // Маг всегда слева и выше
    if (heroData.archetype === 'mage') {
        return { x: -2.5, y: 1.5, z: 0 };
    }
    // Воин и динозавр справа
    if (heroData.archetype === 'warrior') {
        return { x: 1.25, y: 0.4, z: -2.2 };
    }
    // Динозавр (или всё остальное) справа-сзади
    return { x: 1.25, y: 0.4, z: 2.2 };
}

async function addHeroToScene(heroData, index) {
    const pos = getSpawnPosition(heroData);  // ← теперь по архетипу
    const group = await createHeroMesh(heroData);
    group.position.set(pos.x, pos.y, pos.z);
    group.userData.baseY = pos.y;
    group.userData.spawnPos = pos;           // ← сохраняем для битвы
    group.name = `hero-${index}`;
    group.userData.index = index;
    scene.add(group);
    heroGroups.push(group);
    createHeroLabel(group, heroData.name, index);
}

const gltfLoader = new GLTFLoader();

function loadModel(path) {
    return new Promise((resolve) => {
        gltfLoader.load(path, (gltf) => {
            const model = gltf.scene;
            model.traverse(child => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            resolve(model);
        }, undefined, () => {
            resolve(createFallbackMesh());
        });
    });
}

function createFallbackMesh() {
    const group = new THREE.Group();
    const geo = new THREE.OctahedronGeometry(0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff4444, roughness: 0.3 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);
    return group;
}

async function createHeroMesh(heroData) {
    const modelPaths = {
        mage: 'models/mage.glb',
        warrior: 'models/warrior.glb',
        dinosaur: 'models/dinosaur.glb',
    };

    const path = modelPaths[heroData.archetype] || modelPaths.warrior;
    const model = await loadModel(path);
    
    const totalStats = heroData.stats.strength + heroData.stats.agility + heroData.stats.intelligence;
    const scale = 0.8 + (totalStats / 15) * 0.6;
    model.scale.setScalar(scale);
    model.userData = { 
        heroData,
        baseY: 0,
        bobPhase: Math.random() * Math.PI * 2,
        bobSpeed: 0.8 + Math.random() * 0.4,
        bobHeight: 0.15 + Math.random() * 0.2,
    };
    
    return model;
}

function createHeroLabel(group, name, index) {
    const oldLabel = document.getElementById(`label-${index}`);
    if (oldLabel) oldLabel.remove();

    const label = document.createElement('div');
    label.id = `label-${index}`;
    label.className = 'hero-label';
    label.textContent = name;
    document.getElementById('hero-labels').appendChild(label);
    group.userData.labelEl = label;
}

function updateLabels() {
    heroGroups.forEach(group => {
        const label = group.userData.labelEl;
        if (!label) return;
        const pos = group.position.clone();
        pos.y += 2;
        const screenPos = pos.project(camera);
        const x = (screenPos.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-screenPos.y * 0.5 + 0.5) * window.innerHeight;
        label.style.display = screenPos.z > 0 ? 'block' : 'none';
        label.style.left = x + 'px';
        label.style.top = y + 'px';
    });
}

function playBattleAnimation(heroes, result, onComplete) {
    const duration = 7;
    const startTime = performance.now() / 1000;
    battleParticles.material.opacity = 0.6;
    spotlightMesh.intensity = 2;

    heroGroups.forEach(group => {
        if (group && group.userData.baseY === undefined) {
            group.userData.baseY = group.position.y;
        }
    });

    function battleTick() {
        const elapsed = performance.now() / 1000 - startTime;
        const t = Math.min(elapsed / duration, 1);

        if (t < 0.2) {
            const moveT = t / 0.2;
            heroGroups.forEach((group, i) => {
                if (!group) return;
                const start = group.userData.spawnPos || getSpawnPositionByIndex(i);
                // Центрируем в зависимости от количества героев
                const total = heroGroups.length;
                const targetX = total === 2 ? (i - 0.5) * 2.5 : (i - 1) * 1.8;
                const target = { x: targetX, y: 1.2, z: 0 };
                group.position.x = start.x + (target.x - start.x) * moveT;
                group.position.z = start.z + (target.z - start.z) * moveT;
                group.position.y = start.y + Math.sin(moveT * Math.PI) * 1.5;
            });
        } else if (t < 0.6) {
            heroGroups.forEach((group, i) => {
                if (!group) return;
                group.position.y += Math.sin(elapsed * 25 + i) * 0.01;
                group.rotation.z = Math.sin(elapsed * 15 + i) * 0.2;
            });
            battleParticles.material.opacity = 0.4 + Math.sin(elapsed * 15) * 0.3;
        } else if (t < 0.85) {
            const resultT = (t - 0.6) / 0.25;
            const wGroup = heroGroups[result.winner.index];
            if (wGroup) {
                wGroup.position.y += 0.05;
                wGroup.rotation.y += 0.08;
                wGroup.traverse(child => {
                    if (child.material && child.material.emissive) {
                        child.material.emissive = new THREE.Color(0xffd700);
                        child.material.emissiveIntensity = 0.8;
                    }
                });
            }
            if (result.loser && heroGroups[result.loser.index]) {
                heroGroups[result.loser.index].position.y -= 0.05;
                heroGroups[result.loser.index].rotation.x += 0.05;
            }
            spotlightMesh.intensity = 2 + resultT * 4;
        } else {
            battleParticles.material.opacity = Math.max(0, battleParticles.material.opacity - 0.02);
        }

        if (t < 1) {
            requestAnimationFrame(battleTick);
        } else {
            battleParticles.material.opacity = 0;
            spotlightMesh.intensity = 3;
            
            const wGroup = heroGroups[result.winner.index];
            if (wGroup) wGroup.position.y = 3;
            
            if (result.loser && heroGroups[result.loser.index]) {
                heroGroups[result.loser.index].position.y = -2;
                heroGroups[result.loser.index].scale.setScalar(0.3);
            }
            
            if (onComplete) onComplete();
        }
    }

    requestAnimationFrame(battleTick);
}

function getSpawnPositionByIndex(index) {
    const positions = [
        { x: -2.5, y: 1.5, z: 0 },
        { x: 1.25, y: 0.4, z: -2.2 },
        { x: 1.25, y: 0.4, z: 2.2 },
    ];

    return positions[index] || positions[0];
}

function resetScene() {
    heroGroups.forEach(group => {
        if (group.userData.labelEl) group.userData.labelEl.remove();
        scene.remove(group);
    });
    heroGroups = [];
    document.getElementById('hero-labels').innerHTML = '';
    battleParticles.material.opacity = 0;
    spotlightMesh.intensity = 0;
}

function animate() {
    requestAnimationFrame(animate);
    
    if (controls) controls.update();
    
    // Анимация покачивания героев
    heroGroups.forEach(group => {
        if (group.userData.baseY !== undefined) {
            group.userData.bobPhase += 0.01 * group.userData.bobSpeed;
            const bob = Math.sin(group.userData.bobPhase) * group.userData.bobHeight;
            group.position.y = group.userData.baseY + bob;
            
            // Лёгкое вращение
            group.rotation.y += 0.002;
        }
    });
    
    updateLabels();
    renderer.render(scene, camera);
}

export { initScene, addHeroToScene, playBattleAnimation, resetScene, heroGroups };