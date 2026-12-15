"use client";

import { motion } from "framer-motion";
import { ExternalLink, Bug, TerminalSquare, Tag, Star } from "lucide-react";
import Link from "next/link";
import type { Project } from "@/lib/projects";

interface ProjectsProps {
  projects: Project[];
}

export function Projects({ projects }: ProjectsProps) {
  return (
    <section id="projects" className="relative isolate py-24 px-6 max-w-7xl mx-auto">
      <div className="nebula nebula-projects absolute -z-10 pointer-events-none" aria-hidden="true" />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.6 }}
        className="mb-16 text-center"
      >
        <h2 className="text-4xl md:text-5xl font-bold tracking-tighter mb-4">Latest Projects</h2>
        <p className="text-white/60 max-w-2xl mx-auto">
          Every public repository is synced directly from GitHub and formatted for a consistent browsing experience.
        </p>
      </motion.div>

      {projects.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
          <p className="text-white/70">
            No public repositories are available right now. Please check again shortly.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {projects.map((project, idx) => {
          const isLatestRelease = project.version.startsWith("Latest Release:");
          const versionLabel = isLatestRelease
            ? project.version.replace(/^Latest Release:\s*/, "")
            : project.version;
          const versionBadgeClass = isLatestRelease
            ? "inline-flex items-center gap-1.5 self-start shrink-0 whitespace-nowrap text-xs font-mono px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
            : "inline-flex items-center gap-1.5 self-start shrink-0 whitespace-nowrap text-xs font-mono px-2.5 py-1 rounded-full bg-white/10 text-white/70 border border-white/10";

          return (
          <motion.div
            key={project.id}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5, delay: idx * 0.1 }}
            whileHover={{ y: -5 }}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
              e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
            }}
            className="group relative p-8 rounded-2xl bg-white/5 border border-white/10 overflow-hidden hover:border-accent/50 transition-colors"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-accent/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            {/* Spotlight that tracks the cursor via the --mx/--my vars set above. */}
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
              style={{
                background:
                  "radial-gradient(500px circle at var(--mx, 50%) var(--my, 50%), rgba(59, 130, 246, 0.12), transparent 65%)",
              }}
            />
            
            <div className="relative z-10 flex flex-col h-full">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <TerminalSquare className="text-accent shrink-0" size={24} />
                  <h3 className="text-2xl font-bold leading-tight min-w-0">
                    {project.websiteUrl ? (
                      <a
                        href={project.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-accent transition-colors break-words"
                      >
                        {project.title}
                      </a>
                    ) : (
                      <Link
                        href={`/project/${encodeURIComponent(project.repoName)}`}
                        className="hover:text-accent transition-colors break-words"
                      >
                        {project.title}
                      </Link>
                    )}
                  </h3>
                </div>
                <span className={versionBadgeClass}>
                  {isLatestRelease && <Tag size={11} />}
                  {versionLabel}
                </span>
              </div>
              
              <p className="text-white/70 mb-6 flex-grow leading-relaxed">
                {project.description}
              </p>
              
              <div className="flex items-center gap-2 mb-6">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-400/25">
                  <Star size={12} className="text-yellow-400 fill-yellow-400/80" />
                  <span>{project.stars.toLocaleString()}</span>
                  <span className="text-amber-200/70">
                    {project.stars === 1 ? "Star" : "Stars"}
                  </span>
                </span>
              </div>
              
              <div className="flex items-center gap-4 pt-4 border-t border-white/10 mt-auto">
                {project.websiteUrl ? (
                  <a
                    href={project.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm font-medium hover:text-accent transition-colors"
                  >
                    <ExternalLink size={16} />
                    Visit Website
                  </a>
                ) : (
                  <Link
                    href={`/project/${encodeURIComponent(project.repoName)}`}
                    className="flex items-center gap-2 text-sm font-medium hover:text-accent transition-colors"
                  >
                    <ExternalLink size={16} />
                    View Project
                  </Link>
                )}
                <a
                  href={project.bugLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm font-medium text-white/50 hover:text-red-400 transition-colors ml-auto"
                >
                  <Bug size={16} />
                  Report Bug
                </a>
              </div>
            </div>
          </motion.div>
          );
        })}
      </div>
    </section>
  );
}
