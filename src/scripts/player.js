import { tracks } from './tracks.js';

// El audio sobrevive a la navegación de Astro aunque cambien los controles.
const audio = new Audio();
audio.preload = 'metadata';
let index = 0;

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);
    return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

async function play() {
    try {
        await audio.play();
    } catch (error) {
        // Cambiar de canción puede interrumpir una petición de reproducción.
        if (error.name !== 'AbortError') {
            console.error('Unable to play track:', tracks[index].src, error);
        }
    }
}

function initPlayer() {
    const playButton = document.getElementById('player_start');
    if (!playButton || !tracks.length) return;

    const seekBar = document.getElementById('seek-bar');
    const elapsed = document.getElementById('current-time');
    const duration = document.getElementById('duration');

    function renderTrack() {
        const { title, artist, cover } = tracks[index];
        document.getElementById('player_title').textContent = title;
        document.getElementById('player_author').textContent = artist;
        document.getElementById('player_art').src = cover;
    }

    function renderProgress() {
        const total = Number.isFinite(audio.duration) ? audio.duration : 0;
        elapsed.textContent = formatTime(audio.currentTime);
        duration.textContent = formatTime(total);
        seekBar.value = total ? (audio.currentTime / total) * 100 : 0;
    }

    function renderPlayback() {
        playButton.textContent = audio.paused ? 'play_arrow' : 'pause';
        if (!audio.paused) playButton.classList.remove('linear-wipe', 'bounce');
    }

    function changeTrack(step) {
        const resume = !audio.paused;
        index = (index + step + tracks.length) % tracks.length;
        audio.src = tracks[index].src;
        renderTrack();
        renderProgress();
        if (resume) play();
    }

    playButton.onclick = () => audio.paused ? play() : audio.pause();
    document.getElementById('player_previous').onclick = () => changeTrack(-1);
    document.getElementById('player_next').onclick = () => changeTrack(1);
    seekBar.oninput = () => {
        if (Number.isFinite(audio.duration)) {
            audio.currentTime = (seekBar.valueAsNumber / 100) * audio.duration;
        }
    };

    audio.onplay = audio.onpause = renderPlayback;
    audio.ontimeupdate = audio.ondurationchange = renderProgress;

    if (!audio.src) audio.src = tracks[index].src;
    renderTrack();
    renderProgress();
    renderPlayback();
}

document.addEventListener('astro:page-load', initPlayer);
