import * as THREE from 'three';
import personImageUrl from './images/person.png?url';

export class Player {
    private mesh: THREE.Group;
    private spriteMesh: THREE.Mesh | null = null;
    private position: THREE.Vector2;
    private texture: THREE.Texture | null = null;

    constructor() {
        this.position = new THREE.Vector2(0, 0);
        
        // Создаём группу для меша игрока
        this.mesh = new THREE.Group();
        
        // Загружаем текстуру персонажа
        const loader = new THREE.TextureLoader();
        
        loader.load(personImageUrl, (texture) => {
            this.texture = texture;
            
            // Определяем размер спрайта на основе текстуры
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
            
            // Материал с текстурой
            const material = new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                alphaTest: 0.1,
                side: THREE.DoubleSide
            });
            
            this.spriteMesh = new THREE.Mesh(geometry, material);
            this.mesh.add(this.spriteMesh);
        }, undefined, (error) => {
            console.warn('Не удалось загрузить текстуру персонажа, используем fallback:', error);
            // Fallback: создаём простой спрайт если загрузка не удалась
            this.createFallbackSprite();
        });
        
        this.mesh.position.set(this.position.x, this.position.y, 0);

        // Пульсация
        this.animatePulse();
    }
    
    private createFallbackSprite(): void {
        // Простой fallback спрайт
        const geometry = new THREE.PlaneGeometry(40, 60);
        const material = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            transparent: true,
            side: THREE.DoubleSide
        });
        this.spriteMesh = new THREE.Mesh(geometry, material);
        this.mesh.add(this.spriteMesh);
    }

    private animatePulse(): void {
        const animate = () => {
            const time = Date.now() * 0.003;
            const scale = 1 + Math.sin(time) * 0.1;
            this.mesh.scale.set(scale, scale, 1);
            requestAnimationFrame(animate);
        };
        animate();
    }

    /**
     * Поворачивает персонажа в направлении точки выстрела
     * @param targetPosition - точка, в которую стреляет игрок
     */
    public lookAt(targetPosition: THREE.Vector2): void {
        // Вычисляем направление от персонажа к точке выстрела
        const direction = new THREE.Vector2()
            .subVectors(targetPosition, this.position)
            .normalize();
        
        // Вычисляем угол в радианах
        // Math.atan2(y, x) возвращает угол от -PI до PI, где 0 - это направление вправо
        // В изображении персонаж смотрит вверх (по оси Y), что соответствует углу PI/2
        // Поэтому вычитаем PI/2 чтобы учесть, что персонаж изначально смотрит вверх
        const angle = Math.atan2(direction.y, direction.x) - Math.PI / 2;
        
        // Применяем поворот
        this.mesh.rotation.z = angle;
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

