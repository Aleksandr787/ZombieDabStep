import * as THREE from 'three';
import zombieImageUrl from './images/zombie.png?url';

export class Zombie {
    private mesh: THREE.Group;
    private spriteMesh: THREE.Mesh | null = null;
    private position: THREE.Vector2;
    private velocity: THREE.Vector2;
    private health: number = 100;
    private speed: number = 50;
    private texture: THREE.Texture | null = null;

    constructor(startPosition: THREE.Vector2) {
        this.position = startPosition.clone();
        this.velocity = new THREE.Vector2(0, 0);
        
        this.mesh = new THREE.Group();
        
        // Загружаем текстуру зомби
        const loader = new THREE.TextureLoader();
        
        // Создаём спрайт из изображения
        // Используем импортированный URL
        loader.load(zombieImageUrl, (texture) => {
            this.texture = texture;
            
            // Определяем размер спрайта на основе текстуры
            // Используем реальный размер изображения или задаём базовый размер
            const baseSize = 60; // Базовый размер в пикселях
            const imageWidth = texture.image.width || baseSize;
            const imageHeight = texture.image.height || baseSize;
            
            // Сохраняем пропорции, но масштабируем до приемлемого размера
            const maxDimension = Math.max(imageWidth, imageHeight);
            const scale = baseSize / maxDimension;
            const spriteWidth = imageWidth * scale;
            const spriteHeight = imageHeight * scale;
            
            // Создаём плоскость для спрайта
            const geometry = new THREE.PlaneGeometry(spriteWidth, spriteHeight);
            
            // Материал с текстурой - увеличиваем контрастность через яркий цвет
            // Используем более яркий и насыщенный цвет для лучшей видимости
            const material = new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                alphaTest: 0.1,
                side: THREE.DoubleSide,
                // Яркий цвет для увеличения контрастности
                color: new THREE.Color(1.1, 0.95, 0.85) // Ярче и с красноватым оттенком
            });
            
            this.spriteMesh = new THREE.Mesh(geometry, material);
            this.mesh.add(this.spriteMesh);
            
            // Эффект свечения - делаем более ярким и заметным
            const glowGeometry = new THREE.CircleGeometry(spriteWidth * 0.7, 16);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: 0xff0000, // Яркий красный
                side: THREE.FrontSide,
                transparent: true,
                opacity: 0.5 // Увеличиваем непрозрачность для большей заметности
            });
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            glow.position.z = -0.1;
            this.mesh.add(glow);
            
            // Добавляем внешний контур для дополнительной контрастности
            const outlineGeometry = new THREE.RingGeometry(spriteWidth * 0.5, spriteWidth * 0.55, 32);
            const outlineMaterial = new THREE.MeshBasicMaterial({
                color: 0xff3333,
                side: THREE.FrontSide,
                transparent: true,
                opacity: 0.8
            });
            const outline = new THREE.Mesh(outlineGeometry, outlineMaterial);
            outline.position.z = 0.05;
            this.mesh.add(outline);
        }, undefined, (error) => {
            console.warn('Не удалось загрузить текстуру зомби, используем fallback:', error);
            // Fallback: создаём простой спрайт если загрузка не удалась
            this.createFallbackSprite();
        });
        
        this.mesh.position.set(this.position.x, this.position.y, 0);

        // Пульсация
        this.animatePulse();
    }
    
    private createFallbackSprite(): void {
        // Простой fallback спрайт
        const geometry = new THREE.PlaneGeometry(60, 80);
        const material = new THREE.MeshBasicMaterial({
            color: 0x8b4513,
            transparent: true,
            side: THREE.DoubleSide
        });
        this.spriteMesh = new THREE.Mesh(geometry, material);
        this.mesh.add(this.spriteMesh);
    }

    private animatePulse(): void {
        const animate = () => {
            const time = Date.now() * 0.005;
            const scale = 1 + Math.sin(time) * 0.05;
            this.mesh.scale.set(scale, scale, 1);
            requestAnimationFrame(animate);
        };
        animate();
    }

    public update(deltaTime: number, targetPosition: THREE.Vector2): void {
        // Движение к игроку
        const direction = new THREE.Vector2()
            .subVectors(targetPosition, this.position)
            .normalize();
        
        this.velocity.copy(direction).multiplyScalar(this.speed);
        this.position.add(this.velocity.clone().multiplyScalar(deltaTime));
        
        this.mesh.position.set(this.position.x, this.position.y, 0);

        // Поворот к игроку
        const angle = Math.atan2(direction.y, direction.x);
        this.mesh.rotation.z = angle;
    }

    public takeDamage(damage: number): void {
        this.health -= damage;
        
        // Визуальный эффект урона - мигание белым
        if (this.spriteMesh && this.spriteMesh.material instanceof THREE.MeshBasicMaterial) {
            const originalColor = this.spriteMesh.material.color.clone();
            this.spriteMesh.material.color.setHex(0xffffff);
            
            setTimeout(() => {
                if (this.spriteMesh && this.spriteMesh.material instanceof THREE.MeshBasicMaterial) {
                    this.spriteMesh.material.color.copy(originalColor);
                }
            }, 100);
        }
    }

    public isDead(): boolean {
        return this.health <= 0;
    }

    public getMesh(): THREE.Group {
        return this.mesh;
    }

    public getPosition(): THREE.Vector2 {
        return this.position;
    }

    public dispose(): void {
        // Освобождаем текстуру
        if (this.texture) {
            this.texture.dispose();
        }
        
        // Освобождаем геометрию и материал
        this.mesh.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                child.geometry.dispose();
                if (child.material instanceof THREE.Material) {
                    child.material.dispose();
                }
            }
        });
    }
}

