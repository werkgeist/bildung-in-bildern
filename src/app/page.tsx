import Image from "next/image";
import Link from "next/link";
import { allLessons } from "@/data/lessons";
import type { Lesson } from "@/types/lesson";
import ProgressBadge from "@/components/ProgressBadge";
import QuizRepeatLink from "@/components/QuizRepeatLink";
import ReviewCard from "@/components/ReviewCard";

function ProgressLink() {
  return (
    <Link
      href="/fortschritt"
      className="flex items-center justify-center w-12 h-12 rounded-full bg-amber-50 active:bg-amber-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:ring-offset-2 transition-colors"
      aria-label="Mein Fortschritt"
    >
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <rect x="2" y="14" width="4" height="6" rx="1" fill="#d97706" />
        <rect x="9" y="9" width="4" height="11" rx="1" fill="#f59e0b" />
        <rect x="16" y="4" width="4" height="16" rx="1" fill="#fbbf24" />
      </svg>
    </Link>
  );
}

function computeDifficulty(questionCount: number): 1 | 2 | 3 {
  if (questionCount <= 2) return 1;
  if (questionCount <= 4) return 2;
  return 3;
}

function DifficultyStars({ level }: { level: 1 | 2 | 3 }) {
  return (
    <div className="flex gap-1" aria-label={`Schwierigkeit: ${level} von 3`}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={i <= level ? "text-amber-400" : "text-gray-300"}
          aria-hidden
        >
          {i <= level ? "★" : "☆"}
        </span>
      ))}
    </div>
  );
}

function LessonCard({ lesson }: { lesson: Lesson }) {
  const cover = lesson.sequence[0];
  return (
    <Link
      href={`/lesson/${lesson.id}`}
      className="group flex flex-col rounded-2xl overflow-hidden bg-amber-50 border-2 border-amber-100 active:border-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:ring-offset-2"
      aria-label={`Lektion: ${lesson.title}`}
    >
      <div className="relative w-full aspect-[4/3] bg-amber-100">
        {cover ? (
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 280px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl text-amber-300">
            ?
          </div>
        )}
        <ProgressBadge lessonId={lesson.id} />
      </div>
      <div className="flex flex-col gap-1 p-3 min-h-[80px] justify-center">
        <p className="text-base font-bold text-amber-800 leading-tight line-clamp-2">
          {lesson.title}
        </p>
        <DifficultyStars level={computeDifficulty(lesson.questions.length)} />
      </div>
    </Link>
  );
}

const experimentCard = "relative flex flex-col items-start gap-3 rounded-2xl border-2 p-5 focus-visible:outline-3 focus-visible:outline-offset-4";

export default function Home() {
  const lessons = allLessons.slice(0, 6);

  return (
    <main className="flex flex-col items-center min-h-screen bg-white px-4 py-10">
      <div className="w-full max-w-2xl flex justify-end mb-2">
        <ProgressLink />
      </div>
      <h1 className="text-4xl font-bold text-amber-700 mb-2 text-center">
        Bildung in Bildern
      </h1>
      <p className="text-xl text-gray-500 mb-10 text-center">Lernen mit Bildern</p>

      <div className="mb-8 grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        <Link
          href="/ausprobieren/waschmaschine-3d/"
          prefetch={false}
          aria-label="Waschmaschine ausprobieren"
          className={`${experimentCard} border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-600 focus-visible:outline-emerald-800`}
        >
          <svg viewBox="0 0 96 108" width="80" height="90" fill="none" aria-hidden="true" className="shrink-0">
            <rect x="10" y="4" width="76" height="96" rx="9" fill="#fffef9" stroke="#688b75" strokeWidth="2" />
            <path d="M11 25 H85" stroke="#b4c7af" strokeWidth="2" />
            <rect x="19" y="12" width="25" height="6" rx="2" fill="#c8d7bd" /><circle cx="72" cy="15" r="5" fill="#8eaa8d" />
            <circle cx="48" cy="61" r="27" fill="#d7e7db" stroke="#87a58f" strokeWidth="5" />
            <path d="M35 56 41 52 46 56 51 52 58 57 54 66 51 63 V76 H40 V63 L36 66Z" fill="#d89a4c" stroke="#91662c" />
            <path d="M24 77 Q47 72 71 77" stroke="#6ca6a0" strokeWidth="3" />
          </svg>
          <div><p className="mb-1 text-xs font-bold uppercase tracking-widest text-emerald-800">Neu · Frei ausprobieren</p><h2 className="text-xl font-bold">Die Waschmaschine</h2><p className="mt-1 text-base text-emerald-900">Wäsche hinein. Innen sehen. Schleudern verstehen.</p></div>
          <span className="absolute right-5 text-2xl" aria-hidden="true">→</span>
        </Link>
        <Link
          href="/ausprobieren/licht-und-schatten/"
          prefetch={false}
          aria-label="Licht und Schatten ausprobieren"
          className={`${experimentCard} border-teal-200 bg-teal-50 text-teal-950 hover:border-teal-600 focus-visible:outline-teal-800`}
        >
          <svg viewBox="0 0 108 108" width="90" height="90" aria-hidden="true" className="shrink-0">
            <path d="M37 33 49 23 98 86 55 95Z" fill="#ffebae" />
            <ellipse cx="80" cy="93" rx="26" ry="6" fill="#505469" />
            <g stroke="#163643" strokeWidth="3" strokeLinejoin="round">
              <path d="M24 89 9 44 38 18" strokeWidth="6" fill="none" />
              <ellipse cx="24" cy="90" rx="21" ry="7" fill="#50b9ac" />
              <circle cx="10" cy="44" r="6" fill="#ffca59" />
              <circle cx="49" cy="32" r="9" fill="#fffbed" stroke="#ffd466" />
              <path d="M31 30Q22 4 46 8L64 15 34 46Z" fill="#209598" />
              <path d="M76 71C96 61 96 85 76 85M52 67H78V87Q78 96 65 96T52 87Z" fill="#ef713d" />
              <ellipse cx="65" cy="67" rx="13" ry="5" fill="#ffebc4" />
            </g>
          </svg>
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-widest text-teal-800">Neu · Frei ausprobieren</p>
            <h2 className="text-xl font-bold">Licht und Schatten</h2>
            <p className="mt-1 text-base text-teal-900">Bewege die Lampe oder die Tasse. Schau auf den Schatten.</p>
          </div>
          <span className="absolute right-5 text-2xl" aria-hidden="true">→</span>
        </Link>
      </div>
      <div
        className="grid grid-cols-2 md:grid-cols-3 gap-4 w-full max-w-2xl"
        role="list"
        aria-label="Lektionen"
      >
        <ReviewCard />
        {lessons.map((lesson) => (
          <div key={lesson.id} role="listitem" className="flex flex-col">
            <LessonCard lesson={lesson} />
            <QuizRepeatLink lessonId={lesson.id} />
          </div>
        ))}
      </div>
    </main>
  );
}
