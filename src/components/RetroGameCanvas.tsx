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

class WarlockBossEntity {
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

  update(hero: { x: number; y: number; w: number; h: number }, onShoot: (p: Projectile) => void) {
    this.timer += 0.04;
    this.y = 70 + Math.sin(this.timer) * 35;
    this.shootCooldown--;
    if (this.shootCooldown <= 0) {
      this.shoot(hero, onShoot);
      this.shootCooldown = 110;
    }
  }

  shoot(hero: { x: number; y: number; w: number; h: number }, onShoot: (p: Projectile) => void) {
    const dx = hero.x + hero.w / 2 - (this.x + this.w / 2);
    const dy = hero.y + hero.h / 2 - (this.y + this.h / 2);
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
    // Warlock robe
    ctx.fillStyle = '#2f4a3a';
    ctx.fillRect(2, 8, 18, 28);
    // Antler mask
    ctx.fillStyle = '#d9d2b8';
    ctx.fillRect(4, 2, 14, 12);
    ctx.fillRect(2, -4, 2, 6);
    ctx.fillRect(18, -4, 2, 6);
    // Glowing ember eyes
    ctx.fillStyle = '#ff7a2a';
    ctx.fillRect(7, 8, 3, 2);
    ctx.fillRect(13, 8, 3, 2);
    // Ash staff
    ctx.fillStyle = '#ffd700';
    ctx.fillRect(20, 0, 2, 34);
    // Staff ember orb
    ctx.fillStyle = '#ff9a3c';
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
      warlock: null as WarlockBossEntity | null,
      hero: {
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
        hasKey: e.hero.hasKey,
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
      e.warlock = null;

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

        e.hero.reset(30, 220);
        e.hero.hasKey = false;
      } else if (roomNum === 2) {
        // Room 2: Warlock's Inner Sanctum
        e.platforms.push({ x: 0, y: 260, w: e.W, h: 40 });

        // Raised battle platforms
        e.platforms.push({ x: 60, y: 195, w: 75, h: 12 });
        e.platforms.push({ x: e.W - 135, y: 195, w: 75, h: 12 });
        e.platforms.push({ x: 190, y: 145, w: 100, h: 12 });

        // Spike hazards
        e.hazards.push({ x: 140, y: 252, w: 40, h: 8 });
        e.hazards.push({ x: 300, y: 252, w: 40, h: 8 });

        // Boss Warlock
        e.warlock = new WarlockBossEntity(380, 70);
        e.hero.reset(30, 220);
      }
      notifyState();
    }, [notifyState]);

    const killHero = useCallback(() => {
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

    const throwHeroWeapon = useCallback(() => {
      const e = engineRef.current;
      if (e.gameState !== 'PLAYING') return;
      if (e.weapons.length < 2) {
        const posX = e.hero.x + (e.hero.dir > 0 ? e.hero.w : 0);
        const posY = e.hero.y + 12;
        e.weapons.push(new WeaponEntity(posX, posY, e.hero.dir));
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
        throwHeroWeapon();
      },
      restart: () => {
        resetGame();
      },
      togglePause: () => {
        togglePause();
      },
    }), [throwHeroWeapon, resetGame, togglePause]);

    // Setup keyboard events
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        sfx.init();
        engineRef.current.keys[e.code] = true;

        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }

        if ((e.code === 'KeyJ' || e.code === 'KeyX') && engineRef.current.gameState === 'PLAYING') {
          throwHeroWeapon();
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
    }, [throwHeroWeapon, resetGame, togglePause]);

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
            e.hero.vx = -e.hero.speed;
            e.hero.dir = -1;
          } else if (e.keys['KeyD'] || e.keys['ArrowRight']) {
            e.hero.vx = e.hero.speed;
            e.hero.dir = 1;
          } else {
            e.hero.vx = 0;
          }

          // Jump
          if ((e.keys['KeyW'] || e.keys['ArrowUp'] || e.keys['Space']) && e.hero.grounded) {
            e.hero.vy = e.hero.jumpPower;
            e.hero.grounded = false;
            sfx.jump();
          }

          // Gravity
          e.hero.vy += 0.32;
          if (e.hero.vy > 8) e.hero.vy = 8;

          // X collision
          e.hero.x += e.hero.vx;
          for (const p of e.platforms) {
            if (checkRect(e.hero, p)) {
              if (e.hero.vx > 0) e.hero.x = p.x - e.hero.w;
              if (e.hero.vx < 0) e.hero.x = p.x + p.w;
            }
          }

          // Y collision
          e.hero.y += e.hero.vy;
          e.hero.grounded = false;
          for (const p of e.platforms) {
            if (checkRect(e.hero, p)) {
              if (e.hero.vy > 0) {
                e.hero.y = p.y - e.hero.h;
                e.hero.vy = 0;
                e.hero.grounded = true;
              } else if (e.hero.vy < 0) {
                e.hero.y = p.y + p.h;
                e.hero.vy = 0;
              }
            }
          }

          // Boundary bounds
          if (e.hero.x < 0) e.hero.x = 0;
          if (e.hero.x + e.hero.w > e.W) e.hero.x = e.W - e.hero.w;
          if (e.hero.y > e.H) {
            killHero();
          }

          if (e.hero.vx !== 0 && e.hero.grounded) {
            e.hero.animTimer += 0.15;
          }

          // Weapons
          for (let i = e.weapons.length - 1; i >= 0; i--) {
            const w = e.weapons[i];
            w.update();

            // Return to the hero's hands
            if (w.returning && checkRect(w, e.hero)) {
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

            // Hit Warlock Boss
            if (e.warlock && checkRect(w, e.warlock)) {
              sfx.bossHit();
              e.warlock.hp--;
              e.score += 500;
              e.weapons.splice(i, 1);
              notifyState();
              if (e.warlock.hp <= 0) {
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
            if (checkRect(e.hero, b)) {
              killHero();
              break;
            }
          }

          // Floor hazards / spikes
          for (const h of e.hazards) {
            if (checkRect(e.hero, h)) {
              killHero();
              break;
            }
          }

          // Room 1: Key pickup
          if (e.currentRoom === 1 && e.keyItem && !e.keyItem.collected) {
            if (checkRect(e.hero, e.keyItem)) {
              e.keyItem.collected = true;
              e.hero.hasKey = true;
              if (e.exitDoor) e.exitDoor.locked = false;
              e.score += 300;
              sfx.keyPickup();
              notifyState();
            }
          }

          // Room 1: Exit to Room 2
          if (e.currentRoom === 1 && e.exitDoor && !e.exitDoor.locked) {
            if (checkRect(e.hero, e.exitDoor)) {
              sfx.keyPickup();
              loadRoom(2);
            }
          }

          // Room 2: Warlock Boss update
          if (e.currentRoom === 2 && e.warlock) {
            e.warlock.update(e.hero, (p) => {
              e.enemyProjectiles.push(p);
            });

            // Hero touches Warlock body
            if (checkRect(e.hero, e.warlock)) {
              killHero();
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

              if (checkRect(e.hero, pRect)) {
                e.enemyProjectiles.splice(i, 1);
                killHero();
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

        // Warlock Boss
        if (e.currentRoom === 2 && e.warlock) {
          e.warlock.draw(ctx);

          // Boss HP Bar
          ctx.fillStyle = '#fff';
          ctx.font = '10px "Courier New", monospace';
          ctx.fillText(`MORVAIN HP: ${e.warlock.hp}`, e.warlock.x - 10, e.warlock.y - 8);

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

        // Ash wanderer (8-bit sprite)
        ctx.save();
        ctx.translate(Math.round(e.hero.x), Math.round(e.hero.y));

        // Head and bandana
        ctx.fillStyle = '#c88a58';
        ctx.fillRect(4, 2, 10, 8);
        ctx.fillStyle = '#3d2414';
        ctx.fillRect(3, 0, 12, 4); // Hair
        ctx.fillStyle = '#1f9e8f';
        ctx.fillRect(3, 4, 12, 2); // Teal headband
        ctx.fillRect(1, 5, 3, 2); // headband tail

        // Face and eye
        ctx.fillStyle = '#000';
        if (e.hero.dir === 1) ctx.fillRect(11, 5, 2, 2);
        else ctx.fillRect(5, 5, 2, 2);

        // Muscular chest
        ctx.fillStyle = '#4f7a3a';
        ctx.fillRect(3, 10, 12, 10); // green tunic
        ctx.fillStyle = '#c88a58';
        ctx.fillRect(1, 11, 2, 7);
        ctx.fillRect(15, 11, 2, 7); // bare forearms
        ctx.fillStyle = '#e4d18a';
        ctx.fillRect(7, 12, 4, 2); // tunic lacing

        // Belt & trousers
        ctx.fillStyle = '#3d2414';
        ctx.fillRect(3, 20, 12, 3);
        ctx.fillStyle = '#34507a';
        ctx.fillRect(4, 23, 10, 3);

        // Legs with run cycle
        const step = Math.sin(e.hero.animTimer) * 3;
        ctx.fillStyle = '#c88a58';
        ctx.fillRect(4, 26, 3, 3 + (e.hero.grounded ? step : 0));
        ctx.fillRect(11, 26, 3, 3 - (e.hero.grounded ? step : 0));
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
        ctx.fillText('KAEL', 14, 15);

        ctx.fillStyle = '#fff';
        ctx.fillText(`SCORE:${e.score.toString().padStart(5, '0')}`, 95, 15);
        ctx.fillText(`LIVES:${e.lives}`, 225, 15);
        ctx.fillText(`ROOM:${e.currentRoom}/2`, 310, 15);
        if (e.currentRoom === 1) {
          ctx.fillStyle = e.hero.hasKey ? '#3bf268' : '#888';
          ctx.fillText(`KEY:${e.hero.hasKey ? 'YES' : 'NO'}`, 400, 15);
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
          ctx.fillText('KAEL HAS FALLEN!', e.W / 2, e.H / 2 - 10);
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
          ctx.fillText('MORVAIN HAS FALLEN!', e.W / 2, e.H / 2 - 22);
          ctx.fillStyle = '#5cff7a';
          ctx.font = '13px "Courier New", monospace';
          ctx.fillText(`你熄滅了灰燼神殿的詛咒！ 最終得分: ${e.score}`, e.W / 2, e.H / 2 + 6);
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
    }, [loadRoom, killHero, notifyState]);

    return (
      <div className="relative inline-block rounded overflow-hidden select-none">
        <canvas
          id="hero-game-canvas"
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
