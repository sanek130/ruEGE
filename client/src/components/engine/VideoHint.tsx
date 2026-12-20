// client/src/components/engine/VideoHint.tsx
// Компонент видео-разбора задания: плейсхолдер «скоро» → плеер с главами и скоростью.
// Статус: ДОПИСАНО — lazy-load (IntersectionObserver), скорости 0.75–2x, YouTube/Raw embed.
//
// Что осталось на потом (не блокирует):
//   - CSS для .video-hint* в public/styles/design-v2.css (карточка в стиле design-v2)
//   - Реестр taskTypeVideos (сервер отдаёт media.video по type-slug; см. README-contract)

import React, { useEffect, useRef, useState } from 'react';

interface VideoChapter {
  t: number;    // секунды
  title: string;
}

interface VideoAsset {
  url: string | null;
  poster: string | null;
  provider: 'github' | 'youtube';
  chapters?: VideoChapter[];
}

interface Props {
  video: VideoAsset | null | undefined;
  taskId: string;
  taskTypeSlug?: string;
  onOpen?: () => void; // callback для ActivityLog
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

/** Извлекает videoId из ссылки YouTube (watch?v= / youtu.be / embed). */
function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1);
    if (u.hostname.includes('youtube.com') || u.hostname.includes('youtube-nocookie.com')) {
      if (u.pathname.startsWith('/embed/')) return u.pathname.split('/')[2];
      return u.searchParams.get('v');
    }
  } catch { /* не URL — не YouTube */ }
  return null;
}

export function VideoHint({ video, taskId, taskTypeSlug, onOpen }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false); // lazy-load: грузим только когда в зоне видимости
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const openedRef = useRef(false);

  // Нет данных — не рендерим ничего (не пустое место, а плейсхолдер)
  const isPlaceholder = !video?.url;

  // ── Lazy-load через IntersectionObserver ───────────────────────────────────
  useEffect(() => {
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisible(true);
        io.disconnect();
      }
    }, { rootMargin: '100px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  // Открытие считаем один раз за монтирование (для ActivityLog)
  const reportOpen = () => {
    if (openedRef.current) return;
    openedRef.current = true;
    onOpen?.();
    // TODO (опционально): дублировать в общий лог: logStudyEvent({ kind: 'video_open', taskId })
  };

  // ── Плейсхолдер «скоро» ─────────────────────────────────────────────────
  if (isPlaceholder) {
    return (
      <div ref={cardRef} className="video-hint video-hint--placeholder" aria-label="Видеоразбор скоро">
        {/* TODO: стили .video-hint__poster в design-v2.css */}
        <div className="video-hint__poster">
          {/* Постер-заглушка: тёмный прямоугольник с иконкой ▶ */}
          <div className="video-hint__play-icon" aria-hidden>▶</div>
        </div>
        <div className="video-hint__meta">
          <span className="video-hint__title">Видеоразбор</span>
          {/* TODO: badge «скоро» в стиле design-v2 (class ниже рабочий) */}
          <span className="video-hint__badge video-hint__badge--soon">скоро</span>
          {taskTypeSlug && (
            <span className="video-hint__type">{taskTypeSlug}</span>
          )}
        </div>
      </div>
    );
  }

  // ── YouTube embed ─────────────────────────────────────────────────────────
  if (video.provider === 'youtube') {
    const vid = youtubeId(video.url!);
    if (!vid) {
      return (
        <div ref={cardRef} className="video-hint video-hint--error">
          <p>Не удалось разобрать ссылку YouTube: {video.url}</p>
        </div>
      );
    }
    return (
      <div ref={cardRef} className="video-hint video-hint--youtube">
        {visible ? (
          <iframe
            className="video-hint__frame"
            src={`https://www.youtube.com/embed/${vid}?rel=0`}
            title="Видеоразбор задания"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={reportOpen}
          />
        ) : (
          <div className="video-hint__lazy-box">
            {video.poster && <img src={video.poster} alt="" className="video-hint__poster-img" />}
            <span className="video-hint__play-icon" aria-hidden>▶</span>
          </div>
        )}
      </div>
    );
  }

  // ── GitHub raw / собственный хостинг — нативный <video> ───────────────────
  function seekTo(t: number) {
    if (videoRef.current) {
      videoRef.current.currentTime = t;
      videoRef.current.play().catch(() => {});
      setPlaying(true);
      reportOpen();
    }
  }

  function changeSpeed(next: (typeof SPEEDS)[number]) {
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  }

  return (
    <div ref={cardRef} className="video-hint video-hint--native">
      {!playing ? (
        <button className="video-hint__poster-btn" onClick={() => { setPlaying(true); reportOpen(); }} aria-label="Смотреть разбор">
          {visible && video.poster && <img src={video.poster} alt="" className="video-hint__poster-img" />}
          <span className="video-hint__play-icon" aria-hidden>▶</span>
          <span className="video-hint__label">Видеоразбор</span>
        </button>
      ) : (
        <>
          <video
            ref={videoRef}
            src={video.url!}
            controls
            autoPlay
            poster={video.poster || undefined}
            className="video-hint__player"
            onPlay={() => { setPlaying(true); reportOpen(); }}
            // playbackRate выставляем при монтировании — эффект на speed
          />
          {/* Управление скоростью */}
          <div className="video-hint__speeds" role="group" aria-label="Скорость воспроизведения">
            {SPEEDS.map((s) => (
              <button
                key={s}
                className={`video-hint__speed ${s === speed ? 'video-hint__speed--active' : ''}`}
                onClick={() => changeSpeed(s)}
                aria-pressed={s === speed}
              >
                {s}x
              </button>
            ))}
          </div>

          {/* Главы (таймкоды) */}
          {video.chapters && video.chapters.length > 0 && (
            <ol className="video-hint__chapters">
              {video.chapters.map((ch) => (
                <li key={ch.t}>
                  <button onClick={() => seekTo(ch.t)} className="video-hint__chapter-btn">
                    <span className="video-hint__chapter-time">{formatTime(ch.t)}</span>
                    <span className="video-hint__chapter-title">{ch.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default VideoHint;