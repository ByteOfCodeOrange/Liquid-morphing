const canvas = document.getElementById('canvas');
        const ctx = canvas.getContext('2d');
        const hint = document.getElementById('hint');
        
        // Set canvas to full viewport
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        // Configuration from provided data
        const config = {
            blobCount: 6,
            blobSizeMin: 60,
            blobSizeMax: 180,
            morphSpeed: 0.02,
            movementSpeed: 0.5,
            colors: ['#ff006e', '#00f5ff', '#8338ec', '#ff6d00', '#06ffa5', '#ffbe0b'],
            glowIntensity: 20,
            blurAmount: 15,
            metaballThreshold: 1.0,
            mouseInfluence: 150,
            clickSpawnSize: 100,
            attractionStrength: 0.3,
            waveFrequency: 0.01,
            waveAmplitude: 30,
            rotationSpeed: 0.005,
            noiseScale: 0.003
        };

        // Mouse position
        const mouse = {
            x: canvas.width / 2,
            y: canvas.height / 2
        };

        let time = 0;
        let hasInteracted = false;

        // Simple noise function (Perlin-like)
        function noise(x, y) {
            const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
            return n - Math.floor(n);
        }

        function smoothNoise(x, y) {
            const corners = (noise(x-1, y-1) + noise(x+1, y-1) + noise(x-1, y+1) + noise(x+1, y+1)) / 16;
            const sides = (noise(x-1, y) + noise(x+1, y) + noise(x, y-1) + noise(x, y+1)) / 8;
            const center = noise(x, y) / 4;
            return corners + sides + center;
        }

        // Convert hex to RGB
        function hexToRgb(hex) {
            const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
            return result ? {
                r: parseInt(result[1], 16),
                g: parseInt(result[2], 16),
                b: parseInt(result[3], 16)
            } : null;
        }

        // HSL color shift
        function shiftHue(color, time) {
            const rgb = hexToRgb(color);
            const hue = (time * 20) % 360;
            const adjustment = Math.sin(hue * Math.PI / 180) * 30;
            return {
                r: Math.max(0, Math.min(255, rgb.r + adjustment)),
                g: Math.max(0, Math.min(255, rgb.g + adjustment)),
                b: Math.max(0, Math.min(255, rgb.b + adjustment))
            };
        }

        // Blob class
        class Blob {
            constructor(x, y, size, colorIndex, isTemporary = false) {
                this.x = x || Math.random() * canvas.width;
                this.y = y || Math.random() * canvas.height;
                this.baseSize = size || (Math.random() * (config.blobSizeMax - config.blobSizeMin) + config.blobSizeMin);
                this.size = this.baseSize;
                this.colorIndex = colorIndex !== undefined ? colorIndex : Math.floor(Math.random() * config.colors.length);
                this.angle = Math.random() * Math.PI * 2;
                this.morphPhase = Math.random() * Math.PI * 2;
                this.rotationAngle = Math.random() * Math.PI * 2;
                this.noiseOffsetX = Math.random() * 1000;
                this.noiseOffsetY = Math.random() * 1000;
                this.vx = (Math.random() - 0.5) * config.movementSpeed;
                this.vy = (Math.random() - 0.5) * config.movementSpeed;
                this.isTemporary = isTemporary;
                this.lifetime = 1.0;
            }

            update() {
                // Wave-like movement
                const noiseX = smoothNoise(
                    (this.x + this.noiseOffsetX) * config.noiseScale,
                    (this.y + this.noiseOffsetY) * config.noiseScale
                );
                const noiseY = smoothNoise(
                    (this.x + this.noiseOffsetX + 100) * config.noiseScale,
                    (this.y + this.noiseOffsetY + 100) * config.noiseScale
                );

                this.vx += (noiseX - 0.5) * 0.2;
                this.vy += (noiseY - 0.5) * 0.2;

                // Mouse interaction - attraction
                const dx = mouse.x - this.x;
                const dy = mouse.y - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < config.mouseInfluence && distance > 0) {
                    const force = (config.mouseInfluence - distance) / config.mouseInfluence * config.attractionStrength;
                    this.vx += (dx / distance) * force;
                    this.vy += (dy / distance) * force;
                }

                // Apply velocity with damping
                this.x += this.vx;
                this.y += this.vy;
                this.vx *= 0.95;
                this.vy *= 0.95;

                // Keep within bounds with soft wrapping
                const margin = this.size;
                if (this.x < -margin) this.x = canvas.width + margin;
                if (this.x > canvas.width + margin) this.x = -margin;
                if (this.y < -margin) this.y = canvas.height + margin;
                if (this.y > canvas.height + margin) this.y = -margin;

                // Update morphing
                this.morphPhase += config.morphSpeed;
                this.rotationAngle += config.rotationSpeed;
                
                // Pulsing size
                const pulse = Math.sin(this.morphPhase) * 0.2 + 1;
                this.size = this.baseSize * pulse;

                // Fade out temporary blobs
                if (this.isTemporary) {
                    this.lifetime -= 0.01;
                }
            }

            draw() {
                const numPoints = 8;
                const color = shiftHue(config.colors[this.colorIndex], time + this.colorIndex * 0.5);
                
                ctx.save();
                ctx.translate(this.x, this.y);
                ctx.rotate(this.rotationAngle);
                
                // Create morphing blob shape
                ctx.beginPath();
                for (let i = 0; i <= numPoints; i++) {
                    const angle = (i / numPoints) * Math.PI * 2;
                    const waveOffset = Math.sin(this.morphPhase + i) * config.waveAmplitude;
                    const radius = this.size + waveOffset;
                    const x = Math.cos(angle) * radius;
                    const y = Math.sin(angle) * radius;
                    
                    if (i === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                }
                ctx.closePath();

                // Gradient fill
                const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size);
                const alpha = this.isTemporary ? this.lifetime : 1;
                gradient.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${0.9 * alpha})`);
                gradient.addColorStop(0.5, `rgba(${color.r}, ${color.g}, ${color.b}, ${0.6 * alpha})`);
                gradient.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, ${0.2 * alpha})`);
                
                ctx.fillStyle = gradient;
                ctx.shadowBlur = config.glowIntensity;
                ctx.shadowColor = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.8 * alpha})`;
                ctx.fill();
                
                // Glossy highlight
                const highlightGradient = ctx.createRadialGradient(
                    -this.size * 0.3, -this.size * 0.3, 0,
                    -this.size * 0.3, -this.size * 0.3, this.size * 0.6
                );
                highlightGradient.addColorStop(0, `rgba(255, 255, 255, ${0.4 * alpha})`);
                highlightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                
                ctx.fillStyle = highlightGradient;
                ctx.shadowBlur = 0;
                ctx.beginPath();
                ctx.arc(-this.size * 0.3, -this.size * 0.3, this.size * 0.6, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.restore();
            }
        }

        // Blobs array
        let blobs = [];

        // Initialize blobs
        function init() {
            blobs = [];
            for (let i = 0; i < config.blobCount; i++) {
                blobs.push(new Blob(null, null, null, i % config.colors.length));
            }
        }

        // Draw animated gradient background
        function drawBackground() {
            const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
            const hueShift = Math.sin(time * 0.1) * 20;
            gradient.addColorStop(0, `hsl(${280 + hueShift}, 100%, 10%)`);
            gradient.addColorStop(1, '#000000');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // Metaball effect rendering
        function drawMetaballs() {
            const imageData = ctx.createImageData(canvas.width, canvas.height);
            const data = imageData.data;
            const stepSize = 4; // Sample every 4 pixels for performance

            for (let x = 0; x < canvas.width; x += stepSize) {
                for (let y = 0; y < canvas.height; y += stepSize) {
                    let sum = 0;
                    let colorR = 0, colorG = 0, colorB = 0;

                    blobs.forEach(blob => {
                        const dx = x - blob.x;
                        const dy = y - blob.y;
                        const distance = Math.sqrt(dx * dx + dy * dy);
                        const influence = blob.size * blob.size / (distance * distance + 1);
                        sum += influence;

                        if (influence > 0.1) {
                            const color = shiftHue(config.colors[blob.colorIndex], time + blob.colorIndex * 0.5);
                            const alpha = blob.isTemporary ? blob.lifetime : 1;
                            colorR += color.r * influence * alpha;
                            colorG += color.g * influence * alpha;
                            colorB += color.b * influence * alpha;
                        }
                    });

                    if (sum > config.metaballThreshold) {
                        const normalizer = sum;
                        colorR = Math.min(255, colorR / normalizer);
                        colorG = Math.min(255, colorG / normalizer);
                        colorB = Math.min(255, colorB / normalizer);

                        for (let dx = 0; dx < stepSize; dx++) {
                            for (let dy = 0; dy < stepSize; dy++) {
                                const px = x + dx;
                                const py = y + dy;
                                if (px < canvas.width && py < canvas.height) {
                                    const index = (py * canvas.width + px) * 4;
                                    data[index] = colorR;
                                    data[index + 1] = colorG;
                                    data[index + 2] = colorB;
                                    data[index + 3] = 255;
                                }
                            }
                        }
                    }
                }
            }

            ctx.putImageData(imageData, 0, 0);
        }

        // Track mouse movement
        window.addEventListener('mousemove', (e) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        });

        // Click to spawn blobs
        window.addEventListener('click', (e) => {
            if (!hasInteracted) {
                hint.classList.add('hidden');
                hasInteracted = true;
            }
            
            const newBlob = new Blob(
                e.clientX,
                e.clientY,
                config.clickSpawnSize,
                Math.floor(Math.random() * config.colors.length),
                true
            );
            blobs.push(newBlob);
        });

        // Handle window resize
        window.addEventListener('resize', () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            init();
        });

        // Animation loop
        function animate() {
            time += 0.01;

            // Draw background
            drawBackground();

            // Update and draw blobs
            blobs = blobs.filter(blob => !blob.isTemporary || blob.lifetime > 0);
            blobs.forEach(blob => {
                blob.update();
                blob.draw();
            });

            // Apply blur effect
            ctx.filter = `blur(${config.blurAmount}px)`;
            ctx.drawImage(canvas, 0, 0);
            ctx.filter = 'none';

            requestAnimationFrame(animate);
        }

        // Start animation
        init();
        animate();