import { withSize } from "@/lib/media";
import { ProjectCard } from "./ProjectCard";
import styles from "./ProjectCard.module.css";

/** Cuadrícula de proyectos: 1 columna en móvil y 2 (o 3) desde tablet. */
export function ProjectGrid({ projects, columns = 2 }: { projects: { title: string; images: string[] }[]; columns?: 2 | 3 }) {
  return (
    <ul className={`${styles.grid} ${columns === 3 ? styles.three : ""}`}>
      {projects.map((p) => (
        <li key={p.title}>
          <ProjectCard title={p.title} images={p.images.map(withSize)} />
        </li>
      ))}
    </ul>
  );
}
