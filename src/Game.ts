import * as THREE from 'three';
import { Player } from './Player';
import { Zombie } from './Zombie';
import { AudioManager } from './AudioManager';
import mapImageUrl from './images/map.jpg?url';

export class Game {
    private scene: THREE.Scene;
    private camera: THREE.OrthographicCamera;
    private renderer: THREE.WebGLRenderer;
    private player: Player;
    private zombies: Zombie[] = [];
    private zombiesContainer: THREE.Group;
    private bullets: THREE.Group[] = [];
    private score: number = 0;
    private health: number = 100;
    private isPlaying: boolean = false;
    private lastZombieSpawn: number = 0;
    private zombieSpawnInterval: number = 1500;
    private audioManager: AudioManager;
    private lastFrameTime: number = 0;
    private gridHelper: THREE.GridHelper | null = null;
    private backgroundMesh: THREE.Mesh | null = null;
    private backgroundTexture: THREE.Texture | null = null;
    private usePatternRepeat: boolean = true; // true - повторяющийся паттерн, false - растягивание
    
    // UI элементы
    private scoreElement: HTMLElement;
    private healthElement: HTMLElement;
    private startScreen: HTMLElement;
    private beatBar: HTMLElement;

    constructor() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a0a);
        
        // Загружаем и создаём фоновое изображение
        this.createBackgroundMap();
        
        // Добавляем фоновые эффекты
        this.createBackgroundEffects();
        
        // Создаём камеру для 2D вида
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.camera = new THREE.OrthographicCamera(
            -width / 2, width / 2,
            height / 2, -height / 2,
            0.1, 1000
        );
        this.camera.position.z = 100;

        // Рендерер
        this.renderer = new THREE.WebGLRenderer({
            canvas: document.getElementById('gameCanvas') as HTMLCanvasElement,
            antialias: true
        });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(window.devicePixelRatio);

        // Контейнер для зомби
        this.zombiesContainer = new THREE.Group();
        this.scene.add(this.zombiesContainer);

        // Игрок
        this.player = new Player();
        this.scene.add(this.player.getMesh());

        // Аудио менеджер
        this.audioManager = new AudioManager();

        // UI элементы
        this.scoreElement = document.getElementById('score')!;
        this.healthElement = document.getElementById('health')!;
        this.startScreen = document.getElementById('startScreen')!;
        this.beatBar = document.getElementById('beatBar')!;

        // Обработчики событий
        this.setupEventListeners();
    }

    init(): void {
        document.getElementById('startButton')?.addEventListener('click', () => {
            this.startGame();
        });
    }

    private setupEventListeners(): void {
        window.addEventListener('resize', () => this.onWindowResize());
        
        // Клики по canvas - используем mousedown для более быстрой реакции
        this.renderer.domElement.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.onCanvasClick(e);
        });
        
        // Также обрабатываем click для совместимости
        this.renderer.domElement.addEventListener('click', (e) => {
            e.preventDefault();
            this.onCanvasClick(e);
        });
        
        // Обновление индикатора бита
        this.audioManager.onBeat(() => {
            this.beatBar.style.width = '100%';
            setTimeout(() => {
                this.beatBar.style.width = '0%';
            }, 100);
        });
    }

    private startGame(): void {
        this.isPlaying = true;
        this.startScreen.style.display = 'none';
        this.score = 0;
        this.health = 100;
        this.zombies = [];
        this.bullets = [];
        this.lastFrameTime = 0;
        this.zombieSpawnInterval = 1500;
        
        // Очистка старых зомби
        while (this.zombiesContainer.children.length > 0) {
            this.zombiesContainer.remove(this.zombiesContainer.children[0]);
        }

        // Запуск аудио
        this.audioManager.start();
        
        // Запуск игрового цикла
        this.lastFrameTime = Date.now();
        this.gameLoop();
    }

    private onCanvasClick(event: MouseEvent): void {
        if (!this.isPlaying) return;

        const rect = this.renderer.domElement.getBoundingClientRect();
        
        // Нормализуем координаты для ортографической камеры
        const mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const mouseY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        
        // Создаём 3D точку из 2D координат
        const mouse = new THREE.Vector2(mouseX, mouseY);
        
        // Проверяем клик по зомби
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        // Проверяем пересечение со всеми объектами зомби
        const intersects = raycaster.intersectObjects(this.zombiesContainer.children, true);
        
        let hitZombie: Zombie | null = null;
        let hitPoint: THREE.Vector3 | null = null;
        
        if (intersects.length > 0) {
            // Ищем зомби, который был поражён
            for (const intersect of intersects) {
                const zombie = this.zombies.find(z => {
                    // Проверяем, является ли пересечённый объект частью этого зомби
                    let obj: THREE.Object3D | null = intersect.object;
                    while (obj) {
                        if (obj === z.getMesh()) {
                            return true;
                        }
                        obj = obj.parent;
                    }
                    return false;
                });
                
                if (zombie) {
                    hitZombie = zombie;
                    hitPoint = intersect.point;
                    break;
                }
            }
        }
        
        // Вычисляем мировую позицию клика
        const worldPos = new THREE.Vector3(
            mouseX * (this.camera.right - this.camera.left) / 2,
            mouseY * (this.camera.top - this.camera.bottom) / 2,
            0
        );
        
        // Поворачиваем персонажа в направлении выстрела
        const clickPos2D = new THREE.Vector2(worldPos.x, worldPos.y);
        this.player.lookAt(clickPos2D);
        
        // Если не нашли через raycaster, проверяем расстояние до зомби
        if (!hitZombie) {
            // Ищем ближайшего зомби в радиусе 30 пикселей
            let closestZombie: Zombie | null = null;
            let closestDistance = 30; // Радиус попадания
            
            for (const zombie of this.zombies) {
                const zombiePos = zombie.getPosition();
                const distance = clickPos2D.distanceTo(zombiePos);
                
                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestZombie = zombie;
                }
            }
            
            if (closestZombie) {
                hitZombie = closestZombie;
                hitPoint = new THREE.Vector3(
                    closestZombie.getPosition().x,
                    closestZombie.getPosition().y,
                    0
                );
            }
        }
        
        // Если попали по зомби
        if (hitZombie && hitPoint) {
            const isOnBeat = this.audioManager.isOnBeat();
            const damage = isOnBeat ? 100 : 50;
            
            hitZombie.takeDamage(damage);
            if (hitZombie.isDead()) {
                this.removeZombie(hitZombie);
                this.score += isOnBeat ? 20 : 10;
                this.updateUI();
            }
            
            // Визуальный эффект попадания
            this.createHitEffect(hitPoint, isOnBeat);
        } else {
            // Если промахнулись, всё равно показываем эффект выстрела
            this.createHitEffect(worldPos, false);
        }
    }

    private createHitEffect(position: THREE.Vector3, isOnBeat: boolean): void {
        const geometry = new THREE.RingGeometry(5, 20, 16);
        const material = new THREE.MeshBasicMaterial({
            color: isOnBeat ? 0x00ff00 : 0xff00ff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.8
        });
        const ring = new THREE.Mesh(geometry, material);
        ring.position.copy(position);
        this.scene.add(ring);

        // Анимация расширения и исчезновения
        const startTime = Date.now();
        const animate = () => {
            const elapsed = Date.now() - startTime;
            if (elapsed > 300) {
                this.scene.remove(ring);
                return;
            }
            
            const scale = 1 + (elapsed / 300) * 2;
            ring.scale.set(scale, scale, 1);
            ring.material.opacity = 0.8 * (1 - elapsed / 300);
            
            requestAnimationFrame(animate);
        };
        animate();
    }

    private spawnZombie(): void {
        const side = Math.floor(Math.random() * 4); // 0-верх, 1-право, 2-низ, 3-лево
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        let x: number, y: number;
        
        switch (side) {
            case 0: // Верх
                x = (Math.random() - 0.5) * width;
                y = height / 2;
                break;
            case 1: // Право
                x = width / 2;
                y = (Math.random() - 0.5) * height;
                break;
            case 2: // Низ
                x = (Math.random() - 0.5) * width;
                y = -height / 2;
                break;
            case 3: // Лево
                x = -width / 2;
                y = (Math.random() - 0.5) * height;
                break;
        }

        const zombie = new Zombie(new THREE.Vector2(x, y));
        this.zombies.push(zombie);
        this.zombiesContainer.add(zombie.getMesh());
    }

    private removeZombie(zombie: Zombie): void {
        const index = this.zombies.indexOf(zombie);
        if (index > -1) {
            this.zombies.splice(index, 1);
            this.zombiesContainer.remove(zombie.getMesh());
            zombie.dispose();
        }
    }

    private updateZombies(deltaTime: number): void {
        const playerPos = this.player.getPosition();
        
        this.zombies.forEach(zombie => {
            zombie.update(deltaTime, playerPos);
            
            // Проверка столкновения с игроком
            const distance = zombie.getPosition().distanceTo(playerPos);
            if (distance < 30) {
                this.health -= 10 * deltaTime;
                if (this.health <= 0) {
                    this.gameOver();
                }
                this.updateUI();
            }
        });

        // Удаление мёртвых зомби
        this.zombies = this.zombies.filter(zombie => {
            if (zombie.isDead()) {
                this.zombiesContainer.remove(zombie.getMesh());
                zombie.dispose();
                return false;
            }
            return true;
        });
    }

    private gameOver(): void {
        this.isPlaying = false;
        this.audioManager.stop();
        this.startScreen.style.display = 'block';
        const button = document.getElementById('startButton');
        if (button) {
            button.textContent = 'ИГРАТЬ СНОВА';
        }
    }

    private updateUI(): void {
        this.scoreElement.textContent = `Счёт: ${Math.floor(this.score)}`;
        this.healthElement.textContent = `Здоровье: ${Math.floor(this.health)}`;
        this.healthElement.style.color = this.health > 50 ? '#ff0000' : '#ff6666';
    }

    private gameLoop(): void {
        if (!this.isPlaying) return;

        const currentTime = Date.now();
        
        // Правильный расчёт deltaTime
        const deltaTime = this.lastFrameTime === 0 
            ? 0.016 
            : Math.min((currentTime - this.lastFrameTime) / 1000, 0.1);
        this.lastFrameTime = currentTime;

        // Спавн зомби
        if (currentTime - this.lastZombieSpawn > this.zombieSpawnInterval) {
            this.spawnZombie();
            this.lastZombieSpawn = currentTime;
            // Увеличиваем сложность
            this.zombieSpawnInterval = Math.max(800, this.zombieSpawnInterval - 10);
        }

        // Обновление зомби
        this.updateZombies(deltaTime);

        // Рендер
        this.renderer.render(this.scene, this.camera);

        requestAnimationFrame(() => this.gameLoop());
    }

    private onWindowResize(): void {
        const width = window.innerWidth;
        const height = window.innerHeight;

        this.camera.left = -width / 2;
        this.camera.right = width / 2;
        this.camera.top = height / 2;
        this.camera.bottom = -height / 2;
        this.camera.updateProjectionMatrix();

        this.renderer.setSize(width, height);
        
        // Обновляем размер фонового изображения
        this.updateBackgroundSize();
    }
    
    private createBackgroundMap(): void {
        const loader = new THREE.TextureLoader();
        
        loader.load(mapImageUrl, (texture) => {
            this.backgroundTexture = texture;
            
            if (this.usePatternRepeat) {
                // Режим повторяющегося паттерна
                texture.wrapS = THREE.RepeatWrapping;
                texture.wrapT = THREE.RepeatWrapping;
                // Настраиваем количество повторений на основе размера экрана
                const repeatX = Math.ceil(window.innerWidth / (texture.image.width || 512));
                const repeatY = Math.ceil(window.innerHeight / (texture.image.height || 512));
                texture.repeat.set(repeatX, repeatY);
            } else {
                // Режим растягивания
                texture.wrapS = THREE.ClampToEdgeWrapping;
                texture.wrapT = THREE.ClampToEdgeWrapping;
            }
            
            // Создаём плоскость для фона
            const width = window.innerWidth;
            const height = window.innerHeight;
            const geometry = new THREE.PlaneGeometry(width, height);
            
            // Затемняем фон: используем темный цвет, смешанный с текстурой
            // Коэффициент затемнения (0.0 - полностью черный, 1.0 - оригинальная яркость)
            const darknessFactor = 0.5; // Затемняем до 50% от оригинальной яркости
            const material = new THREE.MeshBasicMaterial({
                map: texture,
                color: new THREE.Color(darknessFactor, darknessFactor, darknessFactor), // Темный оттенок
                side: THREE.DoubleSide
            });
            
            this.backgroundMesh = new THREE.Mesh(geometry, material);
            this.backgroundMesh.position.z = -100; // Размещаем далеко позади всех объектов
            this.scene.add(this.backgroundMesh);
        }, undefined, (error) => {
            console.warn('Не удалось загрузить фоновое изображение:', error);
        });
    }
    
    private updateBackgroundSize(): void {
        if (!this.backgroundMesh || !this.backgroundTexture) return;
        
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        // Обновляем размер плоскости
        this.backgroundMesh.geometry.dispose();
        this.backgroundMesh.geometry = new THREE.PlaneGeometry(width, height);
        
        if (this.usePatternRepeat && this.backgroundTexture) {
            // Обновляем количество повторений текстуры
            const repeatX = Math.ceil(width / (this.backgroundTexture.image.width || 512));
            const repeatY = Math.ceil(height / (this.backgroundTexture.image.height || 512));
            this.backgroundTexture.repeat.set(repeatX, repeatY);
        }
    }

    private createBackgroundEffects(): void {
        // Сетка в стиле дабстеп (более темная, чтобы не перекрывать фон)
        this.gridHelper = new THREE.GridHelper(
            Math.max(window.innerWidth, window.innerHeight) * 2,
            20,
            0x002200, // Темнее зеленый для основных линий
            0x001100  // Еще темнее для второстепенных линий
        );
        this.gridHelper.position.z = -50;
        this.scene.add(this.gridHelper);

        // Анимируем сетку
        const animateGrid = () => {
            if (!this.gridHelper) {
                requestAnimationFrame(animateGrid);
                return;
            }
            
            const time = Date.now() * 0.001;
            this.gridHelper!.rotation.z = Math.sin(time * 0.5) * 0.1;
            
            // Пульсация на битах
            if (this.isPlaying && this.audioManager.isOnBeat()) {
                this.gridHelper!.scale.set(1.05, 1.05, 1);
            } else {
                this.gridHelper!.scale.set(1, 1, 1);
            }
            
            requestAnimationFrame(animateGrid);
        };
        animateGrid();
    }
}

