export class AudioManager {
    private audioContext: AudioContext | null = null;
    private oscillator: OscillatorNode | null = null;
    private gainNode: GainNode | null = null;
    private analyser: AnalyserNode | null = null;
    private beatInterval: number = 0;
    private lastBeatTime: number = 0;
    private beatCallback?: () => void;
    private isPlaying: boolean = false;
    private animationFrameId: number | null = null;

    // Дабстеп параметры
    private bpm: number = 140;
    private beatWindow: number = 200; // мс

    constructor() {
        this.beatInterval = 60000 / this.bpm / 4; // 16-е ноты
    }

    public start(): void {
        if (this.isPlaying) return;

        try {
            this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            
            this.gainNode = this.audioContext.createGain();
            this.gainNode.gain.value = 0.3;

            this.createDubstepSynth();
            this.startBeatDetection();

            this.isPlaying = true;
        } catch (error) {
            console.warn('Аудио контекст недоступен, используем только визуальную симуляцию битов');
            this.startVisualBeatSimulation();
        }
    }

    private createDubstepSynth(): void {
        if (!this.audioContext || !this.gainNode) return;

        // Создаём дабстеп басовую линию
        const playBeat = () => {
            const oscillator = this.audioContext!.createOscillator();
            const gainNode = this.audioContext!.createGain();
            
            // Дабстеп-стиль с изменением частоты
            oscillator.type = 'sawtooth';
            oscillator.frequency.setValueAtTime(60, this.audioContext!.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(30, this.audioContext!.currentTime + 0.1);
            
            gainNode.gain.setValueAtTime(0.3, this.audioContext!.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext!.currentTime + 0.3);
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext!.destination);
            
            oscillator.start(this.audioContext!.currentTime);
            oscillator.stop(this.audioContext!.currentTime + 0.3);

            // Пульсирующий бит
            setTimeout(() => {
                const osc2 = this.audioContext!.createOscillator();
                const gain2 = this.audioContext!.createGain();
                
                osc2.type = 'square';
                osc2.frequency.value = 200;
                gain2.gain.setValueAtTime(0.2, this.audioContext!.currentTime);
                gain2.gain.exponentialRampToValueAtTime(0.01, this.audioContext!.currentTime + 0.1);
                
                osc2.connect(gain2);
                gain2.connect(this.audioContext!.destination);
                
                osc2.start(this.audioContext!.currentTime);
                osc2.stop(this.audioContext!.currentTime + 0.1);
            }, 50);
        };

        // Основной цикл битов
        const playBeatLoop = () => {
            if (!this.isPlaying) return;
            
            const beatPattern = [
                true, false, false, false,  // Удар
                true, false, false, false,  // Удар
                true, false, true, false,   // Двойной удар
                true, false, false, false   // Удар
            ];
            
            let beatIndex = 0;
            const playNextBeat = () => {
                if (!this.isPlaying) return;
                
                if (beatPattern[beatIndex]) {
                    playBeat();
                    this.lastBeatTime = Date.now();
                    if (this.beatCallback) {
                        this.beatCallback();
                    }
                }
                
                beatIndex = (beatIndex + 1) % beatPattern.length;
                setTimeout(playNextBeat, this.beatInterval);
            };
            
            playNextBeat();
        };

        // Запускаем после короткой задержки
        setTimeout(playBeatLoop, 500);
    }

    private startVisualBeatSimulation(): void {
        const playBeatLoop = () => {
            if (!this.isPlaying) return;
            
            this.lastBeatTime = Date.now();
            if (this.beatCallback) {
                this.beatCallback();
            }
            
            setTimeout(playBeatLoop, this.beatInterval);
        };
        
        playBeatLoop();
    }

    private startBeatDetection(): void {
        // Визуальное обнаружение битов уже обрабатывается в createDubstepSynth
        // Этот метод можно использовать для более сложной обработки аудио
    }

    public onBeat(callback: () => void): void {
        this.beatCallback = callback;
    }

    public isOnBeat(): boolean {
        const timeSinceLastBeat = Date.now() - this.lastBeatTime;
        return timeSinceLastBeat < this.beatWindow;
    }

    public stop(): void {
        this.isPlaying = false;
        
        if (this.oscillator) {
            this.oscillator.stop();
            this.oscillator = null;
        }
        
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
        }
        
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
        }
    }

    public getBPM(): number {
        return this.bpm;
    }
}

