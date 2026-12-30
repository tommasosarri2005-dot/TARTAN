/**
 * L'animazione di apertura (intro/intro.mp4): cronometro, corsa, sguardo all'orologio e
 * dentro il quadrante. Il video finisce a schermo scuro e da lì compare la Home vera,
 * già pronta sotto. Un tocco salta l'animazione.
 */
const VIDEO_URL = 'intro/intro.mp4';
const LEAVE_AT_SECONDS = 2.88;
const FADE_MS = 380;
const MAX_WAIT_MS = 2500;
const MAX_TOTAL_MS = 6000;

/** Riserva, se la lettura a pezzi non funziona: si scarica il video per intero. */
async function playWholeFile(video) {
  const response = await fetch(VIDEO_URL);
  if (!response.ok) throw new Error('Video non disponibile');
  const file = new Blob([await response.arrayBuffer()], { type: 'video/mp4' });
  video.src = URL.createObjectURL(file);
  await video.play();
}

function playVideo(video) {
  video.src = VIDEO_URL;
  return video.play().catch((error) => {
    // "NotAllowed" è il Risparmio energetico: riprovare non serve.
    if (error.name === 'NotAllowedError') throw error;
    return playWholeFile(video);
  });
}

function createVideo() {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  return video;
}

/** Mostra l'animazione, se opening-check.js ha deciso di sì; altrimenti non fa niente. */
export function playIntro() {
  const root = document.documentElement;
  const intro = document.getElementById('intro');
  if (!root.classList.contains('is-opening')) {
    intro.remove();
    return;
  }

  const video = createVideo();
  let isLeaving = false;

  const remove = () => {
    clearTimeout(waitTimer);
    clearTimeout(totalTimer);
    document.removeEventListener('visibilitychange', onHidden);
    root.classList.remove('is-opening', 'is-entering');
    intro.remove();
    URL.revokeObjectURL(video.src);
    video.removeAttribute('src');
  };
  const leave = () => {
    if (isLeaving) return;
    isLeaving = true;
    root.classList.add('is-entering');
    setTimeout(remove, FADE_MS);
  };
  // Se si esce a metà, al ritorno si trova direttamente l'app.
  const onHidden = () => document.hidden && remove();
  // Con il Risparmio energetico iOS può rifiutarsi di far partire il video.
  const waitTimer = setTimeout(leave, MAX_WAIT_MS);
  const totalTimer = setTimeout(leave, MAX_TOTAL_MS);

  video.addEventListener('timeupdate', () => {
    if (video.currentTime > 0) video.classList.add('is-visible');
  });
  video.addEventListener('playing', () => {
    clearTimeout(waitTimer);
    const watchEnd = () => {
      if (isLeaving) return;
      if (video.currentTime >= LEAVE_AT_SECONDS) leave();
      else requestAnimationFrame(watchEnd);
    };
    watchEnd();
  });
  video.addEventListener('ended', leave);
  intro.addEventListener('click', leave);
  document.addEventListener('visibilitychange', onHidden);

  intro.append(video);
  playVideo(video)
    .then(() => video.addEventListener('error', leave))
    .catch(leave);
}
