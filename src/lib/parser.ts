const pdf = require("pdf-parse/lib/pdf-parse.js");
import mammoth from "mammoth";

export interface ParsedResume {
  rawText: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  totalYearsExp: number | null;
  links: string[];
  targetRole: string;
  skills: string[];
  categorizedSkills: {
    aiMl: string[];
    cybersecurity: string[];
    frontend: string[];
    backend: string[];
    cloudDevops: string[];
    database: string[];
    networkingIt: string[];
    tools: string[];
    softSkills: string[];
  };
  education: Array<{
    institution: string;
    degree: string;
    year: string;
    gpa?: string;
  }>;
  experience: Array<{
    company: string;
    role: string;
    duration: string;
    bullets: string[];
  }>;
  projects: Array<{
    title: string;
    description: string;
    technologies: string[];
  }>;
  certifications: string[];
}

export const SKILL_TAXONOMY = {
  aiMl: [
    "Python", "PyTorch", "TensorFlow", "Scikit-Learn", "LangChain", "LlamaIndex",
    "Transformers", "Hugging Face", "LLM", "RAG", "Fine-tuning", "NLP",
    "Computer Vision", "MLOps", "MLflow", "Kubeflow", "Pandas", "NumPy",
    "Generative AI", "Prompt Engineering", "Vertex AI", "SageMaker"
  ],
  cybersecurity: [
    "SIEM", "Splunk", "Microsoft Sentinel", "QRadar", "CrowdStrike", "EDR", "XDR",
    "SOAR", "MITRE ATT&CK", "NIST", "ISO 27001", "SOC 2", "OWASP", "Burp Suite",
    "Metasploit", "Nessus", "Qualys", "Wireshark", "IAM", "Okta", "Zero Trust",
    "Cloud Security", "AWS Security", "Penetration Testing", "Incident Response",
    "Threat Intelligence", "Vulnerability Management", "DevSecOps", "PKI", "Firewall"
  ],
  frontend: [
    "React", "React.js", "Next.js", "Vue", "Vue.js", "Angular", "TypeScript", "JavaScript",
    "HTML5", "CSS3", "Tailwind CSS", "Sass", "Redux", "Zustand", "Webpack", "Vite",
    "GraphQL", "Responsive Design", "WebSockets", "Flutter", "React Native"
  ],
  backend: [
    "Node.js", "Express.js", "NestJS", "Python", "Django", "FastAPI", "Flask",
    "Java", "Spring Boot", "C#", ".NET", "Go", "Golang", "Rust", "PHP", "Laravel",
    "Ruby on Rails", "RESTful APIs", "REST API", "gRPC", "Microservices", "Swift", "Kotlin"
  ],
  cloudDevops: [
    "AWS", "Amazon Web Services", "Azure", "Google Cloud", "GCP", "Docker", "Kubernetes",
    "Terraform", "CI/CD", "GitHub Actions", "GitLab CI", "Jenkins", "Ansible", "Linux",
    "Nginx", "Serverless", "CloudFormation", "Prometheus", "Grafana", "Helm", "ArgoCD"
  ],
  database: [
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "DynamoDB", "Elasticsearch",
    "Prisma", "TypeORM", "Snowflake", "Databricks", "Apache Spark", "Kafka", "dbt",
    "Airflow", "SQL", "BigQuery", "Power BI", "Tableau", "Oracle"
  ],
  networkingIt: [
    "Cisco", "BGP", "OSPF", "TCP/IP", "DNS", "DHCP", "VPN", "VLAN", "Fortinet",
    "Palo Alto", "Active Directory", "Microsoft 365", "Intune", "VMware", "Hyper-V",
    "ITIL", "ServiceNow", "PowerShell", "SD-WAN", "Routing", "Switching"
  ],
  tools: [
    "Git", "GitHub", "GitLab", "Bitbucket", "Jira", "Postman", "Swagger",
    "VS Code", "Figma", "Jest", "Cypress", "PyTest"
  ],
  softSkills: [
    "Team Leadership", "Cross-Functional Collaboration", "Problem Solving", "Agile/Scrum",
    "System Design", "Code Review", "Mentorship", "Communication", "Stakeholder Management"
  ],
};

export async function parseResumeBuffer(
  buffer: Buffer,
  mimeType: string,
  filename?: string
): Promise<ParsedResume> {
  let rawText = "";

  try {
    if (mimeType.includes("pdf") || filename?.toLowerCase().endsWith(".pdf")) {
      const pdfData = await pdf(buffer);
      rawText = pdfData.text || "";
    } else if (
      mimeType.includes("wordprocessingml") ||
      mimeType.includes("msword") ||
      filename?.toLowerCase().endsWith(".docx") ||
      filename?.toLowerCase().endsWith(".doc")
    ) {
      const docxData = await mammoth.extractRawText({ buffer });
      rawText = docxData.value || "";
    } else {
      rawText = buffer.toString("utf-8");
    }
  } catch (err) {
    console.error("Error extracting document text:", err);
    rawText = buffer.toString("utf-8");
  }

  return parseResumeText(rawText);
}

export function parseResumeText(text: string): ParsedResume {
  const cleanText = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = cleanText.split("\n").map((l) => l.trim()).filter(Boolean);

  const emailMatch = cleanText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : "";

  const phoneMatch = cleanText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const phone = phoneMatch ? phoneMatch[0] : "";

  const linkMatches =
    cleanText.match(/(https?:\/\/[^\s]+|linkedin\.com\/in\/[^\s]+|github\.com\/[^\s]+)/gi) || [];
  const links = Array.from(new Set(linkMatches.map((l) => l.replace(/[,;)]$/, ""))));

  let name = "";
  for (const line of lines.slice(0, 5)) {
    if (
      line.length > 2 &&
      line.length < 45 &&
      !line.includes("@") &&
      !line.includes("http") &&
      !line.toLowerCase().includes("resume") &&
      !line.toLowerCase().includes("curriculum") &&
      !/^\+?\d/.test(line)
    ) {
      name = line;
      break;
    }
  }
  if (!name && lines.length > 0) name = lines[0].slice(0, 35);

  let location = "";
  const caLocMatch = cleanText.match(
    /\b([A-Za-z.\s-]+,\s*(?:ON|BC|AB|QC|MB|SK|NS|NB|NL|PE|YT|NT|NU|Ontario|Quebec|Alberta|British Columbia|Canada))\b/i
  );
  const genericLocMatch = cleanText.match(
    /(?:Location|Address|Based in)[:\s]*([A-Za-z\s]+,\s*[A-Za-z\s]+)/i
  );
  if (caLocMatch) location = caLocMatch[1].trim();
  else if (genericLocMatch && genericLocMatch[1].length < 40) location = genericLocMatch[1].trim();

  // Summary extraction
  let summary = "";
  const summaryIdx = lines.findIndex((l) =>
    /^(?:PROFESSIONAL\s+SUMMARY|SUMMARY|PROFILE|ABOUT\s+ME|OBJECTIVE)/i.test(l)
  );
  if (summaryIdx !== -1) {
    summary = lines.slice(summaryIdx + 1, summaryIdx + 4).join(" ").slice(0, 400);
  }

  // Total years of experience heuristic
  let totalYearsExp: number | null = null;
  const expYearsExplicit = cleanText.match(/(\d{1,2})\+?\s*years?\s+(?:of\s+)?(?:experience|industry)/i);
  if (expYearsExplicit) {
    totalYearsExp = parseInt(expYearsExplicit[1], 10);
  } else {
    const yearMatches = cleanText.match(/\b(20\d{2}|199\d)\b/g)?.map(Number) || [];
    if (yearMatches.length >= 2) {
      const minY = Math.min(...yearMatches);
      const maxY = /\bpresent\b|\bcurrent\b/i.test(cleanText)
        ? new Date().getFullYear()
        : Math.max(...yearMatches);
      if (maxY - minY >= 0 && maxY - minY <= 35) {
        totalYearsExp = Math.max(1, maxY - minY);
      }
    }
  }

  const roleKeywords = [
    "Cybersecurity Analyst", "SOC Analyst", "Security Engineer", "Cloud Security Engineer",
    "AI Engineer", "Machine Learning Engineer", "Data Scientist", "MLOps Engineer",
    "Cloud Engineer", "DevOps Engineer", "Site Reliability Engineer",
    "Full Stack Engineer", "Full Stack Developer", "Software Engineer", "Software Developer",
    "Frontend Engineer", "Backend Engineer", "Data Engineer", "Data Analyst",
    "Network Engineer", "System Administrator", "Cloud Architect", "Product Manager"
  ];
  let targetRole = "Software Engineer";
  for (const role of roleKeywords) {
    if (new RegExp(`\\b${role.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(cleanText)) {
      targetRole = role;
      break;
    }
  }

  const extractedSkills: string[] = [];
  const categorized: ParsedResume["categorizedSkills"] = {
    aiMl: [],
    cybersecurity: [],
    frontend: [],
    backend: [],
    cloudDevops: [],
    database: [],
    networkingIt: [],
    tools: [],
    softSkills: [],
  };

  const lowerText = cleanText.toLowerCase();

  for (const [category, skillList] of Object.entries(SKILL_TAXONOMY)) {
    for (const skill of skillList) {
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(?:^|[\\s,;|(/])${escaped}(?:$|[\\s,;|)./])`, "i");
      if (regex.test(cleanText) || (skill.length >= 5 && lowerText.includes(skill.toLowerCase()))) {
        if (!extractedSkills.includes(skill)) extractedSkills.push(skill);
        const catKey = category as keyof typeof categorized;
        if (!categorized[catKey].includes(skill)) categorized[catKey].push(skill);
      }
    }
  }

  const experience: ParsedResume["experience"] = [];
  const experienceHeaderIndex = lines.findIndex((l) =>
    /^(?:WORK\s+EXPERIENCE|PROFESSIONAL\s+EXPERIENCE|EXPERIENCE|EMPLOYMENT\s+HISTORY)/i.test(l)
  );
  const educationHeaderIndex = lines.findIndex((l) =>
    /^(?:EDUCATION|ACADEMIC\s+BACKGROUND|DEGREES)/i.test(l)
  );
  const projectsHeaderIndex = lines.findIndex((l) => /^(?:PROJECTS|KEY\s+PROJECTS)/i.test(l));

  if (experienceHeaderIndex !== -1) {
    const expEnd =
      educationHeaderIndex > experienceHeaderIndex
        ? educationHeaderIndex
        : projectsHeaderIndex > experienceHeaderIndex
        ? projectsHeaderIndex
        : Math.min(experienceHeaderIndex + 40, lines.length);
    const expLines = lines.slice(experienceHeaderIndex + 1, expEnd);

    let currentCompany = "";
    let currentRole = "";
    let currentDuration = "";
    let currentBullets: string[] = [];

    const flushExp = () => {
      if (currentCompany || currentRole) {
        experience.push({
          company: currentCompany || "Employer",
          role: currentRole || targetRole,
          duration: currentDuration || "Recent",
          bullets: currentBullets,
        });
      }
      currentCompany = "";
      currentRole = "";
      currentDuration = "";
      currentBullets = [];
    };

    for (const line of expLines) {
      const dateMatch = line.match(
        /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\s*20\d{2}\s*(?:–|-|to)\s*(?:Present|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\s*20\d{2})/i
      );
      const isBullet = /^[•\-\*▪▫]/.test(line) || /^\d+\./.test(line);

      if (dateMatch && !isBullet) {
        if (currentCompany || currentRole) flushExp();
        currentDuration = dateMatch[0];
        const remaining = line
          .replace(dateMatch[0], "")
          .replace(/^[|\-–\s]+|[|\-–\s]+$/g, "")
          .trim();
        if (remaining) {
          if (remaining.includes("|") || remaining.includes("-")) {
            const parts = remaining.split(/[|\-–]/);
            currentRole = parts[0]?.trim() || "";
            currentCompany = parts[1]?.trim() || "";
          } else {
            currentCompany = remaining;
          }
        }
      } else if (
        !isBullet &&
        /\b(engineer|developer|analyst|architect|lead|manager|specialist|administrator|scientist|consultant)\b/i.test(
          line
        )
      ) {
        if (currentCompany && currentBullets.length > 0) flushExp();
        currentRole = line;
      } else if (!isBullet && line.length < 55 && /^[A-Z]/.test(line) && !line.includes(".")) {
        if (!currentCompany) currentCompany = line;
        else if (currentBullets.length > 0) {
          flushExp();
          currentCompany = line;
        }
      } else {
        const cleanBullet = line.replace(/^[•\-\*▪▫\d\.\s]+/, "").trim();
        if (cleanBullet.length > 12) currentBullets.push(cleanBullet);
      }
    }
    flushExp();
  }

  const education: ParsedResume["education"] = [];
  const degreeKeywords = /(?:Bachelor|Master|B\.Tech|M\.Tech|B\.S\.|M\.S\.|B\.Eng|M\.Eng|BSc|MSc|Ph\.D\.|Diploma|Certificate|Associate)/i;
  const eduLines =
    educationHeaderIndex !== -1 ? lines.slice(educationHeaderIndex + 1, educationHeaderIndex + 15) : lines;

  for (let i = 0; i < eduLines.length; i++) {
    const line = eduLines[i];
    if (degreeKeywords.test(line)) {
      const yearMatch = line.match(/20\d{2}/) || eduLines[i + 1]?.match(/20\d{2}/);
      const institution =
        eduLines[i - 1] && eduLines[i - 1].length < 65 && !degreeKeywords.test(eduLines[i - 1])
          ? eduLines[i - 1]
          : eduLines[i + 1] && eduLines[i + 1].length < 65
          ? eduLines[i + 1]
          : "Post-Secondary Institution";

      education.push({
        degree: line.replace(/20\d{2}/g, "").replace(/[,|\-–]+$/, "").trim(),
        institution: institution.trim(),
        year: yearMatch ? yearMatch[0] : "",
      });
      if (education.length >= 3) break;
    }
  }

  const projects: ParsedResume["projects"] = [];
  if (projectsHeaderIndex !== -1) {
    const projLines = lines.slice(projectsHeaderIndex + 1, projectsHeaderIndex + 16);
    for (const line of projLines) {
      if (line.length > 5 && line.length < 70 && !/^[•\-\*]/.test(line) && projects.length < 4) {
        projects.push({
          title: line.replace(/^[|\-–\s]+/, ""),
          description: "",
          technologies: extractedSkills.slice(0, 4),
        });
      }
    }
  }

  const certs: string[] = [];
  const certRegex =
    /(AWS Certified [A-Za-z0-9\s-]+|Microsoft Certified[:\sA-Za-z0-9-]+|Certified Kubernetes [A-Za-z\s]+|Google Cloud Certified [A-Za-z\s]+|CISSP|CISM|CISA|CEH|OSCP|Security\+|Network\+|CompTIA [A-Za-z+]+|CCNA|CCNP|AZ-\d{3}|SC-\d{3}|PMP)/gi;
  const certMatches = cleanText.match(certRegex);
  if (certMatches) {
    certMatches.forEach((c) => {
      const clean = c.trim();
      if (!certs.includes(clean)) certs.push(clean);
    });
  }

  return {
    rawText: cleanText,
    name: name || "Candidate",
    email,
    phone,
    location,
    summary,
    totalYearsExp,
    links,
    targetRole,
    skills: extractedSkills,
    categorizedSkills: categorized,
    education,
    experience,
    projects,
    certifications: certs,
  };
}
