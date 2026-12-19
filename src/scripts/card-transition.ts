const selector = ':is(.home, .about, .album) > article';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

document.addEventListener('astro:before-swap', (event) => {
    const card = document.querySelector(selector);
    if (!card || !event.newDocument.querySelector(selector) || reducedMotion.matches) return;

    const start = (document.querySelector('.card-frame') ?? card).getBoundingClientRect();
    document.addEventListener('astro:after-swap', () => {
        const next = document.querySelector(selector);
        if (!next) return;

        const end = next.getBoundingClientRect();
        if (!end.width || !end.height) return;

        // Mover solo el marco. El texto y las fotos mantienen su tamaño real.
        const frame = document.createElement('div');
        frame.className = 'card-frame';
        Object.assign(frame.style, {
            left: `${end.left}px`, top: `${end.top}px`,
            width: `${end.width}px`, height: `${end.height}px`,
        });
        document.body.prepend(frame);
        next.classList.add('card-entering');

        const offset = `translate(${start.left - end.left}px, ${start.top - end.top}px)`;
        const scale = `scale(${start.width / end.width}, ${start.height / end.height})`;
        const timing = { duration: 340, easing: 'cubic-bezier(.3, .7, .25, 1)' };
        const motion = frame.animate([
            { transform: `${offset} ${scale}` },
            { transform: 'none' },
        ], timing);

        // Al abrir, revelar únicamente lo que ya cabe dentro del marco.
        const inset = [start.top - end.top, end.right - start.right,
            end.bottom - start.bottom, start.left - end.left];
        if (inset.some(value => value > 0)) {
            const edges = inset.map(value => `${Math.max(0, value)}px`).join(' ');
            next.animate([
                { clipPath: `inset(${edges} round 1.5rem)` },
                { clipPath: 'inset(0px round 1.5rem)' },
            ], timing);
        }
        next.animate([{ opacity: 0 }, { opacity: 1 }], {
            delay: 65, duration: 190, fill: 'backwards', easing: 'ease-out',
        });
        motion.onfinish = motion.oncancel = () => {
            frame.remove();
            next.classList.remove('card-entering');
        };
    }, { once: true });
});
