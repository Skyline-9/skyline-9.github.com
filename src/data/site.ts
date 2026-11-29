export interface SiteConfig {
  name: string;
  handle: string;
  jobTitle: string;
  company: string;
  team: string;
  headline: string;
  description: string;
  bio: string;
  social: {
    github: string;
    linkedin: string;
    scholar: string;
    orcid: string;
    instagram: string;
    email: string;
  };
  education: {
    school: string;
    degree: string;
    concentration: string;
  };
  skills: string[];
}

export const siteConfig: SiteConfig = {
  name: "Richard Luo",
  handle: "Skyline-9",
  jobTitle: "Senior AI Modeling Engineer",
  company: "T-Mobile",
  team: "IntentCX – Innovation Pod",
  headline: "Tech Lead, Agentic AI | Senior AI Modeling Engineer",
  description:
    "Richard Luo leads agentic AI engineering at T-Mobile. Explore his research on multimodal video understanding, publications, and open-source projects.",
  bio: "I'm a Senior AI Modeling Engineer at T-Mobile and Tech Lead for the IntentCX Innovation Pod. I translate research into production ML systems and work with OpenAI engineers on large-scale agentic AI. I hold an MS in Computer Science from Georgia Tech, where I concentrated in machine learning.",
  social: {
    github: "https://github.com/Skyline-9",
    linkedin: "https://www.linkedin.com/in/richardluorl",
    scholar: "https://scholar.google.com/citations?user=Z-u5rZQAAAAJ&hl=en",
    orcid: "https://orcid.org/0009-0003-3175-6118",
    instagram: "https://www.instagram.com/shotsbyrichardluo/",
    email: "luo.richard@gmail.com",
  },
  education: {
    school: "Georgia Institute of Technology",
    degree: "Master of Science in Computer Science",
    concentration: "Machine Learning",
  },
  skills: [
    "Agentic AI",
    "Large Language Models",
    "Multimodal Machine Learning",
    "Computer Vision",
    "Deep Learning",
    "Software Engineering",
  ],
};
