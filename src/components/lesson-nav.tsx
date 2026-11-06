import { CheckCircle2, Circle } from "lucide-react";

import { NavLink } from "./nav-link";

type Props = {
  base: string;
  modules: { id: string; title: string; lessons: { id: string; title: string; slug: string }[] }[];
  completed: Set<string>;
};

export function LessonNav({ base, modules, completed }: Props) {
  return (
    <nav className="panel panel--flush lesson-nav" aria-label="Lecciones del curso">
      {modules.map((module) => (
        <div key={module.id}>
          <h3>{module.title}</h3>
          {module.lessons.map((lesson) => {
            const done = completed.has(lesson.id);
            return (
              <span key={lesson.id} data-done={done || undefined}>
                <NavLink href={`${base}/${lesson.slug}`}>
                  {done ? <CheckCircle2 size={16} aria-label="Completada" /> : <Circle size={16} aria-hidden />}
                  {lesson.title}
                </NavLink>
              </span>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
