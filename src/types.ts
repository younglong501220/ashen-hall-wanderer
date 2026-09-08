export type GameState = 'PLAYING' | 'GAMEOVER' | 'VICTORY' | 'PAUSED';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  type?: 'ground' | 'floating' | 'wall';
}

export interface Hazard extends Rect {
  type?: 'spikes';
}

export interface KeyItem extends Rect {
  collected: boolean;
}

export interface ExitDoor extends Rect {
  locked: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}
