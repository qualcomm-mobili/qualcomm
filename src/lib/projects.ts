import proyectos from "@/content/pages/proyectos.json";

/** Proyectos por nombre, en el orden pedido. Falla en el build si un nombre no existe. */
export const featuredProjects = (titles: string[]) =>
  titles.map((title) => {
    const project = proyectos.projects.find((p) => p.title === title);
    if (!project) throw new Error(`No existe el proyecto «${title}» en proyectos.json`);
    return project;
  });
