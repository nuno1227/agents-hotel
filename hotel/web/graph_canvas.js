// Grafo interativo de equipes (Agent Canvas): arrastar nós, puxar conexões, selecionar e remover

const NODE_W = 176;
const NODE_H = 68;

export function computeWaves(roles, deps) {
  const done = new Set();
  const waves = [];
  while (done.size < roles.length) {
    const wave = roles.filter((r) => !done.has(r) && (deps[r] || []).every((p) => done.has(p)));
    if (!wave.length) return null; // ciclo
    waves.push(wave);
    wave.forEach((r) => done.add(r));
  }
  return waves;
}

export class GraphCanvas {
  constructor(canvas, { onSelectNode, onChange }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelectNode = onSelectNode;
    this.onChange = onChange;

    this.roles = ["analista", "planejador"];
    this.deps = { analista: [], planejador: ["analista"] };
    this.workers = { analista: 1, planejador: 1 };
    this.floors = {};
    this.activeRoles = new Set();
    this.selectedRole = null;
    this.positions = new Map();
    this.portraits = new Map();

    this.dragNode = null;
    this.dragOffset = [0, 0];
    this.connectFrom = null;
    this.mousePos = [0, 0];
    this.hovered = null;
    this.events = new AbortController();
    this._wake = () => {
      if (this._raf || document.hidden || this.events.signal.aborted) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = 0;
        this._render();
      });
    };
    this._size = new ResizeObserver(() => {
      // Keep a hand-arranged graph intact until it would fall outside the viewport.
      const {clientWidth:w, clientHeight:h} = canvas;
      if (!w || !h) return;
      if ([...this.positions.values()].some(([x,y]) => x + NODE_W / 2 > w || y + NODE_H / 2 > h)) {
        this.autoLayout();
      } else this._wake();
    });
    this._size.observe(canvas);
    this._theme = new MutationObserver(this._wake);
    this._theme.observe(document.documentElement, {attributes: true});
    document.addEventListener("visibilitychange", this._wake, {signal:this.events.signal});
    this._bindEvents();
    this._wake();
  }

  destroy() {
    this.events.abort();
    this._size.disconnect();
    this._theme.disconnect();
    cancelAnimationFrame(this._raf);
  }

  setMeta({ floors, activeRoles }) {
    const key = JSON.stringify([floors, [...(activeRoles || [])].sort()]);
    if (this.metaKey === key) return;
    this.metaKey = key;
    this._wake();
    this.floors = floors || {};
    this.activeRoles = activeRoles || new Set();
  }

  setTeam(roles, deps, workers = {}) {
    this.roles = [...roles];
    this.deps = {};
    this.workers = {};
    for (const r of this.roles) {
      this.deps[r] = [...(deps[r] || [])];
      this.workers[r] = Math.max(1, Math.min(5, Number(workers?.[r] || 1)));
    }
    if (this.selectedRole && !this.roles.includes(this.selectedRole)) {
      this.selectedRole = null;
      this.onSelectNode(null);
    }
    this.autoLayout();
  }

  autoLayout(preserve = false) {
    const waves = computeWaves(this.roles, this.deps) || [this.roles];
    const minWidth = Math.max(540, waves.length * (NODE_W + 48));
    const minHeight = Math.max(300, ...waves.map(wave => 68 + wave.length * (NODE_H + 24)));
    this.canvas.style.minWidth = minWidth + "px";
    this.canvas.style.minHeight = minHeight + "px";
    const w = Math.max(minWidth, this.canvas.clientWidth);
    const h = Math.max(minHeight, this.canvas.clientHeight);
    const nextPos = new Map();
    waves.forEach((wave, wi) => {
      const cx = ((wi + 0.5) * w) / Math.max(1, waves.length);
      wave.forEach((r, rj) => {
        const cy = 44 + ((rj + 0.5) * (h - 68)) / Math.max(1, wave.length);
        nextPos.set(r, (preserve && this.positions.get(r)) || [Math.round(cx), Math.round(cy)]);
      });
    });
    this.positions = nextPos;
    this._wake();
  }

  setDependency(role, parent, enabled) {
    this._wake();
    if (role === parent || !this.roles.includes(role) || !this.roles.includes(parent)) return false;
    const parents = (this.deps[role] || []).filter((r) => r !== parent);
    if (enabled) parents.push(parent);
    const proposed = { ...this.deps, [role]: parents };
    if (!computeWaves(this.roles, proposed)) return false;
    this.deps = proposed;
    this.onChange();
    return true;
  }

  addRole(role) {
    this._wake();
    if (this.roles.includes(role)) {
      this.selectedRole = role;
      this.onSelectNode(role);
      return;
    }
    const prev = this.selectedRole && this.roles.includes(this.selectedRole)
      ? this.selectedRole
      : this.roles[this.roles.length - 1];
    this.roles.push(role);
    this.deps[role] = prev ? [prev] : [];
    this.workers[role] = this.workers[role] || 1;
    this.selectedRole = role;
    this.autoLayout();
    this.onSelectNode(role);
    this.onChange();
  }

  removeRole(role) {
    this._wake();
    this.roles = this.roles.filter((r) => r !== role);
    delete this.deps[role];
    delete this.workers[role];
    for (const r of this.roles) {
      this.deps[r] = (this.deps[r] || []).filter((p) => p !== role);
    }
    this.positions.delete(role);
    if (this.selectedRole === role) {
      this.selectedRole = null;
      this.onSelectNode(null);
    }
    this.onChange();
  }

  _portrait(role) {
    const list = Object.keys(this.floors).filter((k) => k !== "maestro" && k !== "lobby");
    const idx = Math.max(0, list.indexOf(role)) % 14;
    const key = `guest${idx + 1}`;
    if (!this.portraits.has(key)) {
      const im = new Image();
      im.onload = this._wake;
      im.src = `./art/${key}.png`;
      this.portraits.set(key, im);
    }
    return this.portraits.get(key);
  }

  _hitTest(mx, my) {
    // Portas de saída (direita), botão X e corpo do nó
    for (let i = this.roles.length - 1; i >= 0; i--) {
      const r = this.roles[i];
      const [cx, cy] = this.positions.get(r) || [120, 120];
      const x0 = cx - NODE_W / 2, y0 = cy - NODE_H / 2;
      const x1 = cx + NODE_W / 2, y1 = cy + NODE_H / 2;
      if (Math.hypot(mx - x1, my - cy) <= 10) return { kind: "out", role: r };
      if (Math.hypot(mx - x0, my - cy) <= 10) return { kind: "in", role: r };
      if (mx >= x1 - 22 && mx <= x1 - 4 && my >= y0 + 4 && my <= y0 + 22) return { kind: "remove", role: r };
      if (mx >= x1 - 44 && mx <= x1 - 8 && my >= y1 - 22 && my <= y1 - 4) return { kind: "workers", role: r };
      if (mx >= x0 && mx <= x1 && my >= y0 && my <= y1) return { kind: "node", role: r };
    }
    // Arestas (clique próximo ao ponto médio para remover)
    for (const r of this.roles) {
      const [tx, ty] = this.positions.get(r) || [0, 0];
      for (const p of this.deps[r] || []) {
        const [fx, fy] = this.positions.get(p) || [0, 0];
        const midX = (fx + NODE_W / 2 + tx - NODE_W / 2) / 2;
        const midY = (fy + ty) / 2;
        if (Math.hypot(mx - midX, my - midY) <= 11) return { kind: "edge", from: p, to: r };
      }
    }
    return null;
  }

  _bindEvents() {
    const listen = (target, name, cb) => target.addEventListener(name, cb, {signal:this.events.signal});
    const pos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    listen(this.canvas, "mousedown", (e) => {
      this._wake();
      const [mx, my] = pos(e);
      const hit = this._hitTest(mx, my);
      if (!hit) {
        this.selectedRole = null;
        this.onSelectNode(null);
        return;
      }
      if (hit.kind === "remove") {
        this.removeRole(hit.role);
        return;
      }
      if (hit.kind === "workers") {
        const cur = this.workers[hit.role] || 1;
        this.workers[hit.role] = cur >= 5 ? 1 : cur + 1;
        this.onChange();
        return;
      }
      if (hit.kind === "edge") {
        this.deps[hit.to] = (this.deps[hit.to] || []).filter((p) => p !== hit.from);
        this.onChange();
        return;
      }
      if (hit.kind === "out") {
        this.connectFrom = hit.role;
        this.mousePos = [mx, my];
        return;
      }
      if (hit.kind === "node" || hit.kind === "in") {
        this.selectedRole = hit.role;
        this.onSelectNode(hit.role);
        const [cx, cy] = this.positions.get(hit.role) || [mx, my];
        this.dragNode = hit.role;
        this.dragOffset = [mx - cx, my - cy];
      }
    });

    listen(window, "mousemove", (e) => {
      if (!this.dragNode && !this.connectFrom && e.target !== this.canvas) {
        if (this.hovered) { this.hovered = null; this._wake(); }
        return;
      }
      this._wake();
      const [mx, my] = pos(e);
      this.mousePos = [mx, my];
      if (this.dragNode) {
        this.positions.set(this.dragNode, [
          Math.max(NODE_W / 2 + 12, Math.min((this.canvas.clientWidth || 700) - NODE_W / 2 - 12, mx - this.dragOffset[0])),
          Math.max(NODE_H / 2 + 28, Math.min((this.canvas.clientHeight || 400) - NODE_H / 2 - 28, my - this.dragOffset[1])),
        ]);
        return;
      }
      if (!this.connectFrom) {
        this.hovered = this._hitTest(mx, my);
        this.canvas.style.cursor = this.hovered ? "pointer" : "default";
      }
    });

    listen(window, "mouseup", (e) => {
      if (!this.dragNode && !this.connectFrom) return;
      this._wake();
      if (this.connectFrom) {
        const [mx, my] = pos(e);
        const hit = this._hitTest(mx, my);
        const target = hit && (hit.kind === "in" || hit.kind === "node") ? hit.role : null;
        if (target && target !== this.connectFrom) {
          const cur = this.deps[target] || [];
          if (!cur.includes(this.connectFrom)) {
            const proposed = { ...this.deps, [target]: [...cur, this.connectFrom] };
            if (computeWaves(this.roles, proposed)) {
              this.deps[target] = proposed[target];
              this.onChange();
            }
          }
        }
        this.connectFrom = null;
      }
      this.dragNode = null;
    });
  }

  _render() {
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (w < 10 || h < 10) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = this.ctx;
    const style = getComputedStyle(c);
    const color = name => style.getPropertyValue("--"+name).trim();
    const bg = color("bg"), card = color("surface"), muted = color("muted");
    const accent = color("accent"), rule = color("border"), text = color("text");
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Grade pontilhada sutil
    ctx.fillStyle = rule;
    for (let gx = 24; gx < w; gx += 28) {
      for (let gy = 24; gy < h; gy += 28) {
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    if (!this.roles.length) {
      ctx.fillStyle = muted;
      ctx.font = "13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Escolha um modelo pronto ou adicione especialistas acima", w / 2, h / 2);
      return;
    }
    if (!this.positions.size) this.autoLayout();

    const waves = computeWaves(this.roles, this.deps) || [this.roles];
    // Rótulos de Onda
    waves.forEach((wave, wi) => {
      const xs = wave.map((r) => (this.positions.get(r) || [w / 2])[0]);
      const avgX = xs.reduce((a, b) => a + b, 0) / xs.length;
      ctx.fillStyle = muted;
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`ETAPA ${wi + 1}`, avgX, 22);
    });

    // Arestas
    for (const r of this.roles) {
      const [tx, ty] = this.positions.get(r) || [0, 0];
      for (const p of this.deps[r] || []) {
        const [fx, fy] = this.positions.get(p) || [0, 0];
        const sx = fx + NODE_W / 2, ex = tx - NODE_W / 2;
        const active = this.activeRoles.has(r) || this.activeRoles.has(p);
        ctx.strokeStyle = active ? accent : muted;
        ctx.lineWidth = active ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, fy);
        const mx = (sx + ex) / 2;
        ctx.bezierCurveTo(mx, fy, mx, ty, ex, ty);
        ctx.stroke();

        // Seta
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.moveTo(ex, ty);
        ctx.lineTo(ex - 7, ty - 4);
        ctx.lineTo(ex - 7, ty + 4);
        ctx.closePath();
        ctx.fill();

        // Botão sutil de remover aresta no hover
        const isEdgeHov = this.hovered?.kind === "edge" && this.hovered.from === p && this.hovered.to === r;
        if (isEdgeHov) {
          const midY = (fy + ty) / 2;
          ctx.fillStyle = card;
          ctx.strokeStyle = color("danger");
          ctx.beginPath();
          ctx.arc(mx, midY, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = color("danger");
          ctx.font = "bold 11px 'Segoe UI', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("×", mx, midY + 4);
        }
      }
    }

    // Linha de conexão sendo puxada
    if (this.connectFrom) {
      const [fx, fy] = this.positions.get(this.connectFrom) || [0, 0];
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(fx + NODE_W / 2, fy);
      ctx.lineTo(this.mousePos[0], this.mousePos[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Nós
    ctx.imageSmoothingEnabled = false;
    for (const r of this.roles) {
      const [cx, cy] = this.positions.get(r) || [120, 120];
      const x0 = cx - NODE_W / 2, y0 = cy - NODE_H / 2;
      const x1 = cx + NODE_W / 2, y1 = cy + NODE_H / 2;
      const [label, col] = this.floors[r] || [r.charAt(0).toUpperCase() + r.slice(1), accent];
      const isSel = r === this.selectedRole;
      const isActive = this.activeRoles.has(r);

      ctx.fillStyle = card;
      ctx.strokeStyle = isSel ? accent : isActive ? color("green") : rule;
      ctx.lineWidth = isSel ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x0, y0, NODE_W, NODE_H, 12);
      ctx.fill();
      ctx.stroke();

      // Faixa lateral de cor
      ctx.fillStyle = col;
      ctx.fillRect(x0 + 6, y0 + 12, 3, NODE_H - 24);

      // Retrato
      const img = this._portrait(r);
      if (img.complete && img.naturalWidth) {
        ctx.drawImage(img, x0 + 12, cy - 22, img.naturalWidth * 1.5, img.naturalHeight * 1.5);
      }

      ctx.textAlign = "left";
      ctx.fillStyle = text;
      ctx.font = "bold 12px 'Segoe UI', sans-serif";
      ctx.fillText(label, x0 + 46, cy - 5, NODE_W - 65);
      ctx.fillStyle = muted;
      ctx.font = "11px Consolas, monospace";
      ctx.fillText(isActive ? "Em atividade" : "Disponível", x0 + 46, cy + 13);

      // Botão X
      ctx.fillStyle = muted;
      ctx.font = "bold 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("×", x1 - 13, y0 + 17);

      // Stepper de trabalhadores ×N (1-5)
      const wn = this.workers[r] || 1;
      const wx = x1 - 40, wy = y1 - 20;
      ctx.fillStyle = wn > 1 ? color("selected") : bg;
      ctx.strokeStyle = wn > 1 ? accent : rule;
      ctx.lineWidth = 1;
      ctx.fillRect(wx, wy, 32, 14);
      ctx.strokeRect(wx, wy, 32, 14);
      ctx.fillStyle = wn > 1 ? accent : muted;
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`×${wn}`, wx + 16, wy + 10);

      // Portas entrada/saída
      for (const px of [x0, x1]) {
        ctx.fillStyle = bg;
        ctx.strokeStyle = isSel ? accent : muted;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, cy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}
