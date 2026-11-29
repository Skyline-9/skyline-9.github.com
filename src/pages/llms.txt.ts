import type { APIRoute } from "astro";
import { siteConfig } from "../data/site";
import { experiences } from "../data/experience";
import { builds, publications } from "../data/projects";

export const GET: APIRoute = ({ site, url }) => {
  const homepage = new URL("/", site ?? url).href;
  const { education, social } = siteConfig;

  const lines = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    siteConfig.bio,
    "",
    `Education: ${education.degree} (${education.concentration}), ${education.school}.`,
    "",
    `Areas of work: ${siteConfig.skills.join(", ")}.`,
    "",
    "### Work experience",
    "",
    ...experiences.flatMap((experience) => [
      `- **${experience.role} at ${experience.company}** (${experience.date}, ${experience.team}). ${experience.description}`,
      ...(experience.highlights ?? []).map((highlight) => `  - ${highlight}`),
    ]),
    "",
    "## Portfolio",
    "",
    `- [Homepage](${homepage}): Biography and selected work.`,
    `- [Work experience](${homepage}#experience): Professional roles and technical contributions.`,
    `- [Research publications](${homepage}#publications): Paper summaries, bylines, and source links.`,
    `- [Open-source projects](${homepage}#builds): Selected software and hackathon projects.`,
    "",
    "## Publications",
    "",
    ...publications.map(({ title, venue, datePublished, summary, authors, links }) => {
      const [paper, ...related] = links;
      const resources = related.map((link) => `[${link.label}](${link.url})`).join(" · ");
      return `- [${title}](${paper.url}): ${authors.join(", ")}. ${venue}, ${datePublished.slice(0, 4)}. ${summary}${resources ? ` ${resources}` : ""}`;
    }),
    "",
    "## Projects",
    "",
    ...builds.map(({ title, summary, links: [primary, ...related] }) => {
      const resources = related.map((link) => `[${link.label}](${link.url})`).join(" · ");
      return `- [${title}](${primary.url}): ${summary}${resources ? ` ${resources}` : ""}`;
    }),
    "",
    "## Profiles and contact",
    "",
    `- [Google Scholar](${social.scholar})`,
    `- [ORCID](${social.orcid})`,
    `- [GitHub](${social.github})`,
    `- [LinkedIn](${social.linkedin})`,
    `- [Instagram photography](${social.instagram})`,
    `- [Email](mailto:${social.email})`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
