/* Local completion feedback. Never triggered by the Firestore snapshot listener. */
(() => {
    const duration = 2200;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let overlay = null;
    let frame = null;
    let timer = null;
    let announcementTimer = null;
    let highlighted = [];

    const announcement = document.createElement("div");
    announcement.className = "task-celebration-announcement";
    announcement.setAttribute("role", "status");
    announcement.setAttribute("aria-live", "polite");
    announcement.setAttribute("aria-atomic", "true");
    document.body.append(announcement);

    function clearCelebration() {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        clearTimeout(announcementTimer);
        frame = null;
        timer = null;
        overlay?.remove();
        overlay = null;
        highlighted.forEach(node => node.classList.remove("task-completion-glow", "task-completion-bounce"));
        highlighted = [];
        announcement.textContent = "";
    }

    function highlightTasks(completed) {
        const ids = new Set(completed.map(task => String(task.id)));
        const column = document.querySelector('.kanban-column[data-status="Done"]');
        if (!column) return;
        column.classList.add("task-completion-glow");
        highlighted.push(column);
        column.querySelectorAll(".kanban-card").forEach(card => {
            if (!ids.has(card.dataset.id)) return;
            card.classList.add("task-completion-bounce");
            highlighted.push(card);
        });
    }

    function confetti(canvas) {
        const context = canvas.getContext("2d");
        if (!context) return;
        const width = window.innerWidth;
        const height = window.innerHeight;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.scale(ratio, ratio);
        const colors = ["#2563eb", "#7c3aed", "#e9b949", "#60a5fa", "#a78bfa", "#f5cf67"];
        const pieces = Array.from({length: width < 600 ? 80 : 140}, (_, index) => {
            const left = index % 2 === 0;
            return {
                x: left ? width * .04 : width * .96,
                y: height * .91,
                vx: (left ? 1 : -1) * width * (.18 + Math.random() * .43),
                vy: -height * (.85 + Math.random() * .62),
                delay: Math.random() * .14,
                angle: Math.random() * Math.PI * 2,
                spin: (Math.random() - .5) * 13,
                size: 5 + Math.random() * 6,
                color: colors[index % colors.length],
                round: index % 7 === 0
            };
        });
        const started = performance.now();
        function draw(now) {
            if (!overlay) return;
            const elapsed = (now - started) / 1000;
            context.clearRect(0, 0, width, height);
            context.globalAlpha = Math.max(0, Math.min(1, (2.2 - elapsed) / .5));
            for (const piece of pieces) {
                const time = elapsed - piece.delay;
                if (time < 0) continue;
                const x = piece.x + piece.vx * time * .8;
                const y = piece.y + piece.vy * time + .5 * height * 1.32 * time * time;
                context.save();
                context.translate(x, y);
                context.rotate(piece.angle + piece.spin * time);
                context.scale(1, .35 + Math.abs(Math.cos(piece.angle + time * 9)) * .65);
                context.fillStyle = piece.color;
                if (piece.round) {
                    context.beginPath();
                    context.arc(0, 0, piece.size * .36, 0, Math.PI * 2);
                    context.fill();
                } else {
                    context.fillRect(-piece.size / 2, -piece.size / 3, piece.size, piece.size * .65);
                }
                context.restore();
            }
            if (elapsed * 1000 < duration) frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);
    }

    window.addEventListener("tracker-tasks-completed", event => {
        const completed = Array.isArray(event.detail) ? event.detail.filter(task => task && task.id != null) : [];
        if (!completed.length || document.hidden) return;
        // Replace the current effect instead of queuing overlays over the board.
        clearCelebration();
        overlay = document.createElement("div");
        overlay.className = "task-celebration";
        overlay.setAttribute("aria-hidden", "true");
        overlay.innerHTML = `
            <div class="task-celebration-card">
                <div class="task-celebration-eyebrow">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>
                    <span>${completed.length === 1 ? "TASK COMPLETE" : "TASKS COMPLETE"}</span>
                </div>
                <p class="task-celebration-title">CONGRATS!</p>
                <p class="task-celebration-name"></p>
                <p class="task-celebration-tagline">One step closer to Gold.</p>
            </div>
            <canvas class="task-celebration-confetti" aria-hidden="true"></canvas>`;
        const name = completed.length === 1 ? String(completed[0].name || "Task completed") : `${completed.length} tasks completed`;
        // Task names are data, not markup.
        overlay.querySelector(".task-celebration-name").textContent = name;
        document.body.append(overlay);
        announcementTimer = setTimeout(() => {
            announcement.textContent = `Congrats! ${name}. One step closer to Gold.`;
        }, 50);
        timer = setTimeout(clearCelebration, duration);
        frame = requestAnimationFrame(() => {
            if (reducedMotion.matches) return;
            highlightTasks(completed);
            confetti(overlay.querySelector("canvas"));
        });
    });

    // Do not replay an old celebration when returning to a background tab.
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) clearCelebration();
    });
    window.addEventListener("pagehide", clearCelebration);
    reducedMotion.addEventListener("change", () => {
        if (reducedMotion.matches) {
            cancelAnimationFrame(frame);
            frame = null;
        }
    });
})();
