import * as THREE from 'three';

export class Player {
    private mesh: THREE.Mesh;
    private position: THREE.Vector2;

    constructor() {
        this.position = new THREE.Vector2(0, 0);
        
        // Создаём визуальное представление игрока
        const geometry = new THREE.CircleGeometry(15, 16);
        const material = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            side: THREE.FrontSide
        });
        
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.position.set(this.position.x, this.position.y, 0);

        // Добавляем внутренний круг для эффекта
        const innerGeometry = new THREE.CircleGeometry(8, 16);
        const innerMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            side: THREE.FrontSide
        });
        const innerCircle = new THREE.Mesh(innerGeometry, innerMaterial);
        this.mesh.add(innerCircle);

        // Пульсация
        this.animatePulse();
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

    public getMesh(): THREE.Mesh {
        return this.mesh;
    }

    public getPosition(): THREE.Vector2 {
        return this.position;
    }

    public dispose(): void {
        this.mesh.geometry.dispose();
        if (this.mesh.material instanceof THREE.Material) {
            this.mesh.material.dispose();
        }
    }
}

