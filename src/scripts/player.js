import { tracks } from './tracks.js';
import { loadLyrics, renderLyrics } from './lyrics.js';
import { setupVisualizer } from './visualizer.js';

export const defaultVolume = 75;

export function musicUrl(file) {
    return `/assets/music/${encodeURIComponent(file)}`;
}

// El audio sobrevive a la navegación de Astro aunque cambien los controles.
let audio;
let hasPlayed = false;
let nativeVolume;
let trackObserver;
let index = 0;
let volume = defaultVolume;
let previousVolume = defaultVolume;
let gain;

function updateScroll(label) {
    const overflow = label.offsetWidth - label.parentElement.clientWidth;
    label.classList.toggle('scrolling', overflow > 0);
    if (overflow > 0) {
        label.style.setProperty('--offset', `-${overflow}px`);
        label.style.setProperty('--duration', `${Math.max(3, overflow / 20)}s`);
    }
}

export function setupPlayer() {
    audio = new Audio();
    audio.preload = 'metadata';

    // Algunos móviles ignoran los cambios en HTMLMediaElement.volume.
    audio.volume = 0.5;
    nativeVolume = audio.volume === 0.5;
    audio.volume = volume / 100;
    setupVisualizer(audio, getAudioOutput, () => volume / defaultVolume);

    // El ancho disponible y el del texto pueden cambiar al cargar la fuente.
    trackObserver = new ResizeObserver(entries => {
        for (const { target } of entries) {
            updateScroll(target.firstElementChild ?? target);
        }
    });

    document.addEventListener('astro:page-load', initPlayer);
}

// El volumen y el visualizador comparten una única fuente durante la navegación.
function getAudioOutput() {
    if (!gain && window.AudioContext) {
        try {
            const context = new AudioContext();
            const output = context.createGain();
            context.createMediaElementSource(audio).connect(output).connect(context.destination);
            gain = output;
        } catch (error) {
            console.warn('Web Audio unavailable:', error);
        }
    }
    return gain;
}

function applyVolume() {
    audio.muted = volume === 0;
    if (nativeVolume) audio.volume = volume / 100;
    else if (getAudioOutput()) gain.gain.value = volume / 100;
    if (gain && gain.context.state !== 'running') gain.context.resume();
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);
    return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

async function play() {
    try {
        applyVolume();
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

    const playIcon = playButton.querySelector('span');
    const seekBar = document.getElementById('seek-bar');
    const elapsed = document.getElementById('current-time');
    const duration = document.getElementById('duration');
    const volumeBar = document.getElementById('volume-bar');
    const muteButton = document.getElementById('player_mute');
    const level = document.getElementById('volume-level');
    const titleLabel = document.getElementById('player_title');
    const artistLabel = document.getElementById('player_author');
    const trackButtons = document.querySelectorAll('#track-list button');
    trackObserver.disconnect();
    for (const label of [titleLabel, artistLabel]) {
        trackObserver.observe(label);
        trackObserver.observe(label.parentElement);
    }

    function renderVolume() {
        volumeBar.value = volume;
        level.textContent = `${volume}%`;
        volumeBar.setAttribute('aria-valuetext', level.textContent);
        muteButton.textContent = volume === 0 ? 'volume_off' : volume < 50 ? 'volume_down' : 'volume_up';
        muteButton.setAttribute('aria-label', volume ? 'Mute' : 'Unmute');
    }

    function setVolume(value) {
        volume = value;
        if (volume) previousVolume = volume;
        applyVolume();
        renderVolume();
    }

    volumeBar.oninput = () => setVolume(volumeBar.valueAsNumber);
    muteButton.onclick = () => setVolume(volume ? 0 : previousVolume);
    if (!nativeVolume && !window.AudioContext) {
        volumeBar.hidden = level.hidden = true;
    }

    function renderTrack() {
        const { title, artist, cover, lyrics } = tracks[index];
        loadLyrics(lyrics, audio);
        titleLabel.textContent = title;
        artistLabel.textContent = artist;
        for (const label of [titleLabel, artistLabel]) {
            label.classList.remove('scrolling');
            updateScroll(label);
        }
        document.getElementById('player_art').src = musicUrl(cover);
        document.querySelector('#track-list [aria-current]')?.removeAttribute('aria-current');
        trackButtons[index].setAttribute('aria-current', 'true');
        trackButtons[index].scrollIntoView({ block: 'nearest' });
    }

    function renderProgress() {
        const total = Number.isFinite(audio.duration) ? audio.duration : 0;
        elapsed.textContent = formatTime(audio.currentTime);
        duration.textContent = formatTime(total);
        seekBar.value = total ? (audio.currentTime / total) * 100 : 0;
        renderLyrics(audio);
    }

    function renderPlayback() {
        playButton.setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
        playIcon.textContent = audio.paused ? 'play_arrow' : 'pause';
        if (!audio.paused) hasPlayed = true;
        playButton.classList.toggle('play-glow', !hasPlayed);
    }

    function selectTrack(nextIndex, resume) {
        if (nextIndex === index) {
            if (resume && audio.paused) play();
            return;
        }
        index = nextIndex;
        audio.src = musicUrl(tracks[index].src);
        renderTrack();
        renderProgress();
        if (resume) play();
    }

    function changeTrack(step) {
        selectTrack((index + step + tracks.length) % tracks.length, !audio.paused);
    }

    trackButtons.forEach((button, i) => {
        button.onclick = () => selectTrack(i, true);
    });
    playButton.onclick = () => audio.paused ? play() : audio.pause();
    document.getElementById('player_previous').onclick = () => changeTrack(-1);
    document.getElementById('player_next').onclick = () => changeTrack(1);
    seekBar.oninput = () => {
        if (Number.isFinite(audio.duration)) {
            audio.currentTime = (seekBar.valueAsNumber / 100) * audio.duration;
            renderLyrics(audio);
        }
    };

    audio.onplay = audio.onpause = renderPlayback;
    audio.ontimeupdate = audio.ondurationchange = audio.onended = renderProgress;

    if (!audio.src) audio.src = musicUrl(tracks[index].src);
    renderVolume();
    renderTrack();
    renderProgress();
    renderPlayback();
}
