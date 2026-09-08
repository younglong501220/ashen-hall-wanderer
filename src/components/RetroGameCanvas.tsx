import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameState, Platform, Hazard, KeyItem, ExitDoor, Projectile, Rect } from '../types';
import { sfx } from '../audio';

interface RetroGameCanvasProps {
  crtFilter: boolean;
  soundEnabled: boolean;
  onStateChange?: (state: { score: number; lives: number; room: number; hasKey: boolean; gameState: GameState }) => void;
  onGameOver?: (score: number) => void;
  onVictory?: (score: number) => void;
}

export interface CanvasHandle {
  pressKey: (code: string) => void;
  releaseKey: (code: string) => void;
  throwWeapon: () => void;
  restart: () => void;
  togglePause: () => void;
}

function checkRect(r1: Rect, r2: Rect): boolean {
  return (
    r1.x < r2.x + r2.w &&
    r1.x + r1.w > r2.x &&
    r1.y < r2.y + r2.h &&
    r1.y + r1.h > r2.y
  );
}

class WeaponEntity {
  x: number;
  y: number;
  w: number = 10;
  h: number = 4;
  dir: number;
  vx: number;
  dist: number = 0;
  maxDist: number = 175;
  returning: boolean = false;
  angle: number = 0;

  constructor(x: number, y: number, dir: number) {
    this.x = x;
    this.y = y;
    this.dir = dir;
    this.vx = dir * 4.6;
  }

  update() {
    this.x += this.vx;
    this.dist += Math.abs(this.vx);
    this.angle += 0.42;

    if (!this.returning && this.dist >= this.maxDist) {
      this.returning = true;
      this.vx = -this.vx;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
    ctx.rotate(this.angle);
    // Silver steel blade
    ctx.fillStyle = '#e4f6ff';
    ctx.fillRect(-6, -2, 12, 4);
    // Bronze hilt / core
    ctx.fillStyle = '#b34d00';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
}

class BatEntity {
  baseX: number;
  x: number;
  y: number;
  w: number = 16;
  h: number = 10;
  range: number;
  timer: number;

  constructor(x: number, y: number, range: number) {
    this.baseX = x;
    this.x = x;
    this.y = y;
    this.range = range;
    this.timer = Math.random() * Math.PI * 2;
  }

  update() {
    this.timer += 0.05;
    this.x = this.baseX + Math.sin(this.timer) * this.range;
    this.y += Math.cos(this.timer * 2) * 0.8;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#9e46a6';
    const wingY = Math.sin(this.timer * 8) > 0 ? -3 : 3;
    ctx.fillRect(this.x + 5, this.y + 2, 6, 6); // body
    ctx.fillRect(this.x, this.y + 2 + wingY, 5, 3); // left wing
    ctx.fillRect(this.x + 11, this.y + 2 + wingY, 5, 3); // right wing
    ctx.fillStyle = '#ff2020'; // glowing red eyes
    ctx.fillRect(this.x + 6, this.y + 3, 1, 1);
    ctx.fillRect(this.x + 9, this.y + 3, 1, 1);
  }
}

class VoltaBossEntity {
  x: number;
  y: number;
  w: number = 22;
  h: number = 36;
  hp: number = 3;
  timer: number = 0;
  shootCooldown: number = 100;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  update(conan: { x: number; y: number; w: number; h: number }, onShoot: (p: Projectile) => void) {
    this.timer += 0.04;
    this.y = 70 + Math.sin(this.timer) * 35;
    this.shootCooldown--;
    if (this.shootCooldown <= 0) {
      this.shoot(conan, onShoot);
      this.shootCooldown = 110;
    }
  }

  shoot(conan: { x: number; y: number; w: number; h: number }, onShoot: (p: Projectile) => void) {
    const dx = conan.x + conan.w / 2 - (this.x + this.w / 2);
    const dy = conan.y + conan.h / 2 - (this.y + this.h / 2);
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    const spd = 2.4;
    onShoot({
      x: this.x + 4,
      y: this.y + 16,
      vx: (dx / dist) * spd,
      vy: (dy / dist) * spd,
      radius: 5,
    });
    sfx.fireball();
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    // Wizard robe
    ctx.fillStyle = '#4c1e69';
    ctx.fillRect(2, 8, 18, 28);
    // Wizard cowl / hood
    ctx.fillStyle = '#6e2b96';
    ctx.fillRect(4, 2, 14, 12);
    // Glowing cyan eyes in darkness
    ctx.fillStyle = '#00ffff';
    ctx.fillRect(7, 8, 3, 2);
    ctx.fillRect(13, 8, 3, 2);
    // Golden wizard staff
    ctx.fillStyle = '#ffd700';
    ctx.fillRect(20, 0, 2, 34);
    // Staff mana orb
    ctx.fillStyle = '#00ffcc';
    ctx.fillRect(19, -3, 4, 4);
    ctx.restore();
  }
}

export const RetroGameCanvas = React.forwardRef<CanvasHandle, RetroGameCanvasProps>(
  ({ crtFilter, soundEnabled, onStateChange, onGameOver, onVictory }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [statusText, setStatusText] = useState<string>('READY');

    // Engine references that survive frames
    const engineRef = useRef({
      W: 480,
      H: 300,
      gameState: 'PLAYING' as GameState,
      currentRoom: 1,
      score: 0,
      lives: 3,
      keys: {} as Record<string, boolean>,
      platforms: [] as Platform[],
      hazards: [] as Hazard[],
      bats: [] as BatEntity[],
      weapons: [] as WeaponEntity[],
      enemyProjectiles: [] as Projectile[],
      keyItem: null as KeyItem | null,
      exitDoor: null as ExitDoor | null,
      volta: null as VoltaBossEntity | null,
      conan: {
        x: 40,
        y: 200,
        w: 18,
        h: 30,
        vx: 0,
        vy: 0,
        speed: 2.2,
        jumpPower: -7.0,
        grounded: false,
        dir: 1, // 1: right, -1: left
        hasKey: false,
        animTimer: 0,
        reset(x: number, y: number) {
          this.x = x;
          this.y = y;
          this.vx = 0;
          this.vy = 0;
          this.grounded = false;
          this.dir = 1;
        },
      },
    });

    sfx.enabled = soundEnabled;

    const onStateChangeRef = useRef(onStateChange);
    const onGameOverRef = useRef(onGameOver);
    const onVictoryRef = useRef(onVictory);

    useEffect(() => {
      onStateChangeRef.current = onStateChange;
    }, [onStateChange]);

    useEffect(() => {
      onGameOverRef.current = onGameOver;
    }, [onGameOver]);

    useEffect(() => {
      onVictoryRef.current = onVictory;
    }, [onVictory]);

    const notifyState = useCallback(() => {
      const e = engineRef.current;
      onStateChangeRef.current?.({
        score: e.score,
        lives: e.lives,
        room: e.currentRoom,
        hasKey: e.conan.hasKey,
        gameState: e.gameState,
      });
    }, []);

    const loadRoom = useCallback((roomNum: number) => {
      const e = engineRef.current;
      e.currentRoom = roomNum;
      e.platforms = [];
      e.hazards = [];
      e.bats = [];
      e.enemyProjectiles = [];
      e.weapons = [];
      e.volta = null;

      // Outer boundary walls and ceiling
      e.platforms.push({ x: 0, y: 0, w: 10, h: e.H });
      e.platforms.push({ x: e.W - 10, y: 0, w: 10, h: e.H });
      e.platforms.push({ x: 0, y: 0, w: e.W, h: 14 });

      if (roomNum === 1) {
        // Room 1: Dungeon of Bats and Pit Spikes
        e.platforms.push({ x: 0, y: 260, w: 160, h: 40 });
        e.platforms.push({ x: 230, y: 260, w: 250, h: 40 });

        // Spikes in middle pit
        e.hazards.push({ x: 160, y: 285, w: 70, h: 15 });

        // Floating platforms
        e.platforms.push({ x: 70, y: 200, w: 70, h: 12 });
        e.platforms.push({ x: 190, y: 170, w: 80, h: 12 });
        e.platforms.push({ x: 310, y: 140, w: 90, h: 12 });
        e.platforms.push({ x: 140, y: 105, w: 80, h: 12 });

        // Patrol bats
        e.bats.push(new BatEntity(200, 75, 45));
        e.bats.push(new BatEntity(320, 175, 50));

        // Golden Key
        e.keyItem = { x: 165, y: 80, w: 12, h: 12, collected: false };

        // Exit Gate
        e.exitDoor = { x: 430, y: 215, w: 20, h: 45, locked: true };

        e.conan.reset(30, 220);
        e.conan.hasKey = false;
      } else if (roomNum === 2) {
        // Room 2: Volta's Inner Sanctum
        e.platforms.push({ x: 0, y: 260, w: e.W, h: 40 });

        // Raised battle platforms
        e.platforms.push({ x: 60, y: 195, w: 75, h: 12 });
        e.platforms.push({ x: e.W - 135, y: 195, w: 75, h: 12 });
        e.platforms.push({ x: 190, y: 145, w: 100, h: 12 });

        // Spike hazards
        e.hazards.push({ x: 140, y: 252, w: 40, h: 8 });
        e.hazards.push({ x: 300, y: 252, w: 40, h: 8 });

        // Boss Volta
        e.volta = new VoltaBossEntity(380, 70);
        e.conan.reset(30, 220);
      }
      notifyState();
    }, [notifyState]);

    const killConan = useCallback(() => {
      const e = engineRef.current;
      sfx.death();
      e.lives--;
      if (e.lives <= 0) {
        e.gameState = 'GAMEOVER';
        onGameOverRef.current?.(e.score);
      } else {
        loadRoom(e.currentRoom);
      }
      notifyState();
    }, [loadRoom, notifyState]);

    const throwConanWeapon = useCallback(() => {
      const e = engineRef.current;
      if (e.gameState !== 'PLAYING') return;
      if (e.weapons.length < 2) {
        const posX = e.conan.x + (e.conan.dir > 0 ? e.conan.w : 0);
        const posY = e.conan.y + 12;
        e.weapons.push(new WeaponEntity(posX, posY, e.conan.dir));
        sfx.throw();
      }
    }, []);

    const resetGame = useCallback(() => {
      const e = engineRef.current;
      e.score = 0;
      e.lives = 3;
      e.gameState = 'PLAYING';
      loadRoom(1);
      notifyState();
    }, [loadRoom, notifyState]);

    const togglePause = useCallback(() => {
      const e = engineRef.current;
      if (e.gameState === 'PLAYING') {
        e.gameState = 'PAUSED';
      } else if (e.gameState === 'PAUSED') {
        e.gameState = 'PLAYING';
      }
      notifyState();
    }, [notifyState]);

    // Expose methods to parent via ref
    React.useImperativeHandle(ref, () => ({
      pressKey: (code: string) => {
        sfx.init();
        engineRef.current.keys[code] = true;
      },
      releaseKey: (code: string) => {
        engineRef.current.keys[code] = false;
      },
      throwWeapon: () => {
        throwConanWeapon();
      },
      restart: () => {
        resetGame();
      },
      togglePause: () => {
        togglePause();
      },
    }), [throwConanWeapon, resetGame, togglePause]);

    // Setup keyboard events
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        sfx.init();
        engineRef.current.keys[e.code] = true;

        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }

        if ((e.code === 'KeyJ' || e.code === 'KeyX') && engineRef.current.gameState === 'PLAYING') {
          throwConanWeapon();
        }

        if (e.code === 'KeyP' && (engineRef.current.gameState === 'PLAYING' || engineRef.current.gameState === 'PAUSED')) {
          togglePause();
        }

        if (e.code === 'KeyR' && (engineRef.current.gameState === 'GAMEOVER' || engineRef.current.gameState === 'VICTORY')) {
          resetGame();
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        engineRef.current.keys[e.code] = false;
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);

      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
      };
    }, [throwConanWeapon, resetGame, togglePause]);

    // Game loop
    useEffect(() => {
      loadRoom(1);
      let animationId: number;

      const loop = () => {
        const e = engineRef.current;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // UPDATE
        if (e.gameState === 'PLAYING') {
          // Horizontal movement
          if (e.keys['KeyA'] || e.keys['ArrowLeft']) {
            e.conan.vx = -e.conan.speed;
            e.conan.dir = -1;
          } else if (e.keys['KeyD'] || e.keys['ArrowRight']) {
            e.conan.vx = e.conan.speed;
            e.conan.dir = 1;
          } else {
            e.conan.vx = 0;
          }

          // Jump
          if ((e.keys['KeyW'] || e.keys['ArrowUp'] || e.keys['Space']) && e.conan.grounded) {
            e.conan.vy = e.conan.jumpPower;
            e.conan.grounded = false;
            sfx.jump();
          }

          // Gravity
          e.conan.vy += 0.32;
          if (e.conan.vy > 8) e.conan.vy = 8;

          // X collision
          e.conan.x += e.conan.vx;
          for (const p of e.platforms) {
            if (checkRect(e.conan, p)) {
              if (e.conan.vx > 0) e.conan.x = p.x - e.conan.w;
              if (e.conan.vx < 0) e.conan.x = p.x + p.w;
            }
          }

          // Y collision
          e.conan.y += e.conan.vy;
          e.conan.grounded = false;
          for (const p of e.platforms) {
            if (checkRect(e.conan, p)) {
              if (e.conan.vy > 0) {
                e.conan.y = p.y - e.conan.h;
                e.conan.vy = 0;
                e.conan.grounded = true;
              } else if (e.conan.vy < 0) {
                e.conan.y = p.y + p.h;
                e.conan.vy = 0;
              }
            }
          }

          // Boundary bounds
          if (e.conan.x < 0) e.conan.x = 0;
          if (e.conan.x + e.conan.w > e.W) e.conan.x = e.W - e.conan.w;
          if (e.conan.y > e.H) {
            killConan();
          }

          if (e.conan.vx !== 0 && e.conan.grounded) {
            e.conan.animTimer += 0.15;
          }

          // Weapons
          for (let i = e.weapons.length - 1; i >= 0; i--) {
            const w = e.weapons[i];
            w.update();

            // Return to Conan's hands
            if (w.returning && checkRect(w, e.conan)) {
              e.weapons.splice(i, 1);
              continue;
            }

            // Wall bounce
            if (w.x < 10 || w.x > e.W - 10) {
              if (!w.returning) {
                w.returning = true;
                w.vx = -w.vx;
              } else {
                e.weapons.splice(i, 1);
                continue;
              }
            }

            // Hit Bat
            for (let bIdx = e.bats.length - 1; bIdx >= 0; bIdx--) {
              if (checkRect(w, e.bats[bIdx])) {
                sfx.hit();
                e.bats.splice(bIdx, 1);
                e.score += 200;
                e.weapons.splice(i, 1);
                notifyState();
                break;
              }
            }

            // Hit Volta Boss
            if (e.volta && checkRect(w, e.volta)) {
              sfx.bossHit();
              e.volta.hp--;
              e.score += 500;
              e.weapons.splice(i, 1);
              notifyState();
              if (e.volta.hp <= 0) {
                sfx.win();
                e.gameState = 'VICTORY';
                onVictoryRef.current?.(e.score);
                notifyState();
              }
            }
          }

          // Bat movement and hazard check
          for (const b of e.bats) {
            b.update();
            if (checkRect(e.conan, b)) {
              killConan();
              break;
            }
          }

          // Floor hazards / spikes
          for (const h of e.hazards) {
            if (checkRect(e.conan, h)) {
              killConan();
              break;
            }
          }

          // Room 1: Key pickup
          if (e.currentRoom === 1 && e.keyItem && !e.keyItem.collected) {
            if (checkRect(e.conan, e.keyItem)) {
              e.keyItem.collected = true;
              e.conan.hasKey = true;
              if (e.exitDoor) e.exitDoor.locked = false;
              e.score += 300;
              sfx.keyPickup();
              notifyState();
            }
          }

          // Room 1: Exit to Room 2
          if (e.currentRoom === 1 && e.exitDoor && !e.exitDoor.locked) {
            if (checkRect(e.conan, e.exitDoor)) {
              sfx.keyPickup();
              loadRoom(2);
            }
          }

          // Room 2: Volta Boss update
          if (e.currentRoom === 2 && e.volta) {
            e.volta.update(e.conan, (p) => {
              e.enemyProjectiles.push(p);
            });

            // Conan touches Volta body
            if (checkRect(e.conan, e.volta)) {
              killConan();
            }

            // Enemy projectiles
            for (let i = e.enemyProjectiles.length - 1; i >= 0; i--) {
              const ep = e.enemyProjectiles[i];
              ep.x += ep.vx;
              ep.y += ep.vy;

              const pRect = {
                x: ep.x - ep.radius,
                y: ep.y - ep.radius,
                w: ep.radius * 2,
                h: ep.radius * 2,
              };

              if (checkRect(e.conan, pRect)) {
                e.enemyProjectiles.splice(i, 1);
                killConan();
                break;
              }

              if (ep.x < 0 || ep.x > e.W || ep.y < 0 || ep.y > e.H) {
                e.enemyProjectiles.splice(i, 1);
              }
            }
          }
        }

        // DRAW
        ctx.fillStyle = '#100b14';
        ctx.fillRect(0, 0, e.W, e.H);

        // Brick platforms
        for (const p of e.platforms) {
          // Brick base
          ctx.fillStyle = '#422e20';
          ctx.fillRect(p.x, p.y, p.w, p.h);
          // Highlight edge
          ctx.fillStyle = '#7a5839';
          ctx.fillRect(p.x, p.y, p.w, 3);
          // Brick seams
          ctx.fillStyle = '#22150c';
          for (let bx = p.x; bx < p.x + p.w; bx += 18) {
            ctx.fillRect(bx, p.y + 3, 2, p.h - 3);
          }
        }

        // Spikes
        for (const h of e.hazards) {
          ctx.fillStyle = '#a12c25';
          for (let sx = h.x; sx < h.x + h.w; sx += 8) {
            ctx.beginPath();
            ctx.moveTo(sx, h.y + h.h);
            ctx.lineTo(sx + 4, h.y);
            ctx.lineTo(sx + 8, h.y + h.h);
            ctx.fill();
          }
        }

        // Room 1 Gate & Key
        if (e.currentRoom === 1) {
          if (e.keyItem && !e.keyItem.collected) {
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(e.keyItem.x + 2, e.keyItem.y, 8, 4);
            ctx.fillRect(e.keyItem.x + 4, e.keyItem.y + 4, 4, 8);
            ctx.fillRect(e.keyItem.x + 6, e.keyItem.y + 8, 4, 2);
          }
          if (e.exitDoor) {
            ctx.fillStyle = e.exitDoor.locked ? '#572212' : '#23734a';
            ctx.fillRect(e.exitDoor.x, e.exitDoor.y, e.exitDoor.w, e.exitDoor.h);
            ctx.strokeStyle = '#e27b38';
            ctx.strokeRect(e.exitDoor.x, e.exitDoor.y, e.exitDoor.w, e.exitDoor.h);
            if (e.exitDoor.locked) {
              ctx.fillStyle = '#ffd700';
              ctx.fillRect(e.exitDoor.x + 8, e.exitDoor.y + 20, 4, 6);
            }
          }
        }

        // Bats
        for (const b of e.bats) b.draw(ctx);

        // Volta Boss
        if (e.currentRoom === 2 && e.volta) {
          e.volta.draw(ctx);

          // Boss HP Bar
          ctx.fillStyle = '#fff';
          ctx.font = '10px "Courier New", monospace';
          ctx.fillText(`VOLTA HP: ${e.volta.hp}`, e.volta.x - 10, e.volta.y - 8);

          // Boss fireballs
          for (const ep of e.enemyProjectiles) {
            ctx.fillStyle = '#00ffff';
            ctx.beginPath();
            ctx.arc(ep.x, ep.y, ep.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ep.x, ep.y, ep.radius / 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Weapons
        for (const w of e.weapons) w.draw(ctx);

        // Conan the Barbarian (8-bit sprite)
        ctx.save();
        ctx.translate(Math.round(e.conan.x), Math.round(e.conan.y));

        // Head and bandana
        ctx.fillStyle = '#c88a58';
        ctx.fillRect(4, 2, 10, 8);
        ctx.fillStyle = '#3d2414';
        ctx.fillRect(3, 0, 12, 4); // Hair
        ctx.fillStyle = '#a62b2b';
        ctx.fillRect(3, 4, 12, 2); // Red headband

        // Face and eye
        ctx.fillStyle = '#000';
        if (e.conan.dir === 1) ctx.fillRect(11, 5, 2, 2);
        else ctx.fillRect(5, 5, 2, 2);

        // Muscular chest
        ctx.fillStyle = '#c88a58';
        ctx.fillRect(3, 10, 12, 10);
        ctx.fillStyle = '#9e673a';
        ctx.fillRect(7, 12, 4, 6); // Abdominal shadows

        // Belt & barbarian kilt
        ctx.fillStyle = '#3d2414';
        ctx.fillRect(3, 20, 12, 3);
        ctx.fillStyle = '#843c16';
        ctx.fillRect(4, 23, 10, 3);

        // Legs with run cycle
        const step = Math.sin(e.conan.animTimer) * 3;
        ctx.fillStyle = '#c88a58';
        ctx.fillRect(4, 26, 3, 3 + (e.conan.grounded ? step : 0));
        ctx.fillRect(11, 26, 3, 3 - (e.conan.grounded ? step : 0));
        // Leather boots
        ctx.fillStyle = '#3d2414';
        ctx.fillRect(3, 28, 4, 2);
        ctx.fillRect(11, 28, 4, 2);

        ctx.restore();

        // Top Retro HUD bar
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, e.W, 22);
        ctx.fillStyle = '#e27b38';
        ctx.font = 'bold 12px "Courier New", monospace';
        ctx.fillText('CONAN', 14, 15);

        ctx.fillStyle = '#fff';
        ctx.fillText(`SCORE:${e.score.toString().padStart(5, '0')}`, 95, 15);
        ctx.fillText(`LIVES:${e.lives}`, 225, 15);
        ctx.fillText(`ROOM:${e.currentRoom}/2`, 310, 15);
        if (e.currentRoom === 1) {
          ctx.fillStyle = e.conan.hasKey ? '#3bf268' : '#888';
          ctx.fillText(`KEY:${e.conan.hasKey ? 'YES' : 'NO'}`, 400, 15);
        }

        // Pause overlay
        if (e.gameState === 'PAUSED') {
          ctx.fillStyle = 'rgba(0,0,0,0.7)';
          ctx.fillRect(0, 0, e.W, e.H);
          ctx.fillStyle = '#ffbe53';
          ctx.font = 'bold 22px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('GAME PAUSED', e.W / 2, e.H / 2 - 5);
          ctx.font = '13px "Courier New", monospace';
          ctx.fillStyle = '#d1b88a';
          ctx.fillText('Press [P] or tap Pause to resume', e.W / 2, e.H / 2 + 20);
          ctx.textAlign = 'left';
        }

        // Game Over overlay
        if (e.gameState === 'GAMEOVER') {
          ctx.fillStyle = 'rgba(0,0,0,0.86)';
          ctx.fillRect(0, 0, e.W, e.H);
          ctx.fillStyle = '#ff2b2b';
          ctx.font = 'bold 22px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('CONAN HAS FALLEN!', e.W / 2, e.H / 2 - 10);
          ctx.font = '13px "Courier New", monospace';
          ctx.fillStyle = '#e8d4be';
          ctx.fillText('按 [R] 鍵或點擊重新挑戰神殿', e.W / 2, e.H / 2 + 20);
          ctx.textAlign = 'left';
        }

        // Victory overlay
        if (e.gameState === 'VICTORY') {
          ctx.fillStyle = 'rgba(8, 24, 8, 0.88)';
          ctx.fillRect(0, 0, e.W, e.H);
          ctx.fillStyle = '#ffd700';
          ctx.font = 'bold 20px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('VOLTA HAS BEEN DEFEATED!', e.W / 2, e.H / 2 - 22);
          ctx.fillStyle = '#5cff7a';
          ctx.font = '13px "Courier New", monospace';
          ctx.fillText(`你拯救了海伯利亞王國！ 最終得分: ${e.score}`, e.W / 2, e.H / 2 + 6);
          ctx.fillStyle = '#fff';
          ctx.font = '12px "Courier New", monospace';
          ctx.fillText('按 [R] 鍵再次展開冒險', e.W / 2, e.H / 2 + 35);
          ctx.textAlign = 'left';
        }

        animationId = requestAnimationFrame(loop);
      };

      animationId = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(animationId);
      };
    }, [loadRoom, killConan, notifyState]);

    return (
      <div className="relative inline-block rounded overflow-hidden select-none">
        <canvas
          id="conan-game-canvas"
          ref={canvasRef}
          width={480}
          height={300}
          onClick={() => sfx.init()}
          className="block w-full max-w-[680px] h-auto bg-[#141013] cursor-pointer"
          style={{
            imageRendering: 'pixelated',
            aspectRatio: '480 / 300',
          }}
        />

        {/* CRT Scanline Overlay */}
        {crtFilter && (
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.35) 50%)',
              backgroundSize: '100% 4px',
            }}
          />
        )}
      </div>
    );
  }
);
RetroGameCanvas.displayName = 'RetroGameCanvas';
