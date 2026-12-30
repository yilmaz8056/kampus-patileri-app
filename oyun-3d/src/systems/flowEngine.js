// Pro Momentum & Flow Motoru (Akış x1..x5): Çeşitli parkur hareketlerini zincirleyerek hız, zıplama ve stamina bonusu verir.
export class FlowEngine {
  constructor() {
    this.level = 0;
    this.timer = 0;
    this.maxTimer = 5.2;
    this.moves = 0;
    this.repeatCount = 0;
    this.lastKind = '';
    this.totalBonus = 0;
    this.onLevelUp = null;
    this.onCashout = null;
  }

  reset() {
    this.level = 0;
    this.timer = 0;
    this.moves = 0;
    this.repeatCount = 0;
    this.lastKind = '';
    this.totalBonus = 0;
  }

  addMove(kind, pos = null) {
    const prevLevel = this.level;
    const isVariety = kind !== this.lastKind;

    if (isVariety) {
      this.level = Math.min(5, this.level + 1);
      this.repeatCount = 0;
      this.timer = this.maxTimer;
    } else {
      this.repeatCount++;
      this.timer = Math.max(this.timer, 3.8);
      if (this.level === 0 || this.repeatCount >= 2) {
        this.level = Math.min(5, this.level + 1);
        this.repeatCount = 0;
        this.timer = this.maxTimer;
      }
    }

    this.moves++;
    this.lastKind = kind;
    this.totalBonus += 20 * Math.max(1, this.level);

    if (this.level > prevLevel && this.onLevelUp) {
      this.onLevelUp(this.level, kind, pos);
    }
    return this.level;
  }

  update(dt, pos = null) {
    if (this.timer <= 0) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      const lv = this.level;
      const bonus = this.totalBonus;
      this.reset();
      if (lv >= 2 && this.onCashout) {
        this.onCashout(lv, bonus, pos);
      }
    }
  }

  getSpeedMul() {
    return 1 + this.level * 0.045;
  }

  getJumpMul() {
    return 1 + this.level * 0.026;
  }

  getStaminaRegenMul() {
    return 1 + this.level * 0.12;
  }

  getHudState() {
    return {
      level: this.level,
      pct: this.level > 0 ? Math.max(0, Math.min(100, (this.timer / this.maxTimer) * 100)) : 0,
      label: this.level > 0 ? `AKIŞ x${this.level}` : ''
    };
  }
}
