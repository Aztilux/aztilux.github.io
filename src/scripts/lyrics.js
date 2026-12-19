// Una marca sin texto oculta el verso durante una pausa instrumental.
export function parseLrc(source) {
    const lines = [];
    for (const row of source.split(/\r?\n/)) {
        const timestamp = /\[(\d+):([0-5]\d(?:\.\d+)?)\]/g;
        const text = row.replace(timestamp, '').trim();
        for (const [, minutes, seconds] of row.matchAll(timestamp)) {
            lines.push({ time: Number(minutes) * 60 + Number(seconds), text });
        }
    }
    return lines.sort((a, b) => a.time - b.time);
}

let container;
let lines = [];
let current;
let request;

export async function loadLyrics(file, audio) {
    const target = document.getElementById('lyrics');
    if (target === container && file === request?.file) return;

    request?.controller.abort();
    request = null;
    container = target;
    lines = [];
    current = undefined;
    if (!container) return;
    container.replaceChildren();
    container.hidden = true;
    if (!file) return;

    const controller = new AbortController();
    request = { file, controller };
    try {
        const response = await fetch(`/assets/music/lyrics/${encodeURIComponent(file)}`, {
            signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const source = await response.text();
        if (controller.signal.aborted) return;
        lines = parseLrc(source);
        container.hidden = !lines.length;
        renderLyrics(audio);
    } catch (error) {
        if (!controller.signal.aborted) console.warn('Unable to load lyrics:', file, error);
    }
}

export function renderLyrics(audio) {
    if (!lines.length) return;
    const next = audio.ended ? undefined : lines.findLast(line => line.time <= audio.currentTime);
    if (next === current) return;
    current = next;

    const previous = container.querySelector('span:not(.leaving)');
    container.replaceChildren();
    if (previous && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        previous.classList.add('leaving');
        previous.setAttribute('aria-hidden', 'true');
        previous.onanimationend = () => previous.remove();
        container.append(previous);
    }
    if (next?.text) {
        const line = document.createElement('span');
        line.textContent = next.text;
        container.append(line);
    }
}
