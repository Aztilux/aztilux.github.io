import { area, curveBasis } from 'd3-shape';

// Bandas logarítmicas de arriba (agudos) a abajo (graves).
function frequencyBands(analyser, count) {
    const binHz = analyser.context.sampleRate / analyser.fftSize;
    const topHz = Math.min(16000, analyser.context.sampleRate / 2);
    const edges = Array.from({ length: count + 1 }, (_, i) =>
        Math.round(topHz * (35 / topHz) ** (i / count) / binHz));
    return Array.from({ length: count }, (_, i) => ({
        start: edges[i + 1],
        end: Math.max(edges[i], edges[i + 1] + 1),
        // Compensar la menor intensidad habitual de los agudos.
        boost: 2 * Math.log2(edges[i] * binHz / 100),
        attackWeight: edges[i + 1] * binHz < 160 ? 1 : .75,
    }));
}

export function setupVisualizer(audio, getAudioOutput, getRelativeVolume) {
    const svg = document.getElementById('visualizer');
    const path = svg.querySelector('#wave-shape');
    const pulse = svg.querySelector('#wave-pulse');
    const spectrum = new Float32Array(2048);
    const levels = new Float32Array(32);
    const points = new Float32Array(levels.length);
    const wave = area()
        .x0(100)
        .x1(width => 100 - width)
        .y((_, i) => i * 1000 / (points.length - 1))
        .curve(curveBasis);

    let analyser;
    let bands;
    let frame;
    let lastDraw = 0;
    let glow = 0;

    function draw(now) {
        frame = requestAnimationFrame(draw);
        const elapsed = now - lastDraw;
        if (elapsed < 32) return;
        lastDraw = now;

        const playing = analyser && !audio.paused && !audio.muted;
        if (playing) analyser.getFloatFrequencyData(spectrum);
        // Compensar el 70 % de la atenuación en dB solo en el dibujo.
        const compensation = playing ? Math.min(20, Math.max(0, -14 * Math.log10(getRelativeVolume()))) : 0;
        const t = now / 1000;
        let attack = 0;

        for (let i = 0; i < points.length; i++) {
            let level = 0;
            if (playing) {
                const { start, end, boost, attackWeight } = bands[i];
                let peak = -Infinity;
                for (let j = start; j < end; j++) peak = Math.max(peak, spectrum[j]);
                // Entre -65 y -15 dB, dar más recorrido a los picos que al fondo.
                level = Math.min(1, Math.max(0, (peak + boost + compensation + 65) / 50)) ** 2;
                // Detectar subidas repentinas, con más peso en los graves del bombo.
                attack = Math.max(attack, (level - levels[i]) * attackWeight);
            }
            levels[i] += (level - levels[i]) * (level > levels[i] ? .62 : .16);

            // Dos ondulaciones lentas mantienen el movimiento incluso en silencio.
            const swell = .5 + .32 * Math.sin(i * .83 - t * .65) + .18 * Math.sin(i * .47 + t * .4);
            points[i] = 2 + 20 * swell + 76 * levels[i];
        }
        path.setAttribute('d', wave(points));

        const hit = Math.min(1, Math.max(0, (attack - .14) / .4));
        glow = Math.max(hit, glow * Math.exp(-elapsed / 140));
        pulse.setAttribute('opacity', (.18 * glow).toFixed(3));
    }

    function update() {
        cancelAnimationFrame(frame);
        if (!svg.clientWidth) return;
        if (!analyser && !audio.paused && !audio.muted) {
            const output = getAudioOutput();
            if (output) {
                analyser = output.context.createAnalyser();
                analyser.fftSize = spectrum.length * 2;
                analyser.smoothingTimeConstant = .4;
                bands = frequencyBands(analyser, points.length);
                output.connect(analyser);
            }
        }
        frame = requestAnimationFrame(draw);
    }

    audio.addEventListener('play', update);
    audio.addEventListener('volumechange', update);
    new ResizeObserver(update).observe(svg);
}
